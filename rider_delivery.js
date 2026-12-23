function getUserPerms() {
  if (user.perms) return user.perms;
  const isRider = user.role === "RIDER";
  return { can_collect_cash: !isRider, can_prep_orders: !isRider, can_dispatch_release: !isRider, can_manage_menu: user.role === "OWNER", is_rider: isRider, max_active_orders: isRider ? 1 : 0 };
}

function buildOrderActions(o, s, closed) {
  let btns = "";
  const p = getUserPerms();
  if (closed.includes(s)) {
    if (s === "FAILED_DELIVERY" && !p.is_rider) btns += '<button onclick="redispatchOrder(\'' + o.order_id + '\')" class="act-btn" style="background:#0ea5e9;color:#020617;">🔁 Re-Dispatch</button>';
    return btns;
  }

  const bookExpired = !o.booked_at || (Date.now() - new Date(o.booked_at).getTime()) > 5 * 60000;
  const isBookedByMe = o.booked_by_rider_id === user.staff_id && !bookExpired;
  const isBookedByOther = o.booked_by_rider_id && !bookExpired && o.booked_by_rider_id !== user.staff_id;

  if (p.is_rider) {
    if (o.order_type === "DELIVERY" && s === "READY") {
      if (!o.booked_by_rider_id || bookExpired) {
        btns += '<button onclick="bookDeliveryOrder(\'' + o.order_id + '\')" class="act-btn" style="background:#10b981;color:#fff;">🙋 Book Delivery</button>';
      } else if (isBookedByMe) {
        const secsLeft = Math.max(0, Math.ceil((5 * 60000 - (Date.now() - new Date(o.booked_at).getTime())) / 1000));
        btns += '<span class="badge" style="background:rgba(16,185,129,0.15);color:#10b981;padding:6px 10px;">⏳ Report to Premise (' + Math.floor(secsLeft / 60) + 'm ' + (secsLeft % 60) + 's)</span>';
      }
      return btns;
    }
    if (o.order_type === "DELIVERY" && s === "OUT_FOR_DELIVERY" && o.assigned_rider_id === user.staff_id) {
      if (!o.arrived_at) {
        btns += '<button onclick="markArrivedAtGate(\'' + o.order_id + '\')" class="act-btn" style="background:#38bdf8;color:#020617;">📍 At Gate</button>';
      } else if (!o.delivery_fee_status || o.delivery_fee_status === "PENDING" || o.delivery_fee_status === "STK_SENT") {
        btns += '<button onclick="billDeliveryAtGate(\'' + o.order_id + '\',\'MPESA\')" class="act-btn" style="background:#10b981;color:#fff;">📲 Bill M-Pesa</button><button onclick="billDeliveryAtGate(\'' + o.order_id + '\',\'CASH\')" class="act-btn" style="background:#182136;color:#f8fafc;border:1px solid #28354d;">💵 Cash</button>';
        const waitLeft = Math.max(0, Math.ceil(5 - (Date.now() - new Date(o.arrived_at).getTime()) / 60000));
        btns += '<button onclick="markDeliveryFailed(\'' + o.order_id + '\',\'UNREACHABLE\')" class="act-btn" style="background:rgba(239,68,68,0.14);color:#fca5a5;border:1px solid rgba(239,68,68,0.35);">⚠️ ' + (waitLeft > 0 ? waitLeft + 'm' : 'Unreachable') + '</button><button onclick="markDeliveryFailed(\'' + o.order_id + '\',\'REJECTED\')" class="act-btn" style="background:rgba(239,68,68,0.14);color:#fca5a5;border:1px solid rgba(239,68,68,0.35);">🚫 Reject</button>';
      } else {
        btns += '<button onclick="openPin(\'' + o.order_id + '\',\'' + o.order_number + '\',\'' + (o.delivery_pin || o.handover_pin || "") + '\')" class="act-btn" style="background:#6366f1;color:#fff;">🔐 Verify PIN</button>';
      }
    }
    return btns;
  }

  if (p.can_prep_orders) {
    if (["NEW_PAID", "PAID", "PENDING", "UNPAID"].includes(s)) btns += '<button onclick="setStatus(\'' + o.order_id + '\',\'PREPARING\')" class="act-btn" style="background:#f59e0b;color:#020617;">🔥 ' + lbl("prep_action_label", "Start") + '</button>';
    if (s === "PREPARING") btns += '<button onclick="markOrderReady(\'' + o.order_id + '\')" class="act-btn" style="background:#10b981;color:#fff;">✅ Ready</button>';
  }
  if (p.can_dispatch_release) {
    if (s === "READY" && o.order_type === "DELIVERY") {
      if (isBookedByOther || isBookedByMe) {
        btns += '<button onclick="confirmRiderHandover(\'' + o.order_id + '\',\'' + o.booked_by_rider_id + '\')" class="act-btn" style="background:#0ea5e9;color:#020617;">🚚 Hand Over to Rider</button>';
      } else {
        btns += '<span class="badge" style="color:#94a3b8;padding:6px 8px;">🛵 Waiting for Rider Booking</span>';
      }
    }
    if (o.order_type === "ON_SITE" && ["READY", "PREPARING"].includes(s)) btns += '<button onclick="setStatus(\'' + o.order_id + '\',\'DELIVERED\')" class="act-btn" style="background:#059669;color:#fff;">✨ Complete</button>';
    if (o.order_type === "PICKUP" && s === "READY") btns += '<button onclick="openPin(\'' + o.order_id + '\',\'' + o.order_number + '\',\'' + (o.delivery_pin || o.handover_pin || "") + '\')" class="act-btn" style="background:#6366f1;color:#fff;">🔐 Verify PIN</button>';
  }
  return btns;
}

async function bookDeliveryOrder(orderId) {
  const { data, error } = await db.rpc("book_delivery_order", { p_order_id: orderId, p_rider_id: user.staff_id });
  if (error || !data?.ok) return toast(error?.message || data?.error || "Could not book order", true);
  toast("✅ Order #" + data.order_number + " booked! Report to premise within 5 mins."); loadOrders();
}

async function confirmRiderHandover(orderId, riderId) {
  await db.from("orders").update({ order_status: "OUT_FOR_DELIVERY", assigned_rider_id: riderId }).eq("order_id", orderId);
  toast("🛵 Handed over to rider!"); loadOrders();
}

async function markOrderReady(orderId) {
  const o = orders.find(x => x.order_id === orderId);
  await db.from("orders").update({ order_status: "READY" }).eq("order_id", orderId);
  if (o && o.order_type === "DELIVERY") await fireUserAlert("BROADCAST_RIDERS", orderId);
  toast("✅ Marked Ready!"); loadOrders();
}
