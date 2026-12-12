function openSaEditModal(bizId) {
  const b = saBusinesses.find(x => x.business_id === bizId); if (!b) return;
  const host = document.getElementById("saEditModal");
  const waVal = String(b.whatsapp_phone_id || "").startsWith("PENDING_") ? "" : (b.whatsapp_phone_id || "");
  host.innerHTML = '<div class="card" style="max-width:400px;padding:20px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><h3 style="font-size:16px;font-weight:700;">✏️ Edit Merchant</h3><button onclick="closeSaEditModal()" class="btn-exit" style="padding:6px 10px;">✕</button></div><input type="hidden" id="editBizId" /><label class="fld-lbl">Business Name</label><input id="editBizName" type="text" /><label class="fld-lbl">Meta Phone Number ID</label><input id="editBizWaId" type="text" placeholder="15419325689..." /><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Billing Plan</label><select id="editBizPlan" onchange="updateEditPlanLabels()"><option value="MONTHLY_RETAINER">Retainer (Mo/Yr)</option><option value="PER_ORDER">Per-Order Credits</option><option value="COMMISSION">% Commission</option></select></div><div style="width:38%;"><label id="editRateLbl" class="fld-lbl">Monthly Fee</label><input id="editBizRate" type="number" /></div></div><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Credits / Wallet (KES)</label><input id="editBizCredits" type="number" /></div><div style="flex:1;"><label class="fld-lbl">Add Retainer Days</label><input id="editBizAddDays" type="number" value="0" /></div></div><button onclick="saveSaBusinessEdit()" id="saveEditBizBtn" class="btn-primary">Save Merchant Changes</button></div>';
  document.getElementById("editBizId").value = b.business_id;
  document.getElementById("editBizName").value = b.business_name || "";
  document.getElementById("editBizWaId").value = waVal;
  document.getElementById("editBizPlan").value = b.billing_plan || "MONTHLY_RETAINER";
  document.getElementById("editBizCredits").value = Number(b.order_credits || 0);
  updateEditPlanLabels(b);
  host.classList.remove("hidden");
}

function closeSaEditModal() { document.getElementById("saEditModal").classList.add("hidden"); }

function updateEditPlanLabels(b) {
  const p = document.getElementById("editBizPlan").value, lblEl = document.getElementById("editRateLbl"), rateEl = document.getElementById("editBizRate");
  if (p === "PER_ORDER") { lblEl.textContent = "KES / Order"; if (b) rateEl.value = b.per_order_fee_kes || 20; }
  else if (p === "COMMISSION") { lblEl.textContent = "Commission %"; if (b) rateEl.value = b.commission_pct || 5; }
  else { lblEl.textContent = "Monthly Fee"; if (b) rateEl.value = b.monthly_fee_kes || 3500; }
}

