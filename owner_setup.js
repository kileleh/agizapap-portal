let cachedSpots = new Array(), togglingBusy = false;

async function renderSpotsTab() {
  const el = document.getElementById("tabSpots");
  const hasOnsite = biz.enable_onsite !== false, hasDelivery = biz.enable_delivery !== false, resNoun = lbl("resource_noun", "Spot");
  let html = "";
  if (hasOnsite) {
    const { data: spots } = await db.from("business_spots").select("*").eq("business_id", biz.business_id).order("spot_code");
    cachedSpots = spots || new Array();
    html += `<div class="order-card"><h3 style="font-size:16px;font-weight:700;margin-bottom:14px;">🏠 Manage ${resNoun}s</h3><div style="display:flex;gap:10px;"><input id="spotCode" placeholder="Code (T05)" style="width:35%;" /><input id="spotLabel" placeholder="Label (${resNoun} 05)" style="flex:1;" /></div><input id="spotZone" placeholder="Area / Section (e.g. Main Hall)" /><button onclick="addSpot()" class="btn-primary">Add ${resNoun}</button><div style="margin-top:16px;">${cachedSpots.map(s => `<div style="display:flex;justify-content:space-between;align-items:center;padding:13px 0;border-top:1px solid #1f293d;font-size:13px;gap:12px;"><span><b>${s.spot_label}</b> <span style="color:#94a3b8;">(${s.spot_code})</span></span><button data-l="${encodeURIComponent(s.spot_label)}" onclick="deleteSpot('${s.spot_id}', decodeURIComponent(this.dataset.l))" class="btn-exit">Remove</button></div>`).join("")}</div></div>`;
  }
  if (hasDelivery) {
    const zones = Array.isArray(biz.delivery_zones) ? biz.delivery_zones : new Array();
    html += `<div class="order-card"><h3 style="font-size:16px;font-weight:700;margin-bottom:14px;">🛵 Delivery Zones (${zones.length})</h3><div style="display:flex;gap:10px;"><input id="zoneName" placeholder="Zone / Estate Name" style="flex:1;" /><input id="zoneFee" type="number" placeholder="KES" style="width:32%;" /></div><button onclick="addZone()" class="btn-primary">Add Delivery Zone</button><div style="margin-top:16px;">${zones.map((z, idx) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:13px 0;border-top:1px solid #1f293d;font-size:13px;gap:12px;"><div style="flex:1;line-height:1.45;"><div style="font-weight:700;color:#f8fafc;">${z.name}</div><div style="color:#10b981;font-weight:700;margin-top:2px;">KES ${z.fee_kes}</div></div><div style="display:flex;gap:8px;flex-shrink:0;"><button onclick="editZone(${idx})" class="btn-sm" style="height:36px;white-space:nowrap;">✏️ Edit</button><button data-z="${encodeURIComponent(z.name)}" onclick="removeZone(${idx}, decodeURIComponent(this.dataset.z))" class="btn-exit">Remove</button></div></div>`).join("")}</div></div>`;
  }
  el.innerHTML = html;
}

async function addSpot() {
  if (togglingBusy) return;
  const code = document.getElementById("spotCode").value.trim(), label = document.getElementById("spotLabel").value.trim(), zone = document.getElementById("spotZone").value.trim() || "Main Area";
  if (!code || !label) return toast("Enter code and label", true);
  if (cachedSpots.some(s => (s.spot_code || "").trim().toLowerCase() === code.toLowerCase())) return toast("⚠️ Code already exists!", true);
  if (cachedSpots.some(s => (s.spot_label || "").trim().toLowerCase() === label.toLowerCase())) return toast("⚠️ Label already exists!", true);
  togglingBusy = true;
  try { const { error } = await db.from("business_spots").insert({ business_id: biz.business_id, spot_code: code, spot_label: label, area_zone: zone, is_active: true }); if (error) return toast(error.message, true); toast("Added!"); await renderSpotsTab(); } finally { togglingBusy = false; }
}

async function deleteSpot(id, label) { if (togglingBusy || !window.confirm("⚠️ Remove '" + label + "'?")) return; togglingBusy = true; try { await db.from("business_spots").delete().eq("spot_id", id); toast("Removed"); await renderSpotsTab(); } finally { togglingBusy = false; } }

async function addZone() {
  if (togglingBusy) return;
  const name = document.getElementById("zoneName").value.trim(), fee = Number(document.getElementById("zoneFee").value) || 0;
  if (!name) return toast("Enter zone name", true);
  const zones = Array.isArray(biz.delivery_zones) ? biz.delivery_zones.slice() : new Array();
  if (zones.some(z => (z.name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ Zone already exists!", true);
  togglingBusy = true;
  try { zones.push({ id: "Z" + Date.now(), name: name, fee_kes: fee }); await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id); biz.delivery_zones = zones; toast("Zone added!"); await renderSpotsTab(); } finally { togglingBusy = false; }
}

async function editZone(idx) {
  if (togglingBusy) return;
  const zones = Array.isArray(biz.delivery_zones) ? biz.delivery_zones.slice() : new Array(), t = zones.at(idx); if (!t) return;
  const n = prompt("Zone name:", t.name); if (!n || !n.trim()) return;
  const f = prompt("Fee (KES):", t.fee_kes); if (f === null) return;
  togglingBusy = true;
  try { zones.splice(idx, 1, { ...t, name: n.trim(), fee_kes: Number(f) || 0 }); await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id); biz.delivery_zones = zones; toast("Updated!"); await renderSpotsTab(); } finally { togglingBusy = false; }
}

async function removeZone(idx, name) { if (togglingBusy || !window.confirm("⚠️ Remove zone '" + name + "'?")) return; togglingBusy = true; try { const zones = (Array.isArray(biz.delivery_zones) ? biz.delivery_zones.slice() : new Array()).filter((_, i) => i !== idx); await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id); biz.delivery_zones = zones; toast("Removed"); await renderSpotsTab(); } finally { togglingBusy = false; } }

function renderSettingsTab() {
  const el = document.getElementById("tabSettings"), isPaused = biz.is_open_now === false, onsiteLbl = lbl("onsite_label", "Dine-In");
  const toggles = [["dinein_pay_first", `💳 Pay First (${onsiteLbl})`], ["enable_onsite", `🏠 Enable ${onsiteLbl} / On-Site Ordering`], ["enable_pickup", "🛍️ Enable Pickup / Takeaway"], ["enable_delivery", "🛵 Enable Delivery Mode"], ["enable_item_pairing", "🍟 Enable Add-On / Item Pairing"], ["enable_item_images", "🖼️ Enable Catalog Photos"], ["track_inventory_qty", "📦 Track Live Stock Quantities"]];
  el.innerHTML = `<div class="order-card"><h3 style="font-size:16px;font-weight:700;margin-bottom:12px;">⏰ Operating Hours (EAT)</h3><div style="display:flex;gap:10px;"><div style="flex:1;"><label class="fld-lbl">Opens</label><input id="bizOpenTime" type="time" value="${(biz.opening_time || "07:00").slice(0,5)}" /></div><div style="flex:1;"><label class="fld-lbl">Closes</label><input id="bizCloseTime" type="time" value="${(biz.closing_time || "22:00").slice(0,5)}" /></div></div><button onclick="saveHours()" id="saveHoursBtn" class="btn-primary">Save Operating Hours</button></div><div class="order-card"><h3 style="font-size:16px;font-weight:700;margin-bottom:10px;">⚙️ Business Feature Toggles</h3><div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-top:1px solid #1f293d;gap:12px;"><span style="font-size:13px;font-weight:600;">⏸️ Operations Paused</span><button id="tog_is_open_now" onclick="toggleBizFlag('is_open_now', ${isPaused})" class="btn-sm" style="background:${isPaused ? "#ef4444" : "#182136"};color:#fff;border:none;min-width:64px;height:36px;">${isPaused ? "ON" : "OFF"}</button></div>${toggles.map(([col, label]) => { const isOn = col === "track_inventory_qty" ? biz[col] === true : biz[col] !== false; return `<div style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-top:1px solid #1f293d;gap:12px;"><span style="font-size:13px;font-weight:600;">${label}</span><button id="tog_${col}" onclick="toggleBizFlag('${col}', ${!isOn})" class="btn-sm" style="background:${isOn ? "#10b981" : "#182136"};color:#fff;border:none;min-width:64px;height:36px;">${isOn ? "ON" : "OFF"}</button></div>`; }).join("")}</div>`;
}

