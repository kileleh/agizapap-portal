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
  clearTimeout(window._tTmr); window._tTmr = setTimeout(() => el.classList.add("hidden"), 4000);
}

function normalizeKePhone(raw) {
  const d = String(raw || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("254")) return d;
  if (d.length === 10 && d.startsWith("0")) return "254" + d.slice(1);
  if (d.length === 9 && (d.startsWith("7") || d.startsWith("1"))) return "254" + d;
  return "";
}

function getDeviceToken() {
  for (let i = 0; i < localStorage.length; i++) { const v = localStorage.getItem(localStorage.key(i)) || ""; if (v.startsWith("DEV-")) return v; }
  let tok = store.getItem("agizapap_dev");
  if (!tok) { tok = "DEV-" + Math.random().toString(36).slice(2, 10).toUpperCase(); store.setItem("agizapap_dev", tok); }
  return tok;
}

async function fireUserAlert(event, orderId, extra) {
  try { await fetch(SUPA_URL + "/functions/v1/user-alerts", { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPA_KEY, Authorization: "Bearer " + SUPA_KEY }, body: JSON.stringify({ event, order_id: orderId, ...(extra || {}) }) }); } catch (e) {}
}

function elCard(title) { const c = document.createElement("div"); c.className = "order-card"; c.innerHTML = '<h3 style="font-size:16px;font-weight:700;margin-bottom:12px;">' + title + '</h3>'; return c; }
function elRow(leftHtml, rightHtml) { const r = document.createElement("div"); r.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--bdr);font-size:13px;"; r.innerHTML = '<div style="min-width:0;flex:1;">' + leftHtml + '</div><div style="flex-shrink:0;">' + rightHtml + '</div>'; return r; }
