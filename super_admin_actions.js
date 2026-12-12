async function saCreateBusiness() {
  if (saBusy) return;
  const name = document.getElementById("saBizName").value.trim(), waId = document.getElementById("saWaId").value.trim();
  const waPhone = normalizeKePhone(document.getElementById("saWaPhone").value), oPhone = normalizeKePhone(document.getElementById("saOwnerPhone").value);
  const plan = document.getElementById("saPlan").value, amt = Number(document.getElementById("saAmount").value) || 3500;
  const oName = document.getElementById("saOwnerName").value.trim() || "Business Manager";
  if (!name) return toast("Enter business name", true);
  if (!waPhone || !oPhone) return toast("⚠️ Invalid Kenyan mobile number (use 07..., 01..., or +254...)", true);
  if (saBusinesses.some(b => (b.business_name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ Business already exists!", true);

  const autoPin = String(Math.floor(1000 + Math.random() * 9000));
  const presets = { FOOD: { catalog_noun: "Menu", order_noun: "Orders", resource_noun: "Table", onsite_label: "Dine-In", prep_action_label: "Start Cooking", complete_onsite_label: "Served & Complete" }, SALON: { catalog_noun: "Services", order_noun: "Bookings", resource_noun: "Chair", onsite_label: "In-Shop", prep_action_label: "Start Service", complete_onsite_label: "Finish Session" }, RETAIL: { catalog_noun: "Products", order_noun: "Orders", resource_noun: "Counter", onsite_label: "In-Store", prep_action_label: "Pack Order", complete_onsite_label: "Handed Over" }, WASH: { catalog_noun: "Packages", order_noun: "Jobs", resource_noun: "Wash Bay", onsite_label: "On-Site", prep_action_label: "Start Wash", complete_onsite_label: "Wash Complete" } };
  const preset = presets[document.getElementById("saPreset").value] || presets.FOOD;

  saBusy = true; const btn = document.getElementById("saCreateBtn"); if (btn) { btn.disabled = true; btn.textContent = "Creating..."; }
  try {
    const exp = new Date(Date.now() + 30 * 86400000).toISOString();
    const payload = { business_name: name, whatsapp_display_phone: waPhone, support_phone: oPhone, manager_phone: oPhone, whatsapp_phone_id: waId || ("PENDING_" + Date.now()), billing_plan: plan, subscription_status: "ACTIVE", subscription_expires_at: exp, order_credits: plan === "PER_ORDER" ? amt : 0, monthly_fee_kes: plan === "MONTHLY_RETAINER" ? amt : 0, ui_labels: preset, is_open_now: true };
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

async function saExtendSub(id, plan) { if (saBusy) return; saBusy = true; try { const b = saBusinesses.find(x => x.business_id === id); if (plan === "PER_ORDER") { await db.from("businesses").update({ order_credits: (Number(b.order_credits) || 0) + 100, subscription_status: "ACTIVE" }).eq("business_id", id); toast("+100 Credits added!"); } else { const base = b.subscription_expires_at && new Date(b.subscription_expires_at) > new Date() ? new Date(b.subscription_expires_at) : new Date(); await db.from("businesses").update({ subscription_expires_at: new Date(base.getTime() + 30 * 86400000).toISOString(), subscription_status: "ACTIVE" }).eq("business_id", id); toast("Extended +30 Days!"); } await renderSuperAdmin(); } finally { saBusy = false; } }
async function saToggleSuspend(id, suspend) { if (saBusy || !window.confirm(suspend ? "⚠️ Suspend this merchant?" : "Activate this merchant?")) return; saBusy = true; try { const b = saBusinesses.find(x => x.business_id === id); await db.from("businesses").update({ subscription_status: suspend ? "SUSPENDED" : "ACTIVE" }).eq("business_id", id); const { data: owners } = await db.from("staff_users").select("phone, staff_name, full_name").eq("business_id", id).eq("role", "OWNER"); for (const o of (owners || new Array())) { await notifyUserEvent(suspend ? "DEACTIVATED" : "REACTIVATED", o.phone, o.staff_name || o.full_name, "OWNER", b ? b.business_name : "Business", ""); } toast(suspend ? "Suspended" : "Activated!"); await renderSuperAdmin(); } finally { saBusy = false; } }
