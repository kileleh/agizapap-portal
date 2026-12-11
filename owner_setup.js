let cachedSpots = [];

async function renderSpotsTab() {
  const el = document.getElementById("tabSpots");
  const hasOnsite = biz.enable_onsite !== false, hasDelivery = biz.enable_delivery !== false;
  const resNoun = lbl("resource_noun", "Spot");
  let html = "";

  if (hasOnsite) {
    const { data: spots } = await db.from("business_spots").select("*").eq("business_id", biz.business_id).order("spot_code");
    cachedSpots = spots || [];
    html += `<div class="order-card">
      <h3 style="font-size:16px;font-weight:700;margin-bottom:12px;">🏠 Manage ${resNoun}s</h3>
      <div style="display:flex;gap:8px;"><input id="spotCode" placeholder="Code (T05)" style="width:35%;" /><input id="spotLabel" placeholder="Label (${resNoun} 05)" style="flex:1;" /></div>
      <input id="spotZone" placeholder="Area / Section (e.g. Main Hall)" />
      <button onclick="addSpot()" class="btn-primary">Add ${resNoun}</button>
      <div style="margin-top:12px;">${cachedSpots.map(s => `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid #1f293d;font-size:13px;">
        <span><b>${s.spot_label}</b> <span style="color:#94a3b8;">(${s.spot_code})</span></span>
        <button data-l="${encodeURIComponent(s.spot_label)}" onclick="deleteSpot('${s.spot_id}', decodeURIComponent(this.dataset.l))" class="btn-exit">Remove</button>
      </div>`).join("")}</div>
    </div>`;
  }

  if (hasDelivery) {
    const zones = Array.isArray(biz.delivery_zones) ? biz.delivery_zones : [];
    html += `<div class="order-card">
      <h3 style="font-size:16px;font-weight:700;margin-bottom:12px;">🛵 Delivery Zones (${zones.length})</h3>
      <div style="display:flex;gap:8px;"><input id="zoneName" placeholder="Zone / Estate Name" style="flex:1;" /><input id="zoneFee" type="number" placeholder="KES" style="width:32%;" /></div>
      <button onclick="addZone()" class="btn-primary">Add Delivery Zone</button>
      <div style="margin-top:12px;">${zones.map((z, idx) => `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid #1f293d;font-size:13px;gap:6px;">
        <span><b>${z.name}</b> — <span style="color:#10b981;">KES ${z.fee_kes}</span></span>
        <div style="display:flex;gap:6px;"><button onclick="editZone(${idx})" class="btn-sm">✏️ Edit</button><button data-z="${encodeURIComponent(z.name)}" onclick="removeZone(${idx}, decodeURIComponent(this.dataset.z))" class="btn-exit">Remove</button></div>
      </div>`).join("")}</div>
    </div>`;
  }
  el.innerHTML = html;
}

async function addSpot() {
  const code = document.getElementById("spotCode").value.trim(), label = document.getElementById("spotLabel").value.trim(), zone = document.getElementById("spotZone").value.trim() || "Main Area";
  if (!code || !label) return toast("Enter code and label", true);
  if (cachedSpots.some(s => (s.spot_code || "").trim().toLowerCase() === code.toLowerCase())) return toast("⚠️ Code '" + code + "' already exists!", true);
  if (cachedSpots.some(s => (s.spot_label || "").trim().toLowerCase() === label.toLowerCase())) return toast("⚠️ '" + label + "' already exists!", true);
  const { error } = await db.from("business_spots").insert({ business_id: biz.business_id, spot_code: code, spot_label: label, area_zone: zone, is_active: true });
  if (error) return toast(error.message, true);
  toast("Added!"); await renderSpotsTab();
}

async function deleteSpot(id, label) { if (!window.confirm("⚠️ Remove '" + label + "'?")) return; await db.from("business_spots").delete().eq("spot_id", id); toast("Removed"); await renderSpotsTab(); }

