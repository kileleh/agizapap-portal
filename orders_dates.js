async function setOrderStatus(id, next) { await db.from("orders").update({ order_status: next }).eq("order_id", id); if (next === "READY") await fireUserAlert("ORDER_READY", id); toast("✅ Updated to " + next); loadOrders(); }
function openPinVerify(id, num) { pinTarget = id; document.getElementById("pinModalSub").textContent = "Enter customer's 4-character PIN for Order #" + num; document.getElementById("pinInput").value = ""; document.getElementById("pinModal").classList.remove("hidden"); }

function applyDatePreset(preset) {
  const nowEat = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Nairobi" })), fmt = (d) => d.toLocaleDateString("en-CA"), today = fmt(nowEat);
  const sEl = document.getElementById("orderStartDate"), eEl = document.getElementById("orderEndDate");
  if (!sEl || !eEl) return;
  let startStr = today, endStr = today;
  if (preset === "YESTERDAY") { const y = new Date(nowEat); y.setDate(y.getDate() - 1); startStr = fmt(y); endStr = fmt(y); }
  else if (preset === "WEEK") { const w = new Date(nowEat); w.setDate(w.getDate() - 6); startStr = fmt(w); endStr = today; }
  sEl.value = startStr; eEl.value = endStr; sEl.max = endStr; eEl.min = startStr; eEl.max = today;
  ["TODAY", "YESTERDAY", "WEEK"].forEach(k => { const btn = document.getElementById("pre" + k); if (btn) { btn.style.background = k === preset ? "var(--blu)" : "var(--pill)"; btn.style.color = k === preset ? "#fff" : "var(--sub)"; btn.style.borderColor = k === preset ? "var(--blu)" : "var(--ibdr)"; } });
  if (user && user.business_id) loadOrders();
}

function syncOrderDates(side) {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" }), sEl = document.getElementById("orderStartDate"), eEl = document.getElementById("orderEndDate");
  if (!sEl || !eEl) return;
  if (!sEl.value || sEl.value > today) sEl.value = today;
  if (!eEl.value || eEl.value > today) eEl.value = today;
  if (side === "START" && sEl.value > eEl.value) eEl.value = sEl.value;
  if (side === "END" && eEl.value < sEl.value) sEl.value = eEl.value;
  sEl.max = eEl.value < today ? eEl.value : today; eEl.min = sEl.value; eEl.max = today;
  ["TODAY", "YESTERDAY", "WEEK"].forEach(k => { const btn = document.getElementById("pre" + k); if (btn) { btn.style.background = "var(--pill)"; btn.style.color = "var(--sub)"; btn.style.borderColor = "var(--ibdr)"; } });
  if (user && user.business_id) loadOrders();
}

function bootPortal() {
  if (!db && typeof createNativeClient === "function") db = createNativeClient(_URL, _KEY);
  const saved = _store.getItem("agizapap_user");
  if (saved) { try { user = JSON.parse(saved); } catch (e) { _store.removeItem("agizapap_user"); } }
  ["ACTIVE", "UNPAID", "DELIVERED"].forEach(f => { const b = document.getElementById("flt" + f); if (b) b.onclick = () => { filter = f; ["ACTIVE", "UNPAID", "DELIVERED"].forEach(x => document.getElementById("flt" + x)?.classList.toggle("active", x === f)); renderOrders(); }; });
  const sEl = document.getElementById("orderStartDate"), eEl = document.getElementById("orderEndDate");
  if (sEl && eEl) { sEl.onchange = () => syncOrderDates("START"); eEl.onchange = () => syncOrderDates("END"); applyDatePreset("TODAY"); }
  document.getElementById("cancelPinBtn").onclick = () => document.getElementById("pinModal").classList.add("hidden");
  document.getElementById("submitPinBtn").onclick = async () => { const val = document.getElementById("pinInput").value.trim().toUpperCase(), o = orders.find(x => x.order_id === pinTarget); if (!o || val !== String(o.handover_pin || "").toUpperCase()) return toast("❌ Wrong Handover PIN", true); await db.from("orders").update({ order_status: "DELIVERED", completed_at: new Date().toISOString() }).eq("order_id", o.order_id); document.getElementById("pinModal").classList.add("hidden"); toast("✅ Order released!"); loadOrders(); };
  if (user && (user.staff_id || user.business_id || user.role === "SUPER_ADMIN")) startApp();
}
