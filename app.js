let user = null, biz = {}, bizBranches = new Array(), orders = new Array(), filter = "ACTIVE", pinTarget = null, syncTimer = null, loginBusy = false;
const lbl = (k, d) => (biz && biz.ui_labels && biz.ui_labels[k]) || d;
function getDb() { return db; }

function getDeviceInfo() {
  let id = store.getItem("agizapap_device_id");
  if (!id) { id = "DEV-" + Math.random().toString(36).slice(2, 10).toUpperCase() + "-" + Date.now().toString(36).toUpperCase(); store.setItem("agizapap_device_id", id); }
  const ua = navigator.userAgent || "";
  return { id, label: (/Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : /Windows/i.test(ua) ? "Windows" : "Device") + " • " + (/Edg/i.test(ua) ? "Edge" : /Chrome/i.test(ua) ? "Chrome" : /Safari/i.test(ua) ? "Safari" : "Browser") };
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
  el.classList.remove("hidden"); setTimeout(() => el.classList.add("hidden"), 3000);
}

function forceLogout(reason) { store.removeItem("agizapap_user"); alert(reason || "⛔ Session ended."); location.reload(); }
async function notifyUserEvent(event, phone, name, role, bizName, pin) { const norm = normalizeKePhone(phone) || phone, senderId = (biz && biz.whatsapp_phone_id && !String(biz.whatsapp_phone_id).startsWith("PENDING_")) ? biz.whatsapp_phone_id : ""; try { await fetch(USER_ALERT_HOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, phone: norm, name, role, business_name: bizName, pin: pin || "", sender_phone_id: senderId, portal_url: location.origin + location.pathname }) }); } catch (e) {} }
async function fireUserAlert(event, orderId) { try { await fetch(USER_ALERT_HOOK, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, order_id: orderId }) }); } catch (e) {} }

