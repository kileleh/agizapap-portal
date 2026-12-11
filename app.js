const SUPA_URL = "https://" + "gtlwoytrhmfiqanuhdil" + ".supabase.co";
const SUPA_KEY = "sb_publishable_o92i3MCyxJr5kF6siH8J9g_ALXUz9DW";
let db = null, user = null, biz = {}, orders = [], filter = "ACTIVE", pinTarget = null;

const lbl = (k, d) => (biz && biz.ui_labels && biz.ui_labels[k]) || d;

function toast(msg, err) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.style.background = err ? "#e11d48" : "#059669";
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 3500);
}

function bootSupabase(cb) {
  if (window.supabase) { db = window.supabase.createClient(SUPA_URL, SUPA_KEY); return cb(); }
  const s = document.createElement("script");
  s.src = "https://" + "cdn.jsdelivr.net" + "/npm/@supabase/supabase-js@2";
  s.onload = () => { db = window.supabase.createClient(SUPA_URL, SUPA_KEY); cb(); };
  document.head.appendChild(s);
}

async function handleLogin() {
  const phone = document.getElementById("loginPhone").value.trim();
  const pin = document.getElementById("loginPin").value.trim();
  if (!phone || !pin) return toast("Enter phone and PIN", true);
  const { data, error } = await db.from("staff_users").select("*").eq("phone", phone).eq("is_active", true);
  if (error) return toast(error.message, true);
  const match = (data || []).find(u => u.staff_pin === pin || u.pin_code === pin);
  if (!match) return toast("Invalid phone or PIN", true);
  user = match;
  localStorage.setItem("agizapap_user", JSON.stringify(match));
  startApp();
}

async function startApp() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appScreen").classList.remove("hidden");
  document.getElementById("roleBadge").textContent = user.role;
  document.getElementById("staffSubtitle").textContent = user.full_name || user.staff_name;
  buildTabs();
  await loadAllData();
  db.channel("live-orders").on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: "business_id=eq." + user.business_id }, loadOrders).subscribe();
}

function buildTabs() {
  const tabs = [{ id: "Orders", label: "📋 " + lbl("order_noun", "Orders") }];
  if (user.role === "OWNER") {
    tabs.push({ id: "Catalog", label: "🏷️ " + lbl("catalog_noun", "Catalog") });
    const on = !biz || biz.enable_onsite !== false;
    const del = !biz || biz.enable_delivery !== false;
    if (on || del) {
      const r = lbl("resource_noun", "Spot");
      tabs.push({ id: "Spots", label: "📍 " + (on && del ? r + "s & Zones" : on ? r + "s" : "Zones") });
    }
    tabs.push({ id: "Settings", label: "⚙️ Setup" });
  }
  document.getElementById("navTabs").innerHTML = tabs.map((t, i) =>
    `<button onclick="showTab('${t.id}')" id="btn${t.id}" class="tab-btn ${i === 0 ? "active" : ""}">${t.label}</button>`
  ).join("");
}

function showTab(id) {
  ["Orders", "Catalog", "Spots", "Settings"].forEach(t => {
    document.getElementById("tab" + t).classList.toggle("hidden", t !== id);
    const b = document.getElementById("btn" + t);
    if (b) b.className = "tab-btn" + (t === id ? " active" : "");
  });
}

async function loadAllData() {
  const res = await db.from("businesses").select("*").eq("business_id", user.business_id).single();
  if (res.error) {
    toast("Biz load error: " + res.error.message, true);
    document.getElementById("bizTitle").textContent = "Workspace";
  } else if (res.data) {
    biz = res.data;
    document.getElementById("bizTitle").textContent = biz.business_name;
  }
  buildTabs();
  await loadOrders();
  if (user.role === "OWNER" && typeof renderOwner === "function") {
    await renderOwner();
  }
}

async function loadOrders() {
  const res = await db.from("orders").select("*").eq("business_id", user.business_id).order("created_at", { ascending: false }).limit(50);
  if (res.error) return toast("Orders error: " + res.error.message, true);
  orders = res.data || [];
  renderOrders();
}

function setFilter(f) {
  filter = f;
  ["ACTIVE", "UNPAID", "DELIVERED"].forEach(k => {
    document.getElementById("flt" + k).className = "tab-btn" + (k === f ? " active" : "");
  });
  renderOrders();
}

