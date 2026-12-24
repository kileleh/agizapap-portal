function isLocationGpsMissing() {
  if (!biz || biz.enable_delivery === false) return false;
  if (user.branch_id) {
    const br = (bizBranches || new Array()).find(x => x.branch_id === user.branch_id);
    return br ? (!br.branch_lat || !br.branch_lng) : false;
  }
  return !biz.shop_lat || !biz.shop_lng;
}

function buildTabs() {
  const nav = document.getElementById("navTabs"); nav.innerHTML = "";
  const isOwner = user.role === "OWNER";
  const tabs = [["Orders", "📋 " + lbl("order_noun", "Orders")]];
  if (isOwner && biz.enable_delivery !== false) tabs.push(["Deliveries", "🛵 Deliveries"]);
  if (isOwner || user.perms?.can_manage_menu) tabs.push(["Catalog", "🏷️ " + lbl("catalog_noun", "Menu")]);
  if (isOwner || user.perms?.can_manage_menu) tabs.push(["Spots", "📍 Zones"]);
  if (isOwner) tabs.push(["Settings", "⚙️ Setup"]);
  nav.style.gridTemplateColumns = "repeat(" + tabs.length + ",minmax(0,1fr))";
  nav.style.alignItems = "center";
  tabs.forEach(([id, label]) => {
    const b = document.createElement("button"); b.id = "nav" + id; b.className = "tab-btn";
    b.style.cssText = "white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:9px 4px;font-size:11.5px;";
    b.textContent = label; b.onclick = () => showTab(id); nav.appendChild(b);
  });
  showTab(isOwner && isLocationGpsMissing() ? "Spots" : "Orders");
}

function showTab(id) {
  const isOwner = user.role === "OWNER", gpsMissing = isLocationGpsMissing();
  if (gpsMissing && isOwner && id !== "Spots") { toast("🔒 Pin your Shop/Branch GPS first to unlock the portal", true); id = "Spots"; }
  ["Orders", "Deliveries", "Catalog", "Spots", "Settings", "SuperAdmin"].forEach(t => {
    const el = document.getElementById("tab" + t), nb = document.getElementById("nav" + t);
    if (el) el.classList.toggle("hidden", t !== id);
    if (nb) { nb.classList.toggle("active", t === id); nb.style.opacity = (gpsMissing && isOwner && t !== "Spots") ? "0.4" : "1"; }
  });
  if (gpsMissing && !isOwner) { document.getElementById("ordersList").innerHTML = '<div class="order-card" style="text-align:center;border-color:#f59e0b;"><h3 style="color:#fbbf24;margin-bottom:6px;">🔒 Location GPS Not Set</h3><p style="font-size:13px;color:#cbd5e1;">Ask your Business Owner to sign in and pin the Shop/Branch GPS location before taking orders.</p></div>'; return; }
  if (id === "Orders") renderOrders();
  if (id === "Deliveries" && typeof renderDeliveriesTab === "function") renderDeliveriesTab();
  if (id === "Catalog" && typeof renderCatalogTab === "function") renderCatalogTab();
  if (id === "Spots" && typeof renderSpotsTab === "function") renderSpotsTab();
  if (id === "Settings" && typeof renderSettingsTab === "function") renderSettingsTab();
}

async function loadAllData(skipTabReset) {
  const [bRes, brRes] = await Promise.all([db.from("businesses").select("*").eq("business_id", user.business_id).single(), db.from("business_branches").select("branch_id,branch_name,branch_lat,branch_lng,is_active").eq("business_id", user.business_id).order("created_at")]);
  if (bRes.data) biz = bRes.data;
  bizBranches = brRes.data || new Array();
  renderHeaderLocationPicker();
  if (!skipTabReset) buildTabs();
  else if (user.role === "OWNER" && isLocationGpsMissing()) showTab("Spots");
  await loadOrders();
}

