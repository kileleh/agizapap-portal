const SUPA_URL = "https:/" + "/gtlwoytrhmfiqanuhdil.supabase.co";
const SUPA_KEY = "sb_publishable_o92i3MCyxJr5kF6siH8J9g_ALXUz9DW";
let db = typeof createNativeClient === "function" ? createNativeClient(SUPA_URL, SUPA_KEY) : null;
const store = { getItem: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, setItem: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, removeItem: (k) => { try { localStorage.removeItem(k); } catch (e) {} } };
let user = null, biz = null, bizBranches = new Array(), orders = new Array(), cachedSpots = new Array(), filter = "ACTIVE", pinTarget = null;
const lbl = (k, def) => (biz?.ui_labels?.[k] || def);

function toast(msg, err) {
  const el = document.getElementById("toast");
  if (!el) return alert(msg);
  el.textContent = msg; el.style.background = err ? "#dc2626" : "var(--bluh)"; el.classList.remove("hidden");
  clearTimeout(window._tTmr); window._tTmr = setTimeout(() => el.classList.add("hidden"), 3500);
}

function normalizeKePhone(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("254")) return d;
  if (d.length === 10 && d.startsWith("0")) return "254" + d.slice(1);
  if (d.length === 9 && (d.startsWith("7") || d.startsWith("1"))) return "254" + d;
  return "";
}

function getDeviceToken() {
  let tok = store.getItem("agizapap_dev");
  if (!tok) { tok = "dev_" + Math.random().toString(36).slice(2) + Date.now().toString(36); store.setItem("agizapap_dev", tok); }
  return tok;
}

async function fireUserAlert(event, orderId, extra) {
  try {
    await fetch(SUPA_URL + "/functions/v1/user-alerts", {
      method: "POST", headers: { "Content-Type": "application/json", apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY },
      body: JSON.stringify({ event, order_id: orderId, ...(extra || {}) })
    });
  } catch (e) {}
}

function elCard(title) {
  const c = document.createElement("div"); c.className = "order-card";
  c.innerHTML = '<h3 style="font-size:16px;font-weight:700;margin-bottom:12px;">' + title + '</h3>';
  return c;
}

function elRow(leftHtml, rightHtml) {
  const r = document.createElement("div");
  r.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--bdr);font-size:13px;";
  r.innerHTML = '<div style="min-width:0;flex:1;">' + leftHtml + '</div><div style="flex-shrink:0;">' + rightHtml + '</div>';
  return r;
}

function renderHeaderLocationPicker() {
  const titleEl = document.getElementById("bizTitle");
  if (!titleEl || !biz) return;
  const activeBranches = (bizBranches || new Array()).filter(b => b.is_active !== false);
  const curBr = user.branch_id ? activeBranches.find(b => b.branch_id === user.branch_id) : null;
  const label = curBr ? curBr.branch_name : (biz.business_name + (activeBranches.length ? " (Main)" : ""));
  if (user.role !== "OWNER" || !activeBranches.length) {
    titleEl.innerHTML = '<span style="display:inline-flex;align-items:center;padding:8px 14px;border-radius:12px;background:#10b981;color:#fff;font-size:14px;font-weight:800;">' + label + '</span>';
    return;
  }
  titleEl.innerHTML = '<button type="button" onclick="openLocationSheet()" style="display:inline-flex;align-items:center;gap:8px;padding:9px 14px;border-radius:12px;background:#10b981;border:none;color:#fff;font-size:14px;font-weight:800;cursor:pointer;max-width:100%;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + label + '</span><span style="font-size:11px;">▾</span></button>';
}

