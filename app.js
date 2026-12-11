const SUPA_URL = "https://" + "gtlwoytrhmfiqanuhdil" + ".supabase.co";
const SUPA_KEY = "sb_publishable_o92i3MCyxJr5kF6siH8J9g_ALXUz9DW";
const db = window.supabase.createClient(SUPA_URL, SUPA_KEY);

let user = null, biz = null, orders = [], filter = "ACTIVE", pinTarget = null;
const lbl = (k, d) => (biz && biz.ui_labels && biz.ui_labels[k]) || d;

function toast(msg, err) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.className = "fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl text-xs font-bold " + (err ? "bg-rose-600 text-white" : "bg-emerald-600 text-white");
  el.classList.remove("hidden");
  setTimeout(() => el.classList.add("hidden"), 3000);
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
  await loadAllData();
  db.channel("live-orders").on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: "business_id=eq." + user.business_id }, loadOrders).subscribe();
}

function buildTabs() {
  const tabs = [{ id: "Orders", label: "📋 " + lbl("order_noun", "Orders") }];
  if (user.role === "OWNER") {
    tabs.push({ id: "Catalog", label: "🏷️ " + lbl("catalog_noun", "Catalog") });
    const on = biz.enable_onsite !== false, del = biz.enable_delivery !== false;
    if (on || del) {
      const r = lbl("resource_noun", "Spot");
      tabs.push({ id: "Spots", label: "📍 " + (on && del ? r + "s & Zones" : on ? r + "s" : "Zones") });
    }
    tabs.push({ id: "Settings", label: "⚙️ Setup" });
  }
  document.getElementById("navTabs").innerHTML = tabs.map((t, i) =>
    `<button onclick="showTab('${t.id}')" id="btn${t.id}" class="px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${i === 0 ? "bg-emerald-500 text-slate-950" : "bg-slate-900 text-slate-300"}">${t.label}</button>`
  ).join("");
}

function showTab(id) {
  ["Orders", "Catalog", "Spots", "Settings"].forEach(t => {
    document.getElementById("tab" + t).classList.toggle("hidden", t !== id);
    const b = document.getElementById("btn" + t);
    if (b) b.className = "px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap " + (t === id ? "bg-emerald-500 text-slate-950" : "bg-slate-900 text-slate-300");
  });
}

async function loadAllData() {
  const res = await db.from("businesses").select("*").eq("business_id", user.business_id).single();
  if (res.data) { biz = res.data; document.getElementById("bizTitle").textContent = biz.business_name; }
  buildTabs();
  await loadOrders();
  if (user.role === "OWNER" && typeof renderOwner === "function") await renderOwner();
}

async function loadOrders() {
  const res = await db.from("orders").select("*").eq("business_id", user.business_id).order("created_at", { ascending: false }).limit(50);
  orders = res.data || [];
  renderOrders();
}

function setFilter(f) {
  filter = f;
  ["ACTIVE", "UNPAID", "DELIVERED"].forEach(k => {
    document.getElementById("flt" + k).className = "px-3 py-1.5 rounded-lg text-xs font-bold " + (k === f ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-300");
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
    const items = Array.isArray(o.items_json) ? o.items_json : JSON.parse(o.items_json || "[]");
    const mapUrl = (o.customer_lat && o.customer_lng) ? ` <a href="${"https://google.com" + o.customer_lat + "," + o.customer_lng}" target="_blank" class="underline text-sky-400">Map</a>` : "";
    const where = o.order_type === "ON_SITE" ? "🏠 " + lbl("onsite_label", "On-Site") + ": " + (o.table_or_spot || "-") : o.order_type === "DELIVERY" ? "🛵 " + (o.delivery_address || "Delivery") + mapUrl : "🛍️ Pickup";
    let btns = "";
    if (s !== "DELIVERED" && s !== "COMPLETED") {
      if (user.role !== "RIDER") {
        if (["NEW_PAID", "PAID", "PENDING", "UNPAID"].includes(s)) btns += `<button onclick="setStatus('${o.order_id}','PREPARING')" class="flex-1 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs">🔥 ${lbl("prep_action_label", "Start")}</button>`;
        if (s === "PREPARING") btns += `<button onclick="setStatus('${o.order_id}','READY')" class="flex-1 py-2 rounded-xl bg-emerald-500 text-slate-950 font-bold text-xs">✅ Ready</button>`;
        if (s === "READY" && o.order_type === "DELIVERY") btns += `<button onclick="setStatus('${o.order_id}','OUT_FOR_DELIVERY')" class="flex-1 py-2 rounded-xl bg-sky-500 text-slate-950 font-bold text-xs">🛵 Dispatch</button>`;
        if (o.order_type === "ON_SITE" && ["READY", "PREPARING"].includes(s)) btns += `<button onclick="setStatus('${o.order_id}','DELIVERED')" class="flex-1 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs">✨ Complete</button>`;
      }
      if (o.order_type !== "ON_SITE" && ["READY", "OUT_FOR_DELIVERY"].includes(s)) btns += `<button onclick="openPin('${o.order_id}','${o.order_number}','${o.delivery_pin || ""}')" class="flex-1 py-2 rounded-xl bg-indigo-500 text-white font-bold text-xs">🔐 Verify PIN</button>`;
    }
    return `<div class="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-2"><div class="flex justify-between"><span class="font-bold text-white">#${o.order_number} <span class="text-xs text-slate-400">(${s})</span></span><span class="font-bold text-emerald-400 text-sm">KES ${o.total_kes}</span></div><div class="text-xs text-slate-400 flex justify-between"><span>${where}</span><a href="tel:+${o.customer_phone}" class="underline">+${o.customer_phone}</a></div><div class="bg-slate-950 p-2 rounded-xl text-xs space-y-1">${items.map(i => `<div>• <b>${i.qty}x</b> ${i.item_name}</div>`).join("")}</div>${btns ? `<div class="flex gap-2 pt-1">${btns}</div>` : ""}</div>`;
  }).join("") : `<div class="text-center py-10 text-slate-500 text-sm">No records found</div>`;
}

async function setStatus(id, st) { await db.from("orders").update({ order_status: st }).eq("order_id", id); toast("Updated to " + st); loadOrders(); }
function openPin(id, num, pin) { pinTarget = { id, pin: pin.trim().toUpperCase() }; document.getElementById("pinModalSub").textContent = "Enter PIN for Order #" + num; document.getElementById("pinInput").value = ""; document.getElementById("pinModal").classList.remove("hidden"); }
function closePin() { document.getElementById("pinModal").classList.add("hidden"); }
async function submitPin() { const val = document.getElementById("pinInput").value.trim().toUpperCase(); if (pinTarget.pin && val !== pinTarget.pin) return toast("Incorrect PIN", true); await setStatus(pinTarget.id, "DELIVERED"); closePin(); }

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
