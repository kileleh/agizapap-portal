const eatDateStr = iso => new Date(iso || Date.now()).toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
const fmtOrderTime = iso => new Date(iso).toLocaleString("en-KE", { timeZone: "Africa/Nairobi", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: true });
let startDate = eatDateStr(), endDate = eatDateStr();

function buildTabs() {
  const tabs = new Array({ id: "Orders", label: "📋 " + lbl("order_noun", "Orders") });
  if (user.role === "OWNER") {
    tabs.push({ id: "Catalog", label: "🏷️ " + lbl("catalog_noun", "Catalog") });
    const on = !biz || biz.enable_onsite !== false, del = !biz || biz.enable_delivery !== false;
    if (on || del) { const r = lbl("resource_noun", "Spot"); tabs.push({ id: "Spots", label: "📍 " + (on && del ? r + "s & Zones" : on ? r + "s" : "Zones") }); }
    tabs.push({ id: "Settings", label: "⚙️ Setup" });
  }
  document.getElementById("navTabs").innerHTML = tabs.map((t, i) => '<button onclick="showTab(\'' + t.id + '\')" id="btn' + t.id + '" class="tab-btn ' + (i === 0 ? "active" : "") + '">' + t.label + '</button>').join("");
}

function showTab(id) { ["Orders", "Catalog", "Spots", "Settings", "SuperAdmin"].forEach(t => { const el = document.getElementById("tab" + t); if (el) el.classList.toggle("hidden", t !== id); const b = document.getElementById("btn" + t); if (b) b.className = "tab-btn" + (t === id ? " active" : ""); }); }
async function loadAllData() { const res = await db.from("businesses").select("*").eq("business_id", user.business_id).single(); if (res.data) { biz = res.data; document.getElementById("bizTitle").textContent = biz.business_name; await verifyActiveSession(); } buildTabs(); await loadOrders(); if (user.role === "OWNER" && typeof renderOwner === "function") await renderOwner(); }

async function loadOrders() {
  let q = db.from("orders").select("*").eq("business_id", user.business_id).order("created_at", { ascending: false });
  if (startDate) q = q.gte("created_at", new Date(startDate + "T00:00:00+03:00").toISOString());
  if (endDate) q = q.lte("created_at", new Date(endDate + "T23:59:59.999+03:00").toISOString());
  const res = await q.limit(startDate || endDate ? 200 : 60);
  orders = res.data || new Array(); renderOrders();
}

function setFilter(f) { filter = f; ["ACTIVE", "UNPAID", "DELIVERED"].forEach(k => { document.getElementById("flt" + k).className = "tab-btn" + (k === f ? " active" : ""); }); renderOrders(); }

