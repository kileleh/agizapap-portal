async function renderDeliveriesTab() {
  const root = document.getElementById("tabDeliveries"); root.innerHTML = "";
  const { data: released } = await db.rpc("release_stale_deliveries", { p_business_id: biz.business_id });
  if (Array.isArray(released) && released.length > 0) {
    for (const r of released) await fireUserAlert("ORDER_READY", r.released_order_id);
    toast("🔄 Released " + released.length + " expired delivery booking(s) (>5 mins)");
  }

  let q = db.from("orders").select("*").eq("business_id", biz.business_id).eq("order_type", "DELIVERY");
  q = user.branch_id ? q.eq("branch_id", user.branch_id) : q.is("branch_id", null);
  const [oRes, sRes, rRes] = await Promise.all([
    q.order("created_at", { ascending: false }).limit(50),
    db.rpc("get_business_staff", { p_actor_id: user.staff_id, p_business_id: biz.business_id }),
    db.from("business_roles").select("role_id").eq("business_id", biz.business_id).eq("is_rider", true)
  ]);

  const delivs = oRes.data || new Array();
  const riderRoleIds = new Set((rRes.data || new Array()).map(r => String(r.role_id)));
  const riders = (sRes.data || new Array()).filter(s => s.is_active !== false && (s.role === "RIDER" || (s.custom_role_id && riderRoleIds.has(String(s.custom_role_id)))));

  const hdr = elCard("🛵 Live Delivery Dispatch & SLA Monitor (" + delivs.length + ")");
  hdr.querySelector("h3").outerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;"><h3 style="font-size:16px;font-weight:700;">🛵 Delivery Dispatch (' + delivs.length + ')</h3><button onclick="renderDeliveriesTab()" class="btn-sm btn-util">🔄 Refresh / Sweep 5m</button></div>';
  root.appendChild(hdr);

  if (!delivs.length) {
    root.insertAdjacentHTML("beforeend", '<div class="order-card" style="text-align:center;color:#94a3b8;font-size:13px;">No delivery orders found for this location.</div>');
    return;
  }

  delivs.forEach(o => {
    const st = o.order_status, isDone = st === "DELIVERED", isActive = ["READY", "OUT_FOR_DELIVERY"].includes(st);
    const assigned = riders.find(r => String(r.phone).replace(/\D/g, "") === String(o.rider_phone || "").replace(/\D/g, ""));
    const riderLabel = o.rider_phone ? (assigned ? (assigned.staff_name || assigned.full_name) + " (+" + o.rider_phone + ")" : "+" + o.rider_phone) : "Unassigned — Open for Booking";
    const custLabel = (o.customer_name ? o.customer_name + " • " : "") + "+" + o.customer_phone;
    const locVerifiedBadge = o.delivery_fee_verified ? ' <span style="color:#10b981;font-size:11px;font-weight:700;">(Verified)</span>' : ' <span style="color:#fbbf24;font-size:11px;">(Est.)</span>';
    const estMins = Number(o.estimated_delivery_mins || 25);
    const startMs = o.notified_ready_at ? new Date(o.notified_ready_at).getTime() : new Date(o.created_at).getTime();
    const endMs = isDone && o.completed_at ? new Date(o.completed_at).getTime() : Date.now();
    const actualMins = Math.max(1, Math.round((endMs - startMs) / 60000));
    const diff = actualMins - estMins;
    const slaBadge = isDone
      ? (diff <= 0 ? '<span style="color:#10b981;font-weight:700;">✅ ' + actualMins + 'm vs ' + estMins + 'm ETA</span>' : '<span style="color:#fca5a5;font-weight:700;">⚠️ ' + actualMins + 'm vs ' + estMins + 'm ETA (+' + diff + 'm)</span>')
      : '<span style="color:#38bdf8;font-weight:700;">⏱️ ' + actualMins + 'm elapsed / ' + estMins + 'm ETA</span>';

    let bookTimer = "";
    if (st === "OUT_FOR_DELIVERY" && o.booked_at) {
      const remSec = Math.max(0, 300 - Math.floor((Date.now() - new Date(o.booked_at).getTime()) / 1000));
      bookTimer = '<div style="font-size:11px;color:#fbbf24;margin-top:4px;">⏳ 5-Min Auto-Release Window: <b>' + Math.floor(remSec / 60) + 'm ' + (remSec % 60) + 's</b> left</div>';
    }

    let reassignHtml = "";
    if (isActive) {
      const opts = ['<option value="OPEN">🔄 Release to Open Pool (All Riders)</option>'].concat(riders.map(r => '<option value="' + r.phone + '"' + (String(r.phone).replace(/\D/g, "") === String(o.rider_phone || "").replace(/\D/g, "") ? " selected" : "") + '>🛵 Assign: ' + (r.staff_name || r.full_name) + '</option>')).join("");
      reassignHtml = '<div style="display:flex;gap:8px;margin-top:10px;"><select id="reas_' + o.order_id + '" style="flex:1;margin:0;height:38px;font-size:12px;">' + opts + '</select><button onclick="reassignDeliveryOrder(\'' + o.order_id + '\')" class="btn-sm btn-nav" style="height:38px;white-space:nowrap;">Apply</button></div>';
    }

    const card = document.createElement("div"); card.className = "order-card";
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;"><b>#' + o.order_number + '</b><span class="badge">' + st + '</span></div><div style="font-size:12px;color:#cbd5e1;margin-top:6px;">👤 <b>Customer:</b> ' + custLabel + '</div><div style="font-size:12px;color:#cbd5e1;margin-top:3px;">🛵 <b>Rider:</b> ' + riderLabel + '</div><div style="font-size:12px;color:#94a3b8;margin-top:3px;">📍 ' + (o.delivery_address || "Delivery") + locVerifiedBadge + '</div>' + bookTimer + '<div style="display:flex;justify-content:space-between;align-items:center;font-size:12px;margin-top:8px;padding-top:8px;border-top:1px solid #1f293d;"><span>Fee: <b>KES ' + Number(o.delivery_fee_kes || 0).toLocaleString() + '</b></span>' + slaBadge + '</div>' + reassignHtml;
    root.appendChild(card);
  });
}

async function reassignDeliveryOrder(orderId) {
  const val = document.getElementById("reas_" + orderId)?.value;
  if (!val) return;
  if (val === "OPEN") {
    await db.from("orders").update({ order_status: "READY", rider_phone: null, booked_at: null }).eq("order_id", orderId);
    await fireUserAlert("ORDER_READY", orderId);
    toast("🔄 Released back to all riders!");
  } else {
    const norm = normalizeKePhone(val) || val.replace(/\D/g, "");
    await db.from("orders").update({ order_status: "OUT_FOR_DELIVERY", rider_phone: norm, booked_at: new Date().toISOString() }).eq("order_id", orderId);
    await fireUserAlert("DIRECT_ASSIGN", orderId);
    toast("✅ Reassigned to +" + norm);
  }
  renderDeliveriesTab();
}
