const SUPA_URL = "https://" + "gtlwoytrhmfiqanuhdil" + ".supabase.co", SUPA_KEY = "sb_publishable_o92i3MCyxJr5kF6siH8J9g_ALXUz9DW";
const USER_ALERT_HOOK = "https://" + "gtlwoytrhmfiqanuhdil" + ".supabase.co/functions/v1/user-alerts";
const store = window["local" + "Storage"];
let db = null, user = null, biz = {}, orders = new Array(), filter = "ACTIVE", pinTarget = null, syncTimer = null;
const lbl = (k, d) => (biz && biz.ui_labels && biz.ui_labels[k]) || d;

function getDeviceInfo() {
  let id = store.getItem("agizapap_device_id");
  if (!id) { id = "DEV-" + Math.random().toString(36).slice(2, 10).toUpperCase() + "-" + Date.now().toString(36).toUpperCase(); store.setItem("agizapap_device_id", id); }
  const ua = navigator.userAgent || "";
  const os = /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : "Device";
  const br = /Edg/i.test(ua) ? "Edge" : /Chrome/i.test(ua) ? "Chrome" : /Safari/i.test(ua) ? "Safari" : "Browser";
  return { id, label: os + " • " + br };
}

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
  const el = document.getElementById("toast"); el.textContent = msg; el.style.background = err ? "#e11d48" : "#1d4ed8";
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
  const brSel = document.getElementById("loginBranchSel"), branchId = brSel && !brSel.classList.contains("hidden") && brSel.value ? brSel.value : null;
  const norm = normalizeKePhone(rawPhone), dev = getDeviceInfo();
  if (!norm || !pin) return toast("Enter a valid Kenyan phone (07.../254...) and PIN", true);
  const { data, error } = await db.rpc("verify_staff_login", { p_phone: norm, p_pin: pin, p_device_id: dev.id, p_device_label: dev.label, p_branch_id: branchId });
  if (data?.need_branch && Array.isArray(data.branches)) {
    let sel = document.getElementById("loginBranchSel");
    if (!sel) { sel = document.createElement("select"); sel.id = "loginBranchSel"; const btn = document.getElementById("loginBtn"); btn.parentNode.insertBefore(sel, btn); }
    sel.innerHTML = '<option value="MAIN">🏪 ' + (data.main_name || "Main") + ' (Main)</option>' + data.branches.map(b => '<option value="' + b.branch_id + '">🏢 ' + b.branch_name + '</option>').join("");
    sel.classList.remove("hidden"); return toast("📍 Select your location below and tap Sign In");
  }
  if (error || !data?.ok) return toast(error?.message || data?.error || "Invalid login", true);
  user = data.user; store.setItem("agizapap_user", JSON.stringify(user)); startApp();
}

async function verifyActiveSession() {
  if (!user) return;
  const dev = getDeviceInfo();
  const { data, error } = await db.rpc("verify_staff_session", { p_phone: user.phone, p_device_id: dev.id });
  if (error || !data) return;
  if (data.is_active !== true) return forceLogout(data.reason || "⛔ Your session ended.");
  if (user.role !== "SUPER_ADMIN" && biz && biz.subscription_status === "SUSPENDED") return forceLogout("⛔ Business suspended. Contact AgizaPap Support.");
}

async function renderHeaderLocationPicker() {
  const titleEl = document.getElementById("bizTitle");
  if (!titleEl || !biz?.business_id) return;
  if (biz.branch_mode === "SEPARATE_WA") {
    const rootId = biz.parent_business_id || biz.business_id;
    const { data: sibs } = await db.from("businesses").select("business_id,business_name").or("business_id.eq." + rootId + ",parent_business_id.eq." + rootId).order("created_at");
    const list = sibs || [];
    if (user.role === "OWNER" && list.length > 1) {
      titleEl.innerHTML = '<select onchange="switchHeaderLocation(this.value)" style="height:34px;font-size:15px;font-weight:800;padding:0 8px;margin:0;width:auto;max-width:210px;background:#131a2a;border:1px solid #28354d;border-radius:10px;color:#10b981;">' + list.map(s => '<option value="BIZ:' + s.business_id + '"' + (s.business_id === biz.business_id ? " selected" : "") + '>' + s.business_name + '</option>').join("") + '</select>';
      return;
    }
  }
  const { data: brs } = await db.from("business_branches").select("branch_id,branch_name").eq("business_id", biz.business_id).order("created_at");
  const list = brs || [];
  if (user.role === "OWNER" && list.length > 0) {
    const opts = ['<option value="MAIN"' + (!user.branch_id ? " selected" : "") + '>' + biz.business_name + ' (Main)</option>'].concat(list.map(b => '<option value="' + b.branch_id + '"' + (user.branch_id === b.branch_id ? " selected" : "") + '>' + b.branch_name + '</option>')).join("");
    titleEl.innerHTML = '<select onchange="switchHeaderLocation(this.value)" style="height:34px;font-size:15px;font-weight:800;padding:0 8px;margin:0;width:auto;max-width:210px;background:#131a2a;border:1px solid #28354d;border-radius:10px;color:#10b981;">' + opts + '</select>';
  } else if (user.branch_id) {
    const cur = list.find(b => b.branch_id === user.branch_id);
    titleEl.textContent = cur ? cur.branch_name : biz.business_name;
  } else {
    titleEl.textContent = biz.business_name;
  }
}

async function switchHeaderLocation(val) {
  if (val.startsWith("BIZ:")) {
    user.business_id = val.slice(4); user.branch_id = null;
  } else {
    user.branch_id = val === "MAIN" ? null : val;
  }
  store.setItem("agizapap_user", JSON.stringify(user));
  await loadAllData();
  await renderHeaderLocationPicker();
}

async function startApp() {
  document.getElementById("loginScreen").classList.add("hidden"); document.getElementById("appScreen").classList.remove("hidden");
  document.getElementById("roleBadge").textContent = user.custom_role_name || user.role;
  document.getElementById("staffSubtitle").textContent = (user.full_name || user.staff_name || "").replace(/\s*\((owner|staff|rider)\)\s*$/i, "").trim();
  await verifyActiveSession();
  if (user.role === "SUPER_ADMIN") { document.getElementById("bizTitle").textContent = "AgizaPap Platform HQ"; document.getElementById("navTabs").classList.add("hidden"); showTab("SuperAdmin"); if (typeof renderSuperAdmin === "function") await renderSuperAdmin(); return; }
  document.getElementById("navTabs").classList.remove("hidden"); buildTabs(); await loadAllData(); await renderHeaderLocationPicker();
  db.channel("live-sync-" + user.business_id).on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: "business_id=eq." + user.business_id }, loadOrders).on("postgres_changes", { event: "UPDATE", schema: "public", table: "businesses", filter: "business_id=eq." + user.business_id }, loadAllData).on("postgres_changes", { event: "*", schema: "public", table: "staff_users", filter: "phone=eq." + user.phone }, verifyActiveSession).subscribe();
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(() => { if (!document.hidden && user) { verifyActiveSession(); if (user.role !== "SUPER_ADMIN") loadOrders(); } }, 15000);
}