async function saveHours() {
  if (togglingBusy) return;
  const o = document.getElementById("bizOpenTime").value || "07:00", c = document.getElementById("bizCloseTime").value || "22:00", btn = document.getElementById("saveHoursBtn");
  togglingBusy = true; if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try { const { error } = await db.from("businesses").update({ opening_time: o, closing_time: c }).eq("business_id", biz.business_id); if (error) return toast(error.message, true); biz.opening_time = o; biz.closing_time = c; toast("Hours saved (" + o + " – " + c + ")"); } finally { togglingBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Save Operating Hours"; } }
}

async function toggleBizFlag(col, val) {
  if (togglingBusy) return toast("⏳ Saving previous change...", true);
  if (!val && ["enable_onsite", "enable_pickup", "enable_delivery"].includes(col)) {
    const next = { enable_onsite: biz.enable_onsite !== false, enable_pickup: biz.enable_pickup !== false, enable_delivery: biz.enable_delivery !== false, [col]: false };
    if (!next.enable_onsite && !next.enable_pickup && !next.enable_delivery) return toast("⚠️ Keep at least one order mode ON!", true);
  }
  togglingBusy = true; document.querySelectorAll("#tabSettings button").forEach(b => { b.disabled = true; b.style.opacity = "0.55"; });
  const activeBtn = document.getElementById("tog_" + col); if (activeBtn) activeBtn.textContent = "...";
  try { const { error } = await db.from("businesses").update({ [col]: val }).eq("business_id", biz.business_id); if (error) return toast(error.message, true); biz[col] = val; toast(col === "is_open_now" ? (val ? "Operations resumed!" : "⏸️ Operations paused!") : "Saved!"); buildTabs(); await renderSpotsTab(); } finally { togglingBusy = false; renderSettingsTab(); }
}