function renderOrders() {
  const list = orders.filter(o => {
    const s = (o.order_status || "PENDING").toUpperCase();
    const paid = Boolean(o.mpesa_receipt) || ["NEW_PAID", "PAID", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"].includes(s);
    if (user.role === "RIDER") return filter === "DELIVERED" ? s === "DELIVERED" : (o.order_type === "DELIVERY" && ["READY", "OUT_FOR_DELIVERY", "NEW_PAID", "PREPARING"].includes(s));
    if (filter === "DELIVERED") return ["DELIVERED", "COMPLETED", "CANCELLED"].includes(s);
    if (filter === "UNPAID") return !paid && !["DELIVERED", "COMPLETED", "CANCELLED"].includes(s);
    return paid && !["DELIVERED", "COMPLETED", "CANCELLED"].includes(s);
  });
  document.getElementById("countBadge").textContent = list.length + " items";
  document.getElementById("ordersList").innerHTML = list.length ? list.map(o => {
    const s = (o.order_status || "PENDING").toUpperCase();
    let items = [];
    if (Array.isArray(o.items_json)) items = o.items_json;
    else { try { items = JSON.parse(o.items_json || "[]"); } catch(e) { items = []; } }
    const where = o.order_type === "ON_SITE" ? "🏠 " + lbl("onsite_label", "On-Site") + ": " + (o.table_or_spot || "-") : o.order_type === "DELIVERY" ? "🛵 " + (o.delivery_address || "Delivery") : "🛍️ Pickup";
    let btns = "";
    if (s !== "DELIVERED" && s !== "COMPLETED") {
      if (user.role !== "RIDER") {
        if (["NEW_PAID", "PAID", "PENDING", "UNPAID"].includes(s)) btns += `<button onclick="setStatus('${o.order_id}','PREPARING')" class="act-btn" style="background:#f59e0b;color:#020617;">🔥 ${lbl("prep_action_label", "Start")}</button>`;
        if (s === "PREPARING") btns += `<button onclick="setStatus('${o.order_id}','READY')" class="act-btn" style="background:#10b981;color:#020617;">✅ Ready</button>`;
        if (s === "READY" && o.order_type === "DELIVERY") btns += `<button onclick="setStatus('${o.order_id}','OUT_FOR_DELIVERY')" class="act-btn" style="background:#0ea5e9;color:#020617;">🛵 Dispatch</button>`;
        if (o.order_type === "ON_SITE" && ["READY", "PREPARING"].includes(s)) btns += `<button onclick="setStatus('${o.order_id}','DELIVERED')" class="act-btn" style="background:#059669;color:#fff;">✨ Complete</button>`;
      }
      if (o.order_type !== "ON_SITE" && ["READY", "OUT_FOR_DELIVERY"].includes(s)) btns += `<button onclick="openPin('${o.order_id}','${o.order_number}','${o.delivery_pin || ""}')" class="act-btn" style="background:#6366f1;color:#fff;">🔐 Verify PIN</button>`;
    }
    return `<div class="order-card"><div style="display:flex;justify-content:space-between;align-items:center;"><span style="font-weight:800;font-size:16px;">#${o.order_number} <span style="font-size:11px;color:#94a3b8;">(${s})</span></span><span style="font-weight:800;color:#34d399;font-size:14px;">KES ${o.total_kes}</span></div><div style="font-size:12px;color:#94a3b8;display:flex;justify-content:space-between;margin-top:6px;"><span>${where}</span><a href="tel:+${o.customer_phone}" style="color:#cbd5e1;">+${o.customer_phone}</a></div><div class="items-box">${items.map(i => `<div>• <b>${i.qty}x</b> ${i.item_name}</div>`).join("")}</div>${btns ? `<div class="action-row">${btns}</div>` : ""}</div>`;
  }).join("") : `<div style="text-align:center;padding:40px 10px;color:#64748b;font-size:14px;">No records found</div>`;
}

async function setStatus(id, st) { await db.from("orders").update({ order_status: st }).eq("order_id", id); toast("Updated to " + st); loadOrders(); }
function openPin(id, num, pin) { pinTarget = { id, pin: pin.trim().toUpperCase() }; document.getElementById("pinModalSub").textContent = "Enter PIN for Order #" + num; document.getElementById("pinInput").value = ""; document.getElementById("pinModal").classList.remove("hidden"); }
function closePin() { document.getElementById("pinModal").classList.add("hidden"); }
async function submitPin() { const val = document.getElementById("pinInput").value.trim().toUpperCase(); if (pinTarget.pin && val !== pinTarget.pin) return toast("Incorrect PIN", true); await setStatus(pinTarget.id, "DELIVERED"); closePin(); }

bootSupabase(() => {
  document.getElementById("loginBtn").onclick = handleLogin;
  document.getElementById("refreshBtn").onclick = loadAllData;
  document.getElementById("logoutBtn").onclick = () => { localStorage.removeItem("agizapap_user"); location.reload(); };
  document.getElementById("fltACTIVE").onclick = () => setFilter("ACTIVE");
  document.getElementById("fltUNPAID").onclick = () => setFilter("UNPAID");
  document.getElementById("fltDELIVERED").onclick = () => setFilter("DELIVERED");
  document.getElementById("cancelPinBtn").onclick = closePin;
  document.getElementById("submitPinBtn").onclick = submitPin;
  const saved = localStorage.getItem("agizapap_user");
  if (saved) { user = JSON.parse(saved); startApp(); }
});