function openLocationSheet() {
  const activeBranches = (bizBranches || new Array()).filter(b => b.is_active !== false);
  const ov = document.createElement("div"); ov.id = "locSheetOv"; ov.className = "modal-overlay";
  ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
  const rows = [{ id: "", name: biz.business_name + " (Main)" }].concat(activeBranches.map(b => ({ id: b.branch_id, name: b.branch_name })));
  const btns = rows.map(r => {
    const sel = String(user.branch_id || "") === String(r.id || "");
    return '<button type="button" onclick="switchWorkspaceBranch(\'' + r.id + '\')" style="width:100%;text-align:left;padding:12px 14px;margin-bottom:8px;border-radius:12px;border:1px solid ' + (sel ? "#10b981" : "var(--ibdr)") + ';background:' + (sel ? "rgba(16,185,129,0.14)" : "var(--inp)") + ';color:var(--txt);font-size:14px;font-weight:700;display:flex;justify-content:space-between;align-items:center;cursor:pointer;"><span>🏢 ' + r.name + '</span>' + (sel ? '<span style="color:#10b981;">✓</span>' : '') + '</button>';
  }).join("");
  ov.innerHTML = '<div class="card" style="max-width:360px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><h3 style="font-size:16px;font-weight:800;">Switch Location</h3><button type="button" onclick="document.getElementById(\'locSheetOv\')?.remove()" class="btn-exit" style="height:30px;padding:0 10px;">✕</button></div>' + btns + '</div>';
  document.body.appendChild(ov);
}

async function switchWorkspaceBranch(branchId) {
  document.getElementById("locSheetOv")?.remove();
  user.branch_id = branchId || null;
  store.setItem("agizapap_user", JSON.stringify(user));
  await loadAllData(false);
}

async function handleLogin() {
  const btn = document.getElementById("loginBtn");
  try {
    if (!db && typeof createNativeClient === "function") db = createNativeClient(SUPA_URL, SUPA_KEY);
    const phone = normalizeKePhone(document.getElementById("loginPhone")?.value);
    const pin = String(document.getElementById("loginPin")?.value || "").trim();
    if (!phone) return toast("⚠️ Enter a valid Kenyan phone number", true);
    if (pin.length < 4) return toast("⚠️ Enter your 4–6 digit PIN", true);
    if (btn) { btn.disabled = true; btn.textContent = "Signing in..."; }

    let data = null, error = null;
    if (db && typeof db.rpc === "function") {
      const res = await db.rpc("verify_staff_login", { p_phone: phone, p_pin: pin, p_device_token: getDeviceToken() });
      data = res.data; error = res.error;
    } else {
      const r = await fetch(SUPA_URL + "/rest/v1/rpc/verify_staff_login", {
        method: "POST", headers: { "Content-Type": "application/json", apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY },
        body: JSON.stringify({ p_phone: phone, p_pin: pin, p_device_token: getDeviceToken() })
      });
      const json = await r.json();
      if (!r.ok) error = json; else data = json;
    }

    if (btn) { btn.disabled = false; btn.textContent = "Sign In"; }
    const row = Array.isArray(data) ? data[0] : data;
    if (error || !row || row.ok === false || (!row.staff_id && !row.business_id && row.role !== "SUPER_ADMIN")) {
      return toast(row?.error || error?.message || "Invalid phone or PIN", true);
    }
    user = row; store.setItem("agizapap_user", JSON.stringify(user));
    await startApp();
  } catch (err) {
    if (btn) { btn.disabled = false; btn.textContent = "Sign In"; }
    toast("Login Error: " + (err?.message || String(err)), true);
  }
}

async function startApp() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appScreen").classList.remove("hidden");
  document.getElementById("staffSubtitle").textContent = user.full_name || user.staff_name || user.role;
  document.getElementById("roleBadge").textContent = user.role_label || user.role;
  if (user.role === "SUPER_ADMIN") {
    document.getElementById("bizTitle").innerHTML = '<span style="display:inline-flex;align-items:center;padding:8px 14px;border-radius:12px;background:#10b981;color:#fff;font-size:14px;font-weight:800;">⚡ AgizaPap Platform</span>';
    document.getElementById("navTabs").innerHTML = "";
    ["Orders", "Deliveries", "Catalog", "Spots", "Settings"].forEach(t => document.getElementById("tab" + t)?.classList.add("hidden"));
    document.getElementById("tabSuperAdmin").classList.remove("hidden");
    if (typeof renderSuperAdminTab === "function") renderSuperAdminTab();
    return;
  }
  if (typeof loadAllData === "function") await loadAllData(false);
  else toast("⚠️ Missing orders_boot.js — check exact filename on GitHub", true);
}
