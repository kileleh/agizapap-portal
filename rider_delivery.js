function buildOrderActions(o, s, closed) {
  let btns = "";
  if (!closed.includes(s)) {
    if (user.role !== "RIDER") {
      if (["NEW_PAID", "PAID", "PENDING", "UNPAID"].includes(s)) btns += '<button onclick="setStatus(\'' + o.order_id + '\',\'PREPARING\')" class="act-btn" style="background:#f59e0b;color:#020617;">🔥 ' + lbl("prep_action_label", "Start") + '</button>';
      if (s === "PREPARING") btns += '<button onclick="setStatus(\'' + o.order_id + '\',\'READY\')" class="act-btn" style="background:#10b981;color:#fff;">✅ Ready</button>';
      if (s === "READY" && o.order_type === "DELIVERY") btns += '<button onclick="setStatus(\'' + o.order_id + '\',\'OUT_FOR_DELIVERY\')" class="act-btn" style="background:#0ea5e9;color:#020617;">🛵 Dispatch</button>';
      if (o.order_type === "ON_SITE" && ["READY", "PREPARING"].includes(s)) btns += '<button onclick="setStatus(\'' + o.order_id + '\',\'DELIVERED\')" class="act-btn" style="background:#059669;color:#fff;">✨ Complete</button>';
    }
    if (o.order_type === "DELIVERY" && s === "OUT_FOR_DELIVERY") {
      if (!o.arrived_at) btns += '<button onclick="markArrivedAtGate(\'' + o.order_id + '\')" class="act-btn" style="background:#38bdf8;color:#020617;">📍 At Gate</button>';
      btns += '<button onclick="billDeliveryAtGate(\'' + o.order_id + '\',\'MPESA\')" class="act-btn" style="background:#10b981;color:#fff;">📲 Bill M-Pesa</button><button onclick="billDeliveryAtGate(\'' + o.order_id + '\',\'CASH\')" class="act-btn" style="background:#182136;color:#f8fafc;border:1px solid #28354d;">💵 Cash</button>';
      const waitLeft = o.arrived_at ? Math.max(0, Math.ceil(5 - (Date.now() - new Date(o.arrived_at).getTime()) / 60000)) : 5;
      btns += '<button onclick="markDeliveryFailed(\'' + o.order_id + '\',\'UNREACHABLE\')" class="act-btn" style="background:rgba(239,68,68,0.14);color:#fca5a5;border:1px solid rgba(239,68,68,0.35);">⚠️ ' + (waitLeft > 0 ? waitLeft + 'm' : 'Unreachable') + '</button><button onclick="markDeliveryFailed(\'' + o.order_id + '\',\'REJECTED\')" class="act-btn" style="background:rgba(239,68,68,0.14);color:#fca5a5;border:1px solid rgba(239,68,68,0.35);">🚫 Reject</button>';
    }
    if (o.order_type !== "ON_SITE" && ["READY", "OUT_FOR_DELIVERY"].includes(s)) btns += '<button onclick="openPin(\'' + o.order_id + '\',\'' + o.order_number + '\',\'' + (o.delivery_pin || "") + '\')" class="act-btn" style="background:#6366f1;color:#fff;">🔐 Verify PIN</button>';
  } else if (s === "FAILED_DELIVERY" && user.role !== "RIDER") {
    btns += '<button onclick="redispatchOrder(\'' + o.order_id + '\')" class="act-btn" style="background:#0ea5e9;color:#020617;">🔁 Re-Dispatch</button>';
  }
  return btns;
}

function calcRoadKm(lat1, lng1, lat2, lng2) {
  const R = 6371, dLat = (lat2 - lat1) * Math.PI / 180, dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * Number(biz.road_factor || 1.3);
}

function lookupBandFee(km) {
  const bands = typeof getNormalizedBands === "function" ? getNormalizedBands() : [];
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
    if (!biz.shop_lat || !biz.shop_lng) return toast("⚠️ Owner must pin Shop GPS in Spots & Zones first", true);
    const maxCap = Math.max(0.5, Number(biz.max_delivery_km ?? 10));
    const oneWayKm = calcRoadKm(biz.shop_lat, biz.shop_lng, pos.lat, pos.lng);
    if (oneWayKm > maxCap) return toast("⚠️ Gate is " + oneWayKm.toFixed(1) + " km away (exceeds " + maxCap + " km max limit)", true);
    const baseFee = lookupBandFee(oneWayKm);
    let extraFee = 0;
    if (Number(o.delivery_attempts || 1) > 1 && o.redispatch_lat && o.attempt1_lat && calcRoadKm(o.attempt1_lat, o.attempt1_lng, pos.lat, pos.lng) <= 0.35) {
      const detourKm = calcRoadKm(o.redispatch_lat, o.redispatch_lng, pos.lat, pos.lng) * 2;
      extraFee = lookupBandFee(detourKm);
    }
    const totalDeliv = baseFee + extraFee;
    await db.from("orders").update({ dropoff_lat: pos.lat, dropoff_lng: pos.lng, delivery_fee_kes: totalDeliv, delivery_fee_status: totalDeliv === 0 ? "FREE_ZONE" : (payMethod === "CASH" ? "PAID_CASH" : "STK_SENT") }).eq("order_id", orderId);
    await db.from("saved_landmarks").insert({ business_id: biz.business_id, customer_phone: o.customer_phone, landmark_label: o.delivery_address || "Pinned Gate", lat: pos.lat, lng: pos.lng, distance_km: Number(oneWayKm.toFixed(2)), delivery_fee_kes: baseFee });
    if (totalDeliv === 0) { toast("✅ Within free zone (" + oneWayKm.toFixed(1) + " km) — KES 0!"); }
    else if (payMethod === "MPESA") {
      await notifyUserEvent("DELIVERY_FEE_STK", o.customer_phone, String(totalDeliv), o.order_id, biz.business_name, o.order_number);
      toast("📲 M-Pesa prompt for KES " + totalDeliv + " sent!");
    } else { toast("💵 Logged KES " + totalDeliv + " cash delivery fee."); }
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
    await db.from("orders").update({ order_status: "OUT_FOR_DELIVERY", delivery_attempts: Number(o.delivery_attempts || 1) + 1, redispatch_lat: pos.lat, redispatch_lng: pos.lng, arrived_at: null }).eq("order_id", orderId);
    toast("🔁 Re-dispatched! Detour tier will apply at gate."); loadOrders();
  } catch (e) { toast("⚠️ " + e, true); }
}
