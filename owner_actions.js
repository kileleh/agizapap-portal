async function initiateBillingTopup(fixedUnits, fixedAmt) {
  if (togglingBusy) return;
  const plan = biz.billing_plan || "MONTHLY_RETAINER";
  const units = fixedUnits || Number(document.getElementById("topupUnits").value || 100);
  const amount = fixedAmt || (plan === "PER_ORDER" ? units * Number(biz.per_order_fee_kes || 20) : units);
  const rawPhone = prompt("Enter M-Pesa phone number to pay KES " + amount.toLocaleString() + ":", user.phone || "");
  const payer = normalizeKePhone(rawPhone);
  if (!payer) return toast("⚠️ Enter a valid Kenyan M-Pesa number", true);

  togglingBusy = true;
  try {
    const hook = "https://" + "gtlwoytrhmfiqanuhdil" + ".supabase.co/functions/v1/mpesa-callback";
    const res = await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "BILLING_STK", business_id: biz.business_id, business_name: biz.business_name, payer_phone: payer, billing_plan: plan, units, amount_kes: amount })
    });
    if (!res.ok) return toast("Could not reach billing service", true);
    toast("📲 M-Pesa prompt sent to +" + payer + "! Enter PIN to auto-credit.");
  } catch (e) { toast("Network error initiating STK Push", true); } finally { togglingBusy = false; }
}

async function addSpot() {
  if (togglingBusy) return;
  const code = document.getElementById("spotCode").value.trim(), label = document.getElementById("spotLabel").value.trim(), zone = document.getElementById("spotZone").value.trim() || "Main Area";
  if (!code || !label) return toast("Enter code and label", true);
  if (cachedSpots.some(s => (s.spot_code || "").trim().toLowerCase() === code.toLowerCase() || (s.spot_label || "").trim().toLowerCase() === label.toLowerCase())) return toast("⚠️ Code or label exists!", true);
  togglingBusy = true;
  try { const { error } = await db.from("business_spots").insert({ business_id: biz.business_id, branch_id: user.branch_id || null, spot_code: code, spot_label: label, area_zone: zone, is_active: true }); if (error) return toast(error.message, true); toast("Added!"); await renderSpotsTab(); } finally { togglingBusy = false; }
}

async function deleteSpot(id, label) { if (togglingBusy || !window.confirm("⚠️ Remove '" + label + "'?")) return; togglingBusy = true; try { await db.from("business_spots").delete().eq("spot_id", id); toast("Removed"); await renderSpotsTab(); } finally { togglingBusy = false; } }
async function addZone() { if (togglingBusy) return; const name = document.getElementById("zoneName").value.trim(), fee = Number(document.getElementById("zoneFee").value) || 0; if (!name) return toast("Enter zone name", true); const zones = Array.isArray(biz.delivery_zones) ? biz.delivery_zones.slice() : new Array(); if (zones.some(z => (z.name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ Zone exists!", true); togglingBusy = true; try { zones.push({ id: "Z" + Date.now(), name: name, fee_kes: fee }); await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id); biz.delivery_zones = zones; toast("Zone added!"); await renderSpotsTab(); } finally { togglingBusy = false; } }
async function editZone(idx) { if (togglingBusy) return; const zones = Array.isArray(biz.delivery_zones) ? biz.delivery_zones.slice() : new Array(), t = zones.at(idx); if (!t) return; const n = prompt("Zone name:", t.name); if (!n || !n.trim()) return; const f = prompt("Fee (KES):", t.fee_kes); if (f === null) return; togglingBusy = true; try { zones.splice(idx, 1, { ...t, name: n.trim(), fee_kes: Number(f) || 0 }); await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id); biz.delivery_zones = zones; toast("Updated!"); await renderSpotsTab(); } finally { togglingBusy = false; } }
async function removeZone(idx, name) { if (togglingBusy || !window.confirm("⚠️ Remove zone '" + name + "'?")) return; togglingBusy = true; try { const zones = (Array.isArray(biz.delivery_zones) ? biz.delivery_zones.slice() : new Array()).filter((_, i) => i !== idx); await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id); biz.delivery_zones = zones; toast("Removed"); await renderSpotsTab(); } finally { togglingBusy = false; } }

async function saveHours() { if (togglingBusy) return; const o = document.getElementById("bizOpenTime").value || "07:00", c = document.getElementById("bizCloseTime").value || "22:00", btn = document.getElementById("saveHoursBtn"); togglingBusy = true; if (btn) { btn.disabled = true; btn.textContent = "Saving..."; } try { const { error } = await db.from("businesses").update({ opening_time: o, closing_time: c }).eq("business_id", biz.business_id); if (error) return toast(error.message, true); biz.opening_time = o; biz.closing_time = c; toast("Hours saved (" + o + " – " + c + ")"); } finally { togglingBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Save Operating Hours"; } } }

async function toggleBizFlag(col, val) { if (togglingBusy) return toast("⏳ Saving...", true); if (!val && ["enable_onsite", "enable_pickup", "enable_delivery"].includes(col)) { const next = { enable_onsite: biz.enable_onsite !== false, enable_pickup: biz.enable_pickup !== false, enable_delivery: biz.enable_delivery !== false, [col]: false }; if (!next.enable_onsite && !next.enable_pickup && !next.enable_delivery) return toast("⚠️ Keep at least one mode ON!", true); } togglingBusy = true; document.querySelectorAll("#tabSettings button").forEach(b => { b.disabled = true; b.style.opacity = "0.55"; }); const b = document.getElementById("tog_" + col); if (b) b.textContent = "..."; try { const { error } = await db.from("businesses").update({ [col]: val }).eq("business_id", biz.business_id); if (error) return toast(error.message, true); biz[col] = val; toast(col === "is_open_now" ? (val ? "Resumed!" : "⏸️ Paused!") : "Saved!"); buildTabs(); await renderSpotsTab(); } finally { togglingBusy = false; renderSettingsTab(); } }