function renderOrders() {
  const closed = new Array("DELIVERED", "COMPLETED", "CANCELLED", "FAILED_DELIVERY");
  const list = orders.filter(o => {
    const s = (o.order_status || "PENDING").toUpperCase(), paid = Boolean(o.mpesa_receipt) || ["NEW_PAID", "PAID", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED_DELIVERY"].includes(s);
    if (user.role === "RIDER") return filter === "DELIVERED" ? closed.includes(s) : (o.order_type === "DELIVERY" && ["READY", "OUT_FOR_DELIVERY", "NEW_PAID", "PREPARING"].includes(s));
    if (filter === "DELIVERED") return closed.includes(s);
    if (filter === "UNPAID") return !paid && !closed.includes(s);
    return paid && !closed.includes(s);
  });
  document.getElementById("countBadge").textContent = list.length + " items";
  document.getElementById("ordersList").innerHTML = list.length ? list.map(o => {
    const s = (o.order_status || "PENDING").toUpperCase(), items = Array.isArray(o.items_json) ? o.items_json : JSON.parse(o.items_json || "[]"), where = o.order_type === "ON_SITE" ? "🏠 " + lbl("onsite_label", "On-Site") + ": " + (o.table_or_spot || "-") : o.order_type === "DELIVERY" ? "🛵 " + (o.delivery_address || "Delivery") : "🛍️ Pickup";
    const rateHtml = o.rating ? '<div style="margin-top:8px;"><span class="badge">' + '⭐'.repeat(o.rating) + (o.feedback_note ? ' • "' + o.feedback_note + '"' : '') + '</span></div>' : '';
    const failHtml = s === "FAILED_DELIVERY" ? '<div style="margin-top:8px;color:#fca5a5;font-size:12px;">⚠️ ' + (o.delivery_fail_reason || "Delivery failed") + '</div>' : '';
    const delivTag = o.order_type === "DELIVERY" && o.delivery_fee_kes > 0 ? '<div style="font-size:11px;color:#38bdf8;margin-top:4px;">🛵 Delivery Fee: KES ' + o.delivery_fee_kes + ' (' + (o.delivery_fee_status || "PENDING") + ')</div>' : '';
    const btns = typeof buildOrderActions === "function" ? buildOrderActions(o, s, closed) : "";
    return '<div class="order-card"><div style="display:flex;justify-content:space-between;"><span style="font-weight:800;">#' + o.order_number + ' <small style="color:#94a3b8;">(' + s + ')</small></span><span style="color:#10b981;font-weight:800;">KES ' + o.total_kes + '</span></div><div style="font-size:12px;color:#94a3b8;margin-top:6px;">🕒 ' + fmtOrderTime(o.created_at) + ' • ' + where + ' • +' + o.customer_phone + '</div>' + delivTag + '<div class="items-box">' + items.map(i => '<div>• <b>' + i.qty + 'x</b> ' + i.item_name + '</div>').join("") + '</div>' + rateHtml + failHtml + (btns ? '<div class="action-row" style="flex-wrap:wrap;">' + btns + '</div>' : '') + '</div>';
  }).join("") : '<div style="text-align:center;padding:40px;color:#64748b;">No orders for ' + (startDate || endDate ? (startDate || "...") + " → " + (endDate || "...") : "selected range") + '</div>';
}

async function setStatus(id, st) { const patch = { order_status: st }; if (st === "DELIVERED" || st === "COMPLETED") patch.completed_at = new Date().toISOString(); await db.from("orders").update(patch).eq("order_id", id); toast("Updated to " + st); loadOrders(); }
function openPin(id, num, pin) { pinTarget = { id, pin: pin.trim().toUpperCase() }; document.getElementById("pinModalSub").textContent = "PIN for #" + num; document.getElementById("pinInput").value = ""; document.getElementById("pinModal").classList.remove("hidden"); }
function closePin() { document.getElementById("pinModal").classList.add("hidden"); }
async function submitPin() { const val = document.getElementById("pinInput").value.trim().toUpperCase(); if (pinTarget.pin && val !== pinTarget.pin) return toast("Incorrect PIN", true); await setStatus(pinTarget.id, "DELIVERED"); closePin(); }

function wireEvents() {
  document.getElementById("loginBtn").onclick = handleLogin;
  document.getElementById("logoutBtn").onclick = () => { store.removeItem("agizapap_user"); location.reload(); };
  document.getElementById("fltACTIVE").onclick = () => setFilter("ACTIVE");
  document.getElementById("fltUNPAID").onclick = () => setFilter("UNPAID");
  document.getElementById("fltDELIVERED").onclick = () => setFilter("DELIVERED");
  const sInp = document.getElementById("orderStartDate"), eInp = document.getElementById("orderEndDate"), clrBtn = document.getElementById("clearDateBtn");
  const applyBounds = () => { const today = eatDateStr(); sInp.max = eInp.value && eInp.value < today ? eInp.value : today; eInp.max = today; eInp.min = sInp.value || ""; };
  const syncDates = () => {
    const today = eatDateStr();
    if (sInp.value && sInp.value > today) { sInp.value = today; toast("⚠️ Future dates are not allowed", true); }
    if (eInp.value && eInp.value > today) { eInp.value = today; toast("⚠️ Future dates are not allowed", true); }
    if (sInp.value && eInp.value && sInp.value > eInp.value) { toast("⚠️ Start date must be on or before end date", true); sInp.value = startDate || eInp.value; }
    startDate = sInp.value; endDate = eInp.value; applyBounds(); clrBtn.textContent = startDate || endDate ? "All" : "Today"; loadOrders();
  };
  sInp.value = startDate; eInp.value = endDate; applyBounds(); sInp.onchange = syncDates; eInp.onchange = syncDates;
  clrBtn.onclick = () => { const hasFilter = Boolean(startDate || endDate); const t = eatDateStr(); sInp.value = hasFilter ? "" : t; eInp.value = hasFilter ? "" : t; syncDates(); };
  document.getElementById("cancelPinBtn").onclick = closePin; document.getElementById("submitPinBtn").onclick = submitPin;
  const saved = store.getItem("agizapap_user"); if (saved) { user = JSON.parse(saved); startApp(); }
}

const sbScript = document.createElement("script");
sbScript.src = "https://" + "cdn.jsdelivr.net" + "/npm/@supabase/supabase-js@2";
sbScript.onload = () => { db = window.supabase.createClient(SUPA_URL, SUPA_KEY); wireEvents(); };
document.head.appendChild(sbScript);