async function handleLogin() {
  if (loginBusy) return;
  const rawPhone = document.getElementById("loginPhone").value.trim(), pin = document.getElementById("loginPin").value.trim();
  const brSel = document.getElementById("loginBranchSel"), branchId = brSel && !brSel.classList.contains("hidden") && brSel.value ? brSel.value : null;
  const norm = normalizeKePhone(rawPhone), dev = getDeviceInfo();
  if (!norm || !pin) return toast("Enter a valid Kenyan phone (07.../254...) and PIN", true);
  loginBusy = true; const btn = document.getElementById("loginBtn"); if (btn) { btn.disabled = true; btn.textContent = "Signing in..."; }
  try {
    const { data, error } = await db.rpc("verify_staff_login", { p_phone: norm, p_pin: pin, p_device_id: dev.id, p_device_label: dev.label, p_branch_id: branchId });
    if (data?.need_branch && Array.isArray(data.branches)) {
      let sel = document.getElementById("loginBranchSel");
      if (!sel) { sel = document.createElement("select"); sel.id = "loginBranchSel"; btn.parentNode.insertBefore(sel, btn); }
      sel.innerHTML = '<option value="MAIN">🏪 ' + (data.main_name || "Main") + ' (Main)</option>' + data.branches.map(b => '<option value="' + b.branch_id + '">🏢 ' + b.branch_name + '</option>').join("");
      sel.classList.remove("hidden"); return toast("📍 Select your location below and tap Sign In");
    }
    if (error || !data?.ok) return toast(error?.message || data?.error || "Invalid login", true);
    user = data.user; store.setItem("agizapap_user", JSON.stringify(user)); await startApp(true);
  } catch (e) { toast("⚠️ " + (e.message || "Sign in error"), true); } finally { loginBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Sign In"; } }
}

async function verifyActiveSession() {
  if (!user) return;
  const { data, error } = await db.rpc("verify_staff_session", { p_phone: user.phone, p_device_id: getDeviceInfo().id });
  if (!error && data && data.is_active !== true) return forceLogout(data.reason || "⛔ Your session ended.");
  if (user.role !== "SUPER_ADMIN" && biz && biz.subscription_status === "SUSPENDED") return forceLogout("⛔ Business suspended. Contact AgizaPap Support.");
}

function renderHeaderLocationPicker() {
  const titleEl = document.getElementById("bizTitle");
  if (!titleEl || !biz?.business_id) return;
  const cur = user.branch_id ? bizBranches.find(b => b.branch_id === user.branch_id) : null;
  const curLabel = cur ? cur.branch_name : (biz.business_name + (bizBranches.length > 0 ? " (Main)" : ""));
  if (user.role === "OWNER" && bizBranches.length > 0) {
    titleEl.innerHTML = '<button type="button" onclick="openBranchSheet()" style="display:inline-flex;align-items:center;justify-content:space-between;gap:8px;max-width:100%;height:38px;padding:0 12px;background:#131a2a;border:1px solid #28354d;border-radius:11px;color:#10b981;font-size:14px;font-weight:800;cursor:pointer;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + curLabel + '</span><span style="color:#94a3b8;font-size:11px;flex-shrink:0;">▼</span></button>';
  } else {
    titleEl.textContent = curLabel;
  }
}

function openBranchSheet() {
  const modal = document.getElementById("saEditModal");
  if (!modal) return;
  const items = [{ id: "MAIN", name: biz.business_name + " (Main)", sub: "Main Branch • Active", active: !user.branch_id }].concat(
    bizBranches.map(b => ({ id: b.branch_id, name: b.branch_name, sub: "Branch • " + (b.is_active === false ? "Inactive" : "Active"), active: user.branch_id === b.branch_id }))
  );
  const cards = items.map(it => {
    const bdr = it.active ? "2px solid #10b981" : "1px solid #1f293d";
    const bg = it.active ? "rgba(16,185,129,0.08)" : "#0e1422";
    const ico = it.active ? "background:rgba(16,185,129,0.16);color:#10b981;" : "background:#182136;color:#94a3b8;";
    const radio = it.active
      ? '<div style="width:22px;height:22px;border-radius:50%;border:2px solid #10b981;display:flex;align-items:center;justify-content:center;flex-shrink:0;"><div style="width:11px;height:11px;border-radius:50%;background:#10b981;"></div></div>'
      : '<div style="width:22px;height:22px;border-radius:50%;border:2px solid #334155;flex-shrink:0;"></div>';
    return '<div onclick="switchHeaderLocation(\'' + it.id + '\')" style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px;border-radius:14px;background:' + bg + ';border:' + bdr + ';margin-bottom:10px;cursor:pointer;"><div style="display:flex;align-items:center;gap:12px;min-width:0;"><div style="width:38px;height:38px;border-radius:10px;' + ico + 'display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0;">🏢</div><div style="min-width:0;"><div style="font-size:14px;font-weight:700;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + it.name + '</div><div style="font-size:12px;color:' + (it.active ? "#10b981" : "#94a3b8") + ';margin-top:2px;">' + it.sub + '</div></div></div>' + radio + '</div>';
  }).join("");
  modal.style.alignItems = "flex-end"; modal.style.padding = "0";
  modal.innerHTML = '<div style="width:100%;max-width:520px;background:#131a2a;border-top:1px solid #28354d;border-radius:22px 22px 0 0;padding:12px 18px 24px;"><div style="width:40px;height:4px;background:#334155;border-radius:99px;margin:0 auto 14px;"></div><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;"><div style="display:flex;align-items:center;gap:10px;"><span style="font-size:18px;">🏢</span><b style="font-size:17px;color:#f8fafc;">Switch Branch</b><span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:#182136;border:1px solid #28354d;color:#94a3b8;">' + items.length + ' Branches</span></div><button type="button" onclick="closeSaEditModal()" style="width:32px;height:32px;border-radius:50%;background:#182136;border:1px solid #28354d;color:#94a3b8;font-size:13px;cursor:pointer;">✕</button></div>' + cards + '</div>';
  modal.classList.remove("hidden");
}

async function switchHeaderLocation(val) {
  closeSaEditModal();
  user.branch_id = val === "MAIN" ? null : val;
  store.setItem("agizapap_user", JSON.stringify(user));
  await loadAllData(true);
}

async function startApp(justLoggedIn) {
  document.getElementById("loginScreen").classList.add("hidden"); document.getElementById("appScreen").classList.remove("hidden");
  document.getElementById("roleBadge").textContent = user.custom_role_name || user.role;
  document.getElementById("staffSubtitle").textContent = (user.full_name || user.staff_name || "").replace(/\s*\((owner|staff|rider)\)\s*$/i, "").trim();
  if (!justLoggedIn) verifyActiveSession();
  if (user.role === "SUPER_ADMIN") { document.getElementById("bizTitle").textContent = "AgizaPap Platform HQ"; document.getElementById("navTabs").classList.add("hidden"); showTab("SuperAdmin"); if (typeof renderSuperAdmin === "function") await renderSuperAdmin(); return; }
  document.getElementById("navTabs").classList.remove("hidden"); await loadAllData();
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = setInterval(() => { if (!document.hidden && user) { verifyActiveSession(); if (user.role !== "SUPER_ADMIN") loadOrders(); } }, 12000);
}
