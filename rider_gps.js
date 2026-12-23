function calcRoadKm(lat1, lng1, lat2, lng2) {
  const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * Number(biz.road_factor || 1.3);
}

function lookupBandFee(km) {
  const bands = typeof getNormalizedBands === "function" ? getNormalizedBands() : new Array();
  if (!bands.length) return 0;
  const hit = bands.find(b => km >= Number(b.from_km) && km <= Number(b.to_km));
  return hit ? Number(hit.fee_kes || 0) : Number(bands.at(-1).fee_kes || 0);
}

function getGps() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) return rej("GPS unavailable");
    navigator.geolocation.getCurrentPosition(p => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => rej("Enable GPS location"), { enableHighAccuracy: true, timeout: 10000 });
  });
}

async function markArrivedAtGate(orderId) {
  try {
    const pos = await getGps(), o = orders.find(x => x.order_id === orderId);
    const patch = { arrived_at: new Date().toISOString() };
    if (!o.attempt1_lat) { patch.attempt1_lat = pos.lat; patch.attempt1_lng = pos.lng; }
    await db.from("orders").update(patch).eq("order_id", orderId);
    await notifyUserEvent("RIDER_ARRIVED", o.customer_phone, "Customer", "CUSTOMER", biz.business_name, o.order_number);
    toast("📍 Arrival logged! 5-min timer started."); loadOrders();
  } catch (e) { toast("⚠️ " + e, true); }
}

async function billDeliveryAtGate(orderId, payMethod) {
  try {
    const pos = await getGps(), o = orders.find(x => x.order_id === orderId);
    let originLat = biz.shop_lat, originLng = biz.shop_lng, maxCap = Math.max(0.5, Number(biz.max_delivery_km ?? 10));
    if (o.branch_id) {
      const { data: br } = await db.from("business_branches").select("branch_lat,branch_lng,max_delivery_km").eq("branch_id", o.branch_id).maybeSingle();
      if (br && br.branch_lat && br.branch_lng) {
        originLat = br.branch_lat;
        originLng = br.branch_lng;
        if (br.max_delivery_km) maxCap = Math.max(0.5, Number(br.max_delivery_km));
      }
    }
    if (!originLat || !originLng) return toast("⚠️ Owner must pin Shop/Branch GPS in Spots & Zones first", true);
    const oneWayKm = calcRoadKm(originLat, originLng, pos.lat, pos.lng);
    if (oneWayKm > maxCap) return toast("⚠️ Gate is " + oneWayKm.toFixed(1) + " km away (exceeds " + maxCap + " km max limit)", true);

    const kmMatch = String(o.delivery_address || "").match(/\(~?(\d+(?:\.\d+)?)\s*km\)/i);
    const effectiveKm = o.delivery_fee_verified === true && kmMatch ? Number(kmMatch.at(1)) : oneWayKm;
    const baseFee = lookupBandFee(effectiveKm);
    let extraFee = 0;
    if (Number(o.delivery_attempts || 1) > 1 && o.redispatch_lat && o.attempt1_lat && calcRoadKm(o.attempt1_lat, o.attempt1_lng, pos.lat, pos.lng) <= 0.35) {
      extraFee = lookupBandFee(calcRoadKm(o.redispatch_lat, o.redispatch_lng, pos.lat, pos.lng) * 2);
    }
    const totalDeliv = baseFee + extraFee;
    await db.from("orders").update({ dropoff_lat: pos.lat, dropoff_lng: pos.lng, delivery_fee_kes: totalDeliv, delivery_fee_verified: true, delivery_fee_status: totalDeliv === 0 ? "FREE_ZONE" : (payMethod === "CASH" ? "PAID_CASH" : "STK_SENT") }).eq("order_id", orderId);

    const cleanLbl = String(o.delivery_address || "Pinned Gate").replace(/\s*\(~?\d+(\.\d+)?\s*km\)\s*$/i, "").trim();
    await db.from("saved_landmarks").delete().eq("business_id", biz.business_id).eq("customer_phone", o.customer_phone).ilike("landmark_label", cleanLbl);
    await db.from("saved_landmarks").insert({ business_id: biz.business_id, customer_phone: o.customer_phone, landmark_label: cleanLbl, lat: pos.lat, lng: pos.lng, distance_km: Number(effectiveKm.toFixed(1)), is_verified: true });

    if (totalDeliv === 0) toast("✅ Within free zone (" + effectiveKm.toFixed(1) + " km) — KES 0!");
    else if (payMethod === "MPESA") { await notifyUserEvent("DELIVERY_FEE_STK", o.customer_phone, String(totalDeliv), o.order_id, biz.business_name, o.order_number); toast("📲 M-Pesa prompt for KES " + totalDeliv + " sent!"); }
    else toast("💵 Logged KES " + totalDeliv + " cash delivery fee.");
    loadOrders();
  } catch (e) { toast("⚠️ " + e, true); }
}

async function markDeliveryFailed(orderId, reason) {
  const o = orders.find(x => x.order_id === orderId);
  if (reason === "UNREACHABLE") {
    if (!o.arrived_at) return toast("⚠️ Tap 'At Gate' first", true);
    const mins = (Date.now() - new Date(o.arrived_at).getTime()) / 60000;
    if (mins < 5) return toast("⏳ Wait " + Math.ceil(5 - mins) + " more min(s)", true);
  }
  const note = reason === "REJECTED" ? (prompt("Reason customer rejected:") || "Rejected at gate") : "Unreachable after 5 mins";
  await db.from("orders").update({ order_status: "FAILED_DELIVERY", delivery_fail_reason: note, completed_at: new Date().toISOString() }).eq("order_id", orderId);
  await notifyUserEvent("DELIVERY_FAILED", o.customer_phone, note, biz.manager_phone || "", biz.business_name, o.order_number);
  toast("⚠️ Logged & Manager alerted"); loadOrders();
}

async function redispatchOrder(orderId) {
  try {
    const pos = await getGps(), o = orders.find(x => x.order_id === orderId);
    await db.from("orders").update({ order_status: "OUT_FOR_DELIVERY", delivery_attempts: Number(o.delivery_attempts || 1) + 1, redispatch_lat: pos.lat, redispatch_lng: pos.lng, arrived_at: null, delivery_fee_status: "PENDING" }).eq("order_id", orderId);
    toast("🔁 Re-dispatched! Detour tier will apply at gate."); loadOrders();
  } catch (e) { toast("⚠️ " + e, true); }
}
