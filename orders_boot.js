async function loadAllData(skipTabReset) {
  if (!user || !user.business_id) return;
  const [bRes, brRes] = await Promise.all([db.from("businesses").select("*").eq("business_id", user.business_id).single(), db.from("business_branches").select("branch_id,branch_name,branch_lat,branch_lng,is_active").eq("business_id", user.business_id).order("created_at")]);
  if (bRes.data) biz = bRes.data;
  bizBranches = brRes.data || new Array();
  renderHeaderLocationPicker();
  if (!skipTabReset) buildTabs();
  else if (user.role === "OWNER" && isLocationGpsMissing()) showTab("Spots");
  await loadOrders(false);
  startOrderAutoRefresh();
}

function startOrderAutoRefresh() {
  if (window._ordPollTmr) return;
  window._ordPollTmr = setInterval(() => {
    if (document.hidden || !user || !user.business_id) return;
    if (document.getElementById("tabOrders")?.classList.contains("hidden")) return;
    if (!document.getElementById("pinModal")?.classList.contains("hidden")) return;
    if (document.getElementById("locSheetOv") || document.getElementById("saEditModal")?.classList.contains("hidden") === false) return;
    loadOrders(true);
  }, 15000);
}

async function loadOrders(isBg) {
  if (!user || !user.business_id) return;
  const now = Date.now();
  if (!window._lastExpireRun || now - window._lastExpireRun > 60000) {
    window._lastExpireRun = now;
    try { db.rpc("expire_stale_orders"); } catch (e) {}
  }
  let q = db.from("orders").select("*").eq("business_id", user.business_id);
  q = user.branch_id ? q.eq("branch_id", user.branch_id) : q.is("branch_id", null);
  const sDate = document.getElementById("orderStartDate")?.value, eDate = document.getElementById("orderEndDate")?.value;
  if (sDate) q = q.gte("created_at", sDate + "T00:00:00+03:00");
  if (eDate) q = q.lte("created_at", eDate + "T23:59:59+03:00");
  const { data } = await q.order("created_at", { ascending: false }).limit(80);
  const next = data || new Array();
  const sig = next.map(o => o.order_id + ":" + o.order_status + ":" + (o.delivery_fee_status || "")).join("|");
  if (isBg && sig === window._lastOrdersSig) return;
  if (isBg && window.scrollY > 40) {
    window._pendingOrders = next; window._pendingSig = sig;
    toast("🔔 New order update — scroll up to view");
    return;
  }
  orders = next; window._lastOrdersSig = sig; renderOrders();
}

function renderOrders() {
  if (!user || isLocationGpsMissing()) return;
  const root = document.getElementById("ordersList"); root.innerHTML = "";
  const isOwner = user.role === "OWNER";
  const activeList = orders.filter(o => ["PAID", "PREPARING", "READY", "OUT_FOR_DELIVERY"].includes(o.order_status));
  const unpaidList = orders.filter(o => ["UNPAID_COUNTER", "PENDING_PAYMENT"].includes(o.order_status));
  const doneList = orders.filter(o => ["DELIVERED", "COMPLETED", "CANCELLED", "EXPIRED", "FAILED_DELIVERY"].includes(o.order_status));
  if (document.getElementById("fltACTIVE")) document.getElementById("fltACTIVE").textContent = "Active (" + activeList.length + ")";
  if (document.getElementById("fltUNPAID")) document.getElementById("fltUNPAID").textContent = "Open Bills (" + unpaidList.length + ")";
  if (document.getElementById("fltDELIVERED")) document.getElementById("fltDELIVERED").textContent = "Completed (" + doneList.length + ")";
  const list = filter === "ACTIVE" ? activeList : filter === "UNPAID" ? unpaidList : doneList;
  document.getElementById("countBadge").textContent = list.length + (list.length === 1 ? " Order" : " Orders");
  if (!list.length) {
    const emptyTitle = filter === "ACTIVE" ? "No active orders" : filter === "UNPAID" ? "No open bills" : "No completed orders";
    root.innerHTML = '<div class="order-card" style="text-align:center;padding:34px 18px;"><div style="width:48px;height:48px;border-radius:50%;background:var(--pill);border:1px solid var(--ibdr);display:inline-flex;align-items:center;justify-content:center;font-size:20px;margin-bottom:12px;">📋</div><div style="font-size:15px;font-weight:800;color:var(--txt);margin-bottom:6px;">' + emptyTitle + '</div><div style="font-size:12px;color:var(--sub);line-height:1.5;">New customer orders from WhatsApp or tables will appear here automatically.</div></div>';
    return;
  }
  list.forEach(o => {
    const st = o.order_status, isDeliv = o.order_type === "DELIVERY";
    const items = (Array.isArray(o.items_json) ? o.items_json : new Array()).map(i => "• " + i.qty + "x " + i.item_name + " — KES " + Number(i.line_total_kes || 0).toLocaleString()).join("<br>");
    const custTag = (o.customer_name ? "👤 " + o.customer_name + " • " : "") + "📞 +" + o.customer_phone;
    const modeTag = isDeliv ? "🛵 " + (o.delivery_address || "Delivery") : o.order_type === "ON_SITE" ? "🏠 " + (o.table_or_spot || "Dine-In") : "🛍️ Takeaway";
    const riderTag = isDeliv && o.rider_phone ? '<div style="font-size:11px;color:#38bdf8;margin-top:4px;">🛵 Rider: +' + o.rider_phone + '</div>' : '';
    let acts = "";
    if (st === "UNPAID_COUNTER" && (isOwner || user.perms?.can_collect_cash)) acts = '<button onclick="markCounterPaid(\'' + o.order_id + '\')" class="act-btn btn-pay">💵 Confirm Cash Paid</button>';
    else if (st === "PAID" && (isOwner || user.perms?.can_prep_orders)) acts = '<button onclick="setOrderStatus(\'' + o.order_id + '\',\'PREPARING\')" class="act-btn btn-create">🔥 ' + lbl("prep_action_label", "Start Preparing") + '</button>';
    else if (st === "PREPARING" && (isOwner || user.perms?.can_prep_orders)) acts = '<button onclick="setOrderStatus(\'' + o.order_id + '\',\'READY\')" class="act-btn btn-create">✅ Mark Ready</button>';
    else if (st === "READY" && !isDeliv && (isOwner || user.perms?.can_dispatch_release)) acts = '<button onclick="openPinVerify(\'' + o.order_id + '\',\'' + o.order_number + '\')" class="act-btn btn-create">🔐 ' + lbl("complete_onsite_label", "Verify PIN & Release") + '</button>';
    const card = document.createElement("div"); card.className = "order-card";
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;"><b>#' + o.order_number + '</b><span class="badge">' + st + '</span></div><div style="font-size:12px;color:#94a3b8;margin-top:4px;">' + custTag + ' • ' + modeTag + '</div>' + riderTag + '<div class="items-box">' + items + '</div><div style="display:flex;justify-content:space-between;align-items:center;font-size:13px;"><span>Meal Total: <b>KES ' + Number(o.total_kes || 0).toLocaleString() + '</b></span>' + (o.delivery_fee_kes > 0 ? '<span style="color:#fbbf24;">Delivery: KES ' + Number(o.delivery_fee_kes).toLocaleString() + ' (' + (o.delivery_fee_status || "PENDING") + ')</span>' : '') + '</div>' + (acts ? '<div class="action-row">' + acts + '</div>' : '');
    root.appendChild(card);
  });
}
