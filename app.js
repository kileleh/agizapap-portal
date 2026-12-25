window._URL = typeof SUPA_URL !== "undefined" ? SUPA_URL : ("https:/" + "/gtlwoytrhmfiqanuhdil.supabase.co");
window._KEY = typeof SUPA_KEY !== "undefined" ? SUPA_KEY : "sb_publishable_o92i3MCyxJr5kF6siH8J9g_ALXUz9DW";
if (typeof db === "undefined" && typeof createNativeClient === "function") window.db = createNativeClient(window._URL, window._KEY);
window._store = typeof store !== "undefined" ? store : {
  getItem: function(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  setItem: function(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
  removeItem: function(k) { try { localStorage.removeItem(k); } catch (e) {} }
};
if (typeof user === "undefined") window.user = null;
if (typeof biz === "undefined") window.biz = null;
if (typeof bizBranches === "undefined") window.bizBranches = [];
if (typeof orders === "undefined") window.orders = [];
if (typeof cachedSpots === "undefined") window.cachedSpots = [];
if (typeof filter === "undefined") window.filter = "ACTIVE";
if (typeof pinTarget === "undefined") window.pinTarget = null;

function lbl(k, def) { return (biz && biz.ui_labels && biz.ui_labels[k]) || def; }

function toast(msg, err) {
  var el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.style.background = err ? "#dc2626" : "var(--bluh)";
  el.classList.remove("hidden");
  clearTimeout(window._tTmr);
  window._tTmr = setTimeout(function() { el.classList.add("hidden"); }, 4000);
}

function normalizeKePhone(raw) {
  var d = String(raw || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("254")) return d;
  if (d.length === 10 && d.startsWith("0")) return "254" + d.slice(1);
  if (d.length === 9 && (d.startsWith("7") || d.startsWith("1"))) return "254" + d;
  return "";
}

function getDeviceToken() {
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var v = localStorage.getItem(localStorage.key(i)) || "";
      if (v.startsWith("DEV-")) return v;
    }
  } catch (e) {}
  var tok = _store.getItem("agizapap_dev");
  if (!tok) {
    tok = "DEV-" + Math.random().toString(36).slice(2, 10).toUpperCase();
    _store.setItem("agizapap_dev", tok);
  }
  return tok;
}

async function fireUserAlert(event, orderId, extra) {
  try {
    var b = Object.assign({ event: event, order_id: orderId }, extra || {});
    await fetch(_URL + "/functions/v1/user-alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: _KEY, Authorization: "Bearer " + _KEY },
      body: JSON.stringify(b)
    });
  } catch (e) {}
}

function elCard(title) {
  var c = document.createElement("div");
  c.className = "order-card";
  var h = document.createElement("h3");
  h.style.cssText = "font-size:16px;font-weight:700;margin-bottom:12px;";
  h.textContent = title;
  c.appendChild(h);
  return c;
}

function elRow(leftHtml, rightHtml) {
  var r = document.createElement("div");
  r.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--bdr);font-size:13px;";
  var l = document.createElement("div");
  l.style.cssText = "min-width:0;flex:1;";
  l.innerHTML = leftHtml;
  var rt = document.createElement("div");
  rt.style.flexShrink = "0";
  rt.innerHTML = rightHtml;
  r.appendChild(l);
  r.appendChild(rt);
  return r;
}

function renderHeaderLocationPicker() {
  var titleEl = document.getElementById("bizTitle");
  if (!titleEl || !biz) return;
  titleEl.innerHTML = "";
  var active = (bizBranches || []).filter(function(b) { return b.is_active !== false; });
  var curBr = user.branch_id ? active.find(function(b) { return b.branch_id === user.branch_id; }) : null;
  var label = curBr ? curBr.branch_name : (biz.business_name + (active.length ? " (Main)" : ""));
  var btn = document.createElement("button");
  btn.type = "button";
  btn.style.cssText = "display:inline-flex;align-items:center;gap:8px;padding:9px 14px;border-radius:12px;background:#10b981;border:none;color:#fff;font-size:14px;font-weight:800;cursor:pointer;max-width:100%;";
  btn.textContent = label + (user.role === "OWNER" && active.length ? " \u25BE" : "");
  if (user.role === "OWNER" && active.length) btn.onclick = openLocationSheet;
  titleEl.appendChild(btn);
}