async function loadOrders() {
  await db.rpc("expire_stale_orders");
  let q = db.from("orders").select("*").eq("business_id", user.business_id);
  q = user.branch_id ? q.eq("branch_id", user.branch_id) : q.is("branch_id", null);
  const sDate = document.getElementById("orderStartDate")?.value, eDate = document.getElementById("orderEndDate")?.value;
  if (sDate) q = q.gte("created_at", sDate + "T00:00:00+03:00");
  if (eDate) q = q.lte("created_at", eDate + "T23:59:59+03:00");
  const { data } = await q.order("created_at", { ascending: false }).limit(80);
  orders = data || new Array();
  renderOrders();
}

function renderOrders() {
  if (isLocationGpsMissing()) return;
  const root = document.getElementById("ordersList"); root.innerHTML = "";
  const isOwner = user.role === "OWNER";
  const activeList = orders.filter(o => ["PAID", "PREPARING", "READY", "OUT_FOR_DELIVERY"].includes(o.order_status));
  const unpaidList = orders.filter(o => ["UNPAID_COUNTER", "PENDING_PAYMENT"].includes(o.order_status));
  const doneList = orders.filter(o => ["DELIVERED", "COMPLETED", "CANCELLED", "EXPIRED", "FAILED_DELIVERY"].includes(o.order_status));

  const bAct = document.getElementById("fltACTIVE"), bUnp = document.getElementById("fltUNPAID"), bDel = document.getElementById("fltDELIVERED");
  if (bAct) bAct.textContent = "Active (" + activeList.length + ")";
  if (bUnp) bUnp.textContent = "Open Bills (" + unpaidList.length + ")";
  if (bDel) bDel.textContent = "Completed (" + doneList.length + ")";

  const list = filter === "ACTIVE" ? activeList : filter === "UNPAID" ? unpaidList : doneList;
  document.getElementById("countBadge").textContent = list.length + " item" + (list.length === 1 ? "" : "s");
  if (!list.length) { root.innerHTML = '<div class="order-card" style="text-align:center;color:#94a3b8;font-size:13px;">No orders in this view.</div>'; return; }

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

async function setOrderStatus(id, next) {
  await db.from("orders").update({ order_status: next }).eq("order_id", id);
  if (next === "READY") await fireUserAlert("ORDER_READY", id);
  toast("✅ Updated to " + next); loadOrders();
}

function openPinVerify(id, num) {
  pinTarget = id; document.getElementById("pinModalSub").textContent = "Enter customer's 4-character PIN for Order #" + num;
  document.getElementById("pinInput").value = ""; document.getElementById("pinModal").classList.remove("hidden");
}

function bootPortal() {
  if (!db && typeof createNativeClient === "function") db = createNativeClient(SUPA_URL, SUPA_KEY);
  ["ACTIVE", "UNPAID", "DELIVERED"].forEach(f => {
    const b = document.getElementById("flt" + f);
    if (b) b.onclick = () => { filter = f; ["ACTIVE", "UNPAID", "DELIVERED"].forEach(x => document.getElementById("flt" + x)?.classList.toggle("active", x === f)); renderOrders(); };
  });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
  const sEl = document.getElementById("orderStartDate"), eEl = document.getElementById("orderEndDate");
  if (sEl && eEl) { sEl.value = today; eEl.value = today; sEl.onchange = loadOrders; eEl.onchange = loadOrders; }
  const clr = document.getElementById("clearDateBtn");
  if (clr) clr.onclick = () => { if (sEl && eEl) { sEl.value = today; eEl.value = today; } loadOrders(); };
  document.getElementById("cancelPinBtn").onclick = () => document.getElementById("pinModal").classList.add("hidden");
  document.getElementById("submitPinBtn").onclick = async () => {
    const val = document.getElementById("pinInput").value.trim().toUpperCase(), o = orders.find(x => x.order_id === pinTarget);
    if (!o || val !== String(o.handover_pin || "").toUpperCase()) return toast("❌ Wrong Handover PIN", true);
    await db.from("orders").update({ order_status: "DELIVERED", completed_at: new Date().toISOString() }).eq("order_id", o.order_id);
    document.getElementById("pinModal").classList.add("hidden"); toast("✅ Order released!"); loadOrders();
  };
  const saved = store.getItem("agizapap_user");
  if (saved) { try { user = JSON.parse(saved); startApp(); } catch (e) { store.removeItem("agizapap_user"); } }
}