async function addZone() {
  const name = document.getElementById("zoneName").value.trim(), fee = Number(document.getElementById("zoneFee").value) || 0;
  if (!name) return toast("Enter zone name", true);
  const zones = Array.isArray(biz.delivery_zones) ? [...biz.delivery_zones] : [];
  if (zones.some(z => (z.name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ Zone '" + name + "' already exists!", true);
  zones.push({ id: "Z" + Date.now(), name: name, fee_kes: fee });
  await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id);
  biz.delivery_zones = zones; toast("Zone added!"); await renderSpotsTab();
}

async function editZone(idx) {
  const zones = Array.isArray(biz.delivery_zones) ? [...biz.delivery_zones] : [], t = zones[idx];
  if (!t) return;
  const n = prompt("Zone name:", t.name); if (!n || !n.trim()) return;
  const f = prompt("Fee (KES):", t.fee_kes); if (f === null) return;
  zones[idx] = { ...t, name: n.trim(), fee_kes: Number(f) || 0 };
  await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id);
  biz.delivery_zones = zones; toast("Updated!"); await renderSpotsTab();
}

async function removeZone(idx, name) { if (!window.confirm("⚠️ Remove zone '" + name + "'?")) return; const zones = (Array.isArray(biz.delivery_zones) ? [...biz.delivery_zones] : []).filter((_, i) => i !== idx); await db.from("businesses").update({ delivery_zones: zones }).eq("business_id", biz.business_id); biz.delivery_zones = zones; toast("Removed"); await renderSpotsTab(); }

function renderSettingsTab() {
  const el = document.getElementById("tabSettings");
  const toggles = [
    ["is_open_now", "🟢 Shop Open Now (Panic Switch)"], ["dinein_pay_first", "💳 Pay First Before Preparing (On-Site)"],
    ["enable_onsite", "🏠 Enable On-Site / Table Ordering"], ["enable_pickup", "🛍️ Enable Pickup / Takeaway"],
    ["enable_delivery", "🛵 Enable Delivery Mode"], ["enable_item_pairing", "🍟 Enable Add-On / Item Pairing"],
    ["enable_item_images", "🖼️ Enable Catalog Photos"], ["track_inventory_qty", "📦 Track Live Stock Quantities"]
  ];
  el.innerHTML = `<div class="order-card">
    <h3 style="font-size:16px;font-weight:700;margin-bottom:10px;">⏰ Operating Hours (EAT)</h3>
    <div style="display:flex;gap:8px;">
      <div style="flex:1;"><label class="fld-lbl">Opens</label><input id="bizOpenTime" type="time" value="${(biz.opening_time || "07:00").slice(0,5)}" /></div>
      <div style="flex:1;"><label class="fld-lbl">Closes</label><input id="bizCloseTime" type="time" value="${(biz.closing_time || "22:00").slice(0,5)}" /></div>
    </div>
    <button onclick="saveHours()" class="btn-primary">Save Operating Hours</button>
  </div><div class="order-card"><h3 style="font-size:16px;font-weight:700;margin-bottom:10px;">🎭 Industry Vocabulary Preset</h3><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
    <button onclick="applyPreset('FOOD')" class="btn-sm" style="padding:11px;">🍽️ Restaurant / Hotel</button><button onclick="applyPreset('SALON')" class="btn-sm" style="padding:11px;">💇 Salon / Barber</button>
    <button onclick="applyPreset('RETAIL')" class="btn-sm" style="padding:11px;">🛒 Retail / Gas / Shop</button><button onclick="applyPreset('WASH')" class="btn-sm" style="padding:11px;">🚗 Car Wash / Bay</button>
  </div></div><div class="order-card"><h3 style="font-size:16px;font-weight:700;margin-bottom:8px;">⚙️ Master Feature Toggles</h3>${toggles.map(([col, label]) => {
    const isOn = biz[col] !== false;
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid #1f293d;"><span style="font-size:13px;font-weight:600;">${label}</span><button onclick="toggleBizFlag('${col}', ${!isOn})" class="btn-sm" style="background:${isOn ? "#10b981" : "#182136"};color:#fff;border:none;">${isOn ? "ON" : "OFF"}</button></div>`;
  }).join("")}</div>`;
}

async function saveHours() {
  const o = document.getElementById("bizOpenTime").value || "07:00", c = document.getElementById("bizCloseTime").value || "22:00";
  const { error } = await db.from("businesses").update({ opening_time: o, closing_time: c }).eq("business_id", biz.business_id);
  if (error) return toast(error.message, true);
  biz.opening_time = o; biz.closing_time = c; toast("Hours saved (" + o + " – " + c + ")");
}

async function toggleBizFlag(col, val) { await db.from("businesses").update({ [col]: val }).eq("business_id", biz.business_id); biz[col] = val; toast("Saved!"); buildTabs(); await renderSpotsTab(); renderSettingsTab(); }
async function applyPreset(type) {
  const presets = {
    FOOD: { catalog_noun: "Menu", order_noun: "Orders", resource_noun: "Table", onsite_label: "Dine-In", prep_action_label: "Start Cooking", complete_onsite_label: "Served & Complete" },
    SALON: { catalog_noun: "Services", order_noun: "Bookings", resource_noun: "Chair", onsite_label: "In-Shop", prep_action_label: "Start Service", complete_onsite_label: "Finish Session" },
    RETAIL: { catalog_noun: "Products", order_noun: "Orders", resource_noun: "Counter", onsite_label: "In-Store", prep_action_label: "Pack Order", complete_onsite_label: "Handed Over" },
    WASH: { catalog_noun: "Packages", order_noun: "Jobs", resource_noun: "Wash Bay", onsite_label: "On-Site", prep_action_label: "Start Wash", complete_onsite_label: "Wash Complete" }
  };
  const updatedLabels = { ...(biz.ui_labels || {}), ...presets[type] };
  await db.from("businesses").update({ ui_labels: updatedLabels }).eq("business_id", biz.business_id);
  biz.ui_labels = updatedLabels; toast("Preset applied!"); await loadAllData();
}