function openLocationSheet() {
  var active = (bizBranches || []).filter(function(b) { return b.is_active !== false; });
  var ov = document.createElement("div");
  ov.id = "locSheetOv";
  ov.className = "modal-overlay";
  ov.onclick = function(e) { if (e.target === ov) ov.remove(); };
  var box = document.createElement("div");
  box.className = "card";
  box.style.maxWidth = "360px";
  var rows = [{ id: "", name: biz.business_name + " (Main)" }].concat(active.map(function(b) { return { id: b.branch_id, name: b.branch_name }; }));
  rows.forEach(function(r) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = r.name;
    b.style.cssText = "width:100%;text-align:left;padding:12px 14px;margin-bottom:8px;border-radius:12px;border:1px solid var(--ibdr);background:var(--inp);color:var(--txt);font-size:14px;font-weight:700;cursor:pointer;";
    b.onclick = async function() {
      ov.remove();
      user.branch_id = r.id || null;
      _store.setItem("agizapap_user", JSON.stringify(user));
      await loadAllData(false);
    };
    box.appendChild(b);
  });
  ov.appendChild(box);
  document.body.appendChild(ov);
}

async function handleLogin(pickedBranchId) {
  var btn = document.getElementById("loginBtn");
  try {
    var phone = normalizeKePhone(document.getElementById("loginPhone").value);
    var pin = String(document.getElementById("loginPin").value || "").trim();
    if (!phone) return toast("Enter a valid Kenyan phone number", true);
    if (pin.length < 4) return toast("Enter your 4-6 digit PIN", true);
    if (btn) { btn.disabled = true; btn.textContent = "Signing in..."; }
    var payload = { p_phone: phone, p_pin: pin, p_device_id: getDeviceToken() };
    if (pickedBranchId) payload.p_branch_id = pickedBranchId;
    var r = await fetch(_URL + "/rest/v1/rpc/verify_staff_login", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: _KEY, Authorization: "Bearer " + _KEY },
      body: JSON.stringify(payload)
    });
    var data = await r.json();
    if (btn) { btn.disabled = false; btn.textContent = "Sign In"; }
    var rawRow = Array.isArray(data) ? data.at(0) : data;
    if (rawRow && rawRow.need_branch && Array.isArray(rawRow.branches)) {
      var ov = document.createElement("div");
      ov.id = "brPickOv";
      ov.className = "modal-overlay";
      var box = document.createElement("div");
      box.className = "card";
      box.style.maxWidth = "360px";
      var h = document.createElement("h3");
      h.style.cssText = "font-size:16px;font-weight:800;margin-bottom:10px;";
      h.textContent = "Select Branch";
      box.appendChild(h);
      rawRow.branches.forEach(function(b) {
        var opt = document.createElement("button");
        opt.type = "button";
        opt.textContent = b.branch_name || "Main";
        opt.style.cssText = "width:100%;text-align:left;padding:12px 14px;margin-bottom:8px;border-radius:12px;border:1px solid var(--ibdr);background:var(--inp);color:var(--txt);font-size:14px;font-weight:700;cursor:pointer;";
        opt.onclick = function() { ov.remove(); handleLogin(b.branch_id || "MAIN"); };
        box.appendChild(opt);
      });
      ov.appendChild(box);
      document.body.appendChild(ov);
      return;
    }
    var row = (rawRow && (rawRow.user || rawRow.staff || rawRow.data)) || rawRow;
    if (!r.ok || !rawRow || rawRow.ok === false || (!row.staff_id && !row.business_id && row.role !== "SUPER_ADMIN")) {
      return toast((rawRow && (rawRow.message || rawRow.error)) || "Invalid phone or PIN", true);
    }
    user = row;
    _store.setItem("agizapap_user", JSON.stringify(user));
    await startApp();
  } catch (err) {
    if (btn) { btn.disabled = false; btn.textContent = "Sign In"; }
    toast("Login Error: " + (err && err.message ? err.message : String(err)), true);
  }
}

async function startApp() {
  document.getElementById("loginScreen").classList.add("hidden");
  document.getElementById("appScreen").classList.remove("hidden");
  document.getElementById("staffSubtitle").textContent = user.full_name || user.staff_name || user.role;
  document.getElementById("roleBadge").textContent = user.role_label || user.role;
  if (user.role === "SUPER_ADMIN") {
    document.getElementById("bizTitle").textContent = "AgizaPap Platform";
    document.getElementById("navTabs").innerHTML = "";
    ["Orders", "Deliveries", "Catalog", "Spots", "Settings"].forEach(function(t) {
      var el = document.getElementById("tab" + t);
      if (el) el.classList.add("hidden");
    });
    document.getElementById("tabSuperAdmin").classList.remove("hidden");
    if (typeof renderSuperAdmin === "function") await renderSuperAdmin(false);
    return;
  }
  if (typeof loadAllData === "function") await loadAllData(false);
}