async function saveSaBusinessEdit() {
  if (saBusy) return;
  const id = document.getElementById("editBizId").value, name = document.getElementById("editBizName").value.trim(), waId = document.getElementById("editBizWaId").value.trim();
  const plan = document.getElementById("editBizPlan").value, rate = Number(document.getElementById("editBizRate").value) || 0;
  const credits = Number(document.getElementById("editBizCredits").value) || 0, addDays = Number(document.getElementById("editBizAddDays").value) || 0;
  if (!name) return toast("Enter business name", true);
  const b = saBusinesses.find(x => x.business_id === id);
  const patch = { business_name: name, billing_plan: plan, order_credits: credits, subscription_status: "ACTIVE" };
  if (waId) patch.whatsapp_phone_id = waId;
  if (plan === "PER_ORDER") patch.per_order_fee_kes = rate || 20;
  else if (plan === "COMMISSION") patch.commission_pct = rate || 5;
  else patch.monthly_fee_kes = rate || 3500;
  if (addDays > 0) {
    const base = b && b.subscription_expires_at && new Date(b.subscription_expires_at) > new Date() ? new Date(b.subscription_expires_at).getTime() : Date.now();
    patch.subscription_expires_at = new Date(base + addDays * 86400000).toISOString();
  }
  saBusy = true; const btn = document.getElementById("saveEditBizBtn"); if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try {
    const { error } = await db.from("businesses").update(patch).eq("business_id", id);
    if (error) return toast(error.message, true);
    toast("✅ Merchant updated!"); closeSaEditModal(); await renderSuperAdmin();
  } finally { saBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Save Merchant Changes"; } }
}

async function saCreateBusiness() {
  if (saBusy) return;
  const name = document.getElementById("saBizName").value.trim(), waId = document.getElementById("saWaId").value.trim();
  const waPhone = normalizeKePhone(document.getElementById("saWaPhone").value), oPhone = normalizeKePhone(document.getElementById("saOwnerPhone").value);
  const plan = document.getElementById("saPlan").value, rate = Number(document.getElementById("saAmount").value) || 0, initBal = Number(document.getElementById("saInitBal").value) || 0;
  const oName = document.getElementById("saOwnerName").value.trim() || "Business Manager";
  if (!name) return toast("Enter business name", true);
  if (!waPhone || !oPhone) return toast("⚠️ Invalid Kenyan mobile number (use 07..., 01..., or +254...)", true);
  if (saBusinesses.some(b => (b.business_name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ Business already exists!", true);
  const autoPin = String(Math.floor(1000 + Math.random() * 9000));
  const presets = { FOOD: { catalog_noun: "Menu", order_noun: "Orders", resource_noun: "Table", onsite_label: "Dine-In", prep_action_label: "Start Cooking", complete_onsite_label: "Served & Complete" }, SALON: { catalog_noun: "Services", order_noun: "Bookings", resource_noun: "Chair", onsite_label: "In-Shop", prep_action_label: "Start Service", complete_onsite_label: "Finish Session" }, RETAIL: { catalog_noun: "Products", order_noun: "Orders", resource_noun: "Counter", onsite_label: "In-Store", prep_action_label: "Pack Order", complete_onsite_label: "Handed Over" }, WASH: { catalog_noun: "Packages", order_noun: "Jobs", resource_noun: "Wash Bay", onsite_label: "On-Site", prep_action_label: "Start Wash", complete_onsite_label: "Wash Complete" } };
  const preset = presets[document.getElementById("saPreset").value] || presets.FOOD;
  saBusy = true; const btn = document.getElementById("saCreateBtn"); if (btn) { btn.disabled = true; btn.textContent = "Creating..."; }
  try {
    const days = plan === "MONTHLY_RETAINER" ? (initBal || 30) : 30, exp = new Date(Date.now() + days * 86400000).toISOString();
    const payload = { business_name: name, whatsapp_display_phone: waPhone, support_phone: oPhone, manager_phone: oPhone, whatsapp_phone_id: waId || ("PENDING_" + Date.now()), billing_plan: plan, subscription_status: "ACTIVE", subscription_expires_at: exp, order_credits: plan === "MONTHLY_RETAINER" ? 0 : initBal, monthly_fee_kes: plan === "MONTHLY_RETAINER" ? (rate || 3500) : 0, per_order_fee_kes: plan === "PER_ORDER" ? (rate || 20) : 20, commission_pct: plan === "COMMISSION" ? (rate || 5) : 0, ui_labels: preset, is_open_now: true };
    const { data: newBiz, error } = await db.from("businesses").insert(payload).select().single();
    if (error) return toast(error.message, true);
    const uErr = await db.from("staff_users").insert({ business_id: newBiz.business_id, phone: oPhone, staff_pin: autoPin, pin_code: autoPin, staff_name: oName, full_name: oName, role: "OWNER", is_active: true });
    if (uErr.error) return toast(uErr.error.message, true);
    await notifyUserEvent("CREATED", oPhone, oName, "OWNER", name, autoPin);
    alert("✅ Merchant Created!\n\nBusiness: " + name + "\nOwner Phone: +" + oPhone + "\nAuto-PIN: " + autoPin);
    saSubTab = "LIST"; await renderSuperAdmin();
  } finally { saBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Create Merchant & Send PIN"; } }
}

async function saTransferOwner(bizId, bizName) {
  if (saBusy) return;
  const newName = prompt("Transfer '" + bizName + "' ownership.\nNew Owner Title / Name:", "General Manager"); if (!newName || !newName.trim()) return;
  const rawPhone = prompt("New Owner Login Phone (07..., 01..., or +254...):"); if (!rawPhone) return;
  const newPhone = normalizeKePhone(rawPhone); if (!newPhone) return toast("⚠️ Invalid Kenyan phone number!", true);
  const newPin = String(Math.floor(1000 + Math.random() * 9000));
  saBusy = true;
  try {
    const { data: oldOwners } = await db.from("staff_users").select("phone, staff_name, full_name").eq("business_id", bizId).eq("role", "OWNER").eq("is_active", true);
    await db.from("staff_users").update({ is_active: false }).eq("business_id", bizId).eq("role", "OWNER");
    await db.from("businesses").update({ manager_phone: newPhone }).eq("business_id", bizId);
    for (const old of (oldOwners || new Array())) { await notifyUserEvent("DEACTIVATED", old.phone, old.staff_name || old.full_name, "OWNER", bizName, ""); }
    const { error } = await db.from("staff_users").insert({ business_id: bizId, phone: newPhone, staff_pin: newPin, pin_code: newPin, staff_name: newName.trim(), full_name: newName.trim(), role: "OWNER", is_active: true });
    if (error) return toast(error.message, true);
    await notifyUserEvent("CREATED", newPhone, newName.trim(), "OWNER", bizName, newPin);
    alert("🔑 Ownership Transferred!\n\nNew Owner: +" + newPhone + "\nNew Auto-PIN: " + newPin);
    await renderSuperAdmin();
  } finally { saBusy = false; }
}

