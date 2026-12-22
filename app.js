const SUPA_URL = "https://" + "gtlwoytrhmfiqanuhdil" + ".supabase.co", SUPA_KEY = "sb_publishable_o92i3MCyxJr5kF6siH8J9g_ALXUz9DW";
const USER_ALERT_HOOK = "https://" + "gtlwoytrhmfiqanuhdil" + ".supabase.co/functions/v1/user-alerts";
const store = window["local" + "Storage"];
let db = null, user = null, biz = {}, orders = new Array(), filter = "ACTIVE", pinTarget = null, syncTimer = null;
const lbl = (k, d) => (biz && biz.ui_labels && biz.ui_labels[k]) || d;

function normalizeKePhone(raw) {
  const s = String(raw || "").replace(/[\s\-()]/g, "");
  if (!/^\+?\d+$/.test(s)) return null;
  const d = s.startsWith("+") ? s.slice(1) : s;
  if (/^0[17]\d{8}$/.test(d)) return "254" + d.slice(1);
  if (/^254[17]\d{8}$/.test(d)) return d;
  if (/^[17]\d{8}$/.test(d)) return "254" + d;
  return null;
}

function toast(msg, err) {
  const el = document.getElementById("toast"); el.textContent = msg; el.style.background = err ? "#e11d48" : "#059669";
  el.classList.remove("hidden"); setTimeout(() => el.classList.add("hidden"), 3200);
}

function forceLogout(reason) { store.removeItem("agizapap_user"); alert(reason || "⛔ Session ended."); location.reload(); }

async function notifyUserEvent(event, phone, name, role, bizName, pin) {
  const norm = normalizeKePhone(phone) || phone;
  const senderId = (biz && biz.whatsapp_phone_id && !String(biz.whatsapp_phone_id).startsWith("PENDING_")) ? biz.whatsapp_phone_id : "";
  try { await fetch(USER_ALERT_HOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, phone: norm, name, role, business_name: bizName, pin: pin || "", sender_phone_id: senderId, portal_url: location.origin + location.pathname }) }); } catch (e) {}
}

async function fireUserAlert(event, orderId) {
  try { await fetch(USER_ALERT_HOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, order_id: orderId }) }); } catch (e) {}
}

async function handleLogin() {
  const rawPhone = document.getElementById("loginPhone").value.trim(), pin = document.getElementById("loginPin").value.trim();
  const norm = normalizeKePhone(rawPhone);
  if (!norm || !pin) return toast("Enter a valid Kenyan phone (07.../254...) and PIN", true);
  const local0 = "0" + norm.slice(3);
  const { data, error } = await db.from("staff_users").select("*").in("phone", [norm, local0, "+" + norm]).eq("is_active", true);
  if (error) return toast(error.message, true);
  const match = (data || new Array()).find(u => u.staff_pin === pin || u.pin_code === pin);
  if (!match) return toast("Invalid phone, PIN, or inactive account", true);
  user = match; store.setItem("agizapap_user", JSON.stringify(match)); startApp();
}

async function verifyActiveSession() {
  if (!user) return;
  const { data, error } = await db.from("staff_users").select("is_active, role").eq("phone", user.phone).maybeSingle();
  if (error) return;
  if (!data || data.is_active !== true) return forceLogout("⛔ Your account was deactivated or removed.");
  if (user.role !== "SUPER_ADMIN" && biz && biz.subscription_status === "SUSPENDED") return forceLogout("⛔ Business suspended. Contact AgizaPap Support.");
}

async function startApp() {
  document.getElementById("loginScreen").classList.add("hidden"); document.getElementById("appScreen").classList.remove("hidden");
  document.getElementById("roleBadge").textContent = user.role;
  document.getElementById("staffSubtitle").textContent = (user.full_name || user.staff_name || "").replace(/\s*\((owner|staff|rider)\)\s*$/i, "").trim();
  await verifyActiveSession();
  if (user.role === "SUPER_ADMIN") { document.getElementById("bizTitle").textContent = "AgizaPap Platform HQ"; document.getElementById("navTabs").classList.add("hidden"); showTab("SuperAdmin"); if (typeof renderSuperAdmin === "function") await renderSuperAdmin(); return; }
  document.getElementById("navTabs").classList.remove("hidden"); buildTabs(); await loadAllData();
  db.channel("live-sync-" + user.business_id).on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: "business_id=eq." + user.business_id }, loadOrders).on("postgres_changes", { event: "UPDATE", schema: "public", table: "businesses", filter: "business_id=eq." + user.business_id }, loadAllData).on("postgres_changes", { event: "*", schema: "public", table: "staff_users", filter: "phone=eq." + user.phone }, verifyActiveSession).subscribe();
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(() => { if (!document.hidden && user) { verifyActiveSession(); if (user.role !== "SUPER_ADMIN") loadOrders(); } }, 15000);
}
