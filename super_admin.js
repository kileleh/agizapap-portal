let saBusy = false, saBusinesses = new Array();

async function renderSuperAdmin() {
  const root = document.getElementById("tabSuperAdmin"); root.innerHTML = "";
  const { data } = await db.from("businesses").select("*").order("created_at", { ascending: false });
  saBusinesses = data || new Array();

  const ob = elCard("🚀 Onboard New Business");
  ob.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Business Name</label><input id="saBizName" placeholder="e.g. ABC Electricals" /><label class="fld-lbl">Industry Preset</label><select id="saPreset"><option value="FOOD">🍽️ Restaurant / Hotel</option><option value="SALON">💇 Salon / Barber</option><option value="RETAIL">🛒 Retail / Gas / Shop</option><option value="WASH">🚗 Car Wash / Bay</option></select><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">WhatsApp Display Phone</label><input id="saWaPhone" type="tel" placeholder="254725208020" /></div><div style="flex:1;"><label class="fld-lbl">Meta Phone Number ID</label><input id="saWaId" placeholder="15419325689..." /></div></div><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Billing Plan</label><select id="saPlan"><option value="MONTHLY_RETAINER">Monthly Retainer</option><option value="PER_ORDER">Per-Order Credits</option></select></div><div style="width:36%;"><label class="fld-lbl">Fee / Credits</label><input id="saAmount" type="number" value="3500" /></div></div><label class="fld-lbl">Initial Owner Title & Phone (PIN auto-generated)</label><input id="saOwnerName" placeholder="Owner Title (e.g. Manager)" /><input id="saOwnerPhone" type="tel" placeholder="Owner Login Phone (07...)" /><button onclick="saCreateBusiness()" id="saCreateBtn" class="btn-primary">Create Merchant & Send PIN</button>');
  root.appendChild(ob);

  const listCard = elCard("🏢 Merchants & Subscriptions (" + saBusinesses.length + ")");
  saBusinesses.forEach(b => {
    const isSusp = b.subscription_status === "SUSPENDED";
    const exp = b.subscription_expires_at ? new Date(b.subscription_expires_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "N/A";
    const planInfo = b.billing_plan === "PER_ORDER" ? "🎟️ " + (b.order_credits ?? 0) + " credits left" : "📅 Exp: " + exp;
    const badge = isSusp ? '<span style="color:#fca5a5;background:rgba(239,68,68,0.18);padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;">SUSPENDED</span>' : '<span class="badge">' + (b.subscription_status || "ACTIVE") + '</span>';
    const encN = encodeURIComponent(b.business_name);
    const btns = '<div style="display:flex;flex-direction:column;gap:6px;flex-shrink:0;"><button onclick="saExtendSub(\'' + b.business_id + '\',\'' + b.billing_plan + '\')" class="btn-sm" style="background:#10b981;color:#fff;border:none;">' + (b.billing_plan === "PER_ORDER" ? "+100 Credits" : "+30 Days") + '</button><button data-n="' + encN + '" onclick="saTransferOwner(\'' + b.business_id + '\',decodeURIComponent(this.dataset.n))" class="btn-sm">🔑 New Owner</button><button onclick="saToggleSuspend(\'' + b.business_id + '\',' + (!isSusp) + ')" class="btn-exit" style="height:32px;">' + (isSusp ? "Activate" : "Suspend") + '</button></div>';
    listCard.appendChild(elRow('<div style="flex:1;"><b>' + b.business_name + '</b> ' + badge + '<div style="font-size:12px;color:#38bdf8;margin-top:4px;">' + planInfo + '</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">WA: ' + (b.whatsapp_display_phone || "-") + ' • ID: ' + (b.whatsapp_phone_id || "Pending") + '</div></div>', btns));
  });
  root.appendChild(listCard);
}

async function saCreateBusiness() {
  if (saBusy) return;
  const name = document.getElementById("saBizName").value.trim(), waPhone = document.getElementById("saWaPhone").value.trim(), waId = document.getElementById("saWaId").value.trim();
  const plan = document.getElementById("saPlan").value, amt = Number(document.getElementById("saAmount").value) || 3500;
  const oName = document.getElementById("saOwnerName").value.trim() || "Business Manager", oPhone = document.getElementById("saOwnerPhone").value.trim();
  if (!name || !waPhone || !oPhone) return toast("Enter business name, WhatsApp phone & owner phone", true);
  if (saBusinesses.some(b => (b.business_name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ Business already exists!", true);

  const autoPin = String(Math.floor(1000 + Math.random() * 9000));
  const presets = { FOOD: { catalog_noun: "Menu", order_noun: "Orders", resource_noun: "Table", onsite_label: "Dine-In", prep_action_label: "Start Cooking", complete_onsite_label: "Served & Complete" }, SALON: { catalog_noun: "Services", order_noun: "Bookings", resource_noun: "Chair", onsite_label: "In-Shop", prep_action_label: "Start Service", complete_onsite_label: "Finish Session" }, RETAIL: { catalog_noun: "Products", order_noun: "Orders", resource_noun: "Counter", onsite_label: "In-Store", prep_action_label: "Pack Order", complete_onsite_label: "Handed Over" }, WASH: { catalog_noun: "Packages", order_noun: "Jobs", resource_noun: "Wash Bay", onsite_label: "On-Site", prep_action_label: "Start Wash", complete_onsite_label: "Wash Complete" } };
  const preset = presets[document.getElementById("saPreset").value] || presets.FOOD;

  saBusy = true; const btn = document.getElementById("saCreateBtn"); if (btn) { btn.disabled = true; btn.textContent = "Creating..."; }
  try {
    const exp = new Date(Date.now() + 30 * 86400000).toISOString();
    const { data: newBiz, error } = await db.from("businesses").insert({ business_name: name, whatsapp_display_phone: waPhone, support_phone: oPhone || waPhone, whatsapp_phone_id: waId || ("PENDING_" + Date.now()), billing_plan: plan, subscription_status: "ACTIVE", subscription_expires_at: exp, order_credits: plan === "PER_ORDER" ? amt : 0, monthly_fee_kes: plan === "MONTHLY_RETAINER" ? amt : 0, ui_labels: preset, is_open_now: true }).select().single();
    if (error) return toast(error.message, true);
    const uErr = await db.from("staff_users").insert({ business_id: newBiz.business_id, phone: oPhone, staff_pin: autoPin, pin_code: autoPin, staff_name: oName, full_name: oName, role: "OWNER", is_active: true });
    if (uErr.error) return toast(uErr.error.message, true);
    await notifyUserEvent("CREATED", oPhone, oName, "OWNER", name, autoPin);
    alert("✅ Merchant Created & WhatsApp Sent!\n\nBusiness: " + name + "\nOwner Phone: " + oPhone + "\nAuto-PIN: " + autoPin);
    await renderSuperAdmin();
  } finally { saBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Create Merchant & Send PIN"; } }
}

async function saTransferOwner(bizId, bizName) {
  if (saBusy) return;
  const newName = prompt("Transfer '" + bizName + "' ownership.\nNew Owner Title / Name:", "General Manager"); if (!newName || !newName.trim()) return;
  const newPhone = prompt("New Owner Login Phone (e.g. 07...):"); if (!newPhone || !newPhone.trim()) return;
  const newPin = String(Math.floor(1000 + Math.random() * 9000));
  saBusy = true;
  try {
    const { data: oldOwners } = await db.from("staff_users").select("phone, staff_name, full_name").eq("business_id", bizId).eq("role", "OWNER").eq("is_active", true);
    await db.from("staff_users").update({ is_active: false }).eq("business_id", bizId).eq("role", "OWNER");
    for (const old of (oldOwners || new Array())) { await notifyUserEvent("DEACTIVATED", old.phone, old.staff_name || old.full_name, "OWNER", bizName, ""); }
    const { error } = await db.from("staff_users").insert({ business_id: bizId, phone: newPhone.trim(), staff_pin: newPin, pin_code: newPin, staff_name: newName.trim(), full_name: newName.trim(), role: "OWNER", is_active: true });
    if (error) return toast(error.message, true);
    await notifyUserEvent("CREATED", newPhone.trim(), newName.trim(), "OWNER", bizName, newPin);
    alert("🔑 Ownership Transferred & WhatsApp Sent!\n\nNew Owner: " + newPhone.trim() + "\nNew Auto-PIN: " + newPin);
    await renderSuperAdmin();
  } finally { saBusy = false; }
}

async function saExtendSub(id, plan) { if (saBusy) return; saBusy = true; try { const b = saBusinesses.find(x => x.business_id === id); if (plan === "PER_ORDER") { await db.from("businesses").update({ order_credits: (Number(b.order_credits) || 0) + 100, subscription_status: "ACTIVE" }).eq("business_id", id); toast("+100 Credits added!"); } else { const base = b.subscription_expires_at && new Date(b.subscription_expires_at) > new Date() ? new Date(b.subscription_expires_at) : new Date(); await db.from("businesses").update({ subscription_expires_at: new Date(base.getTime() + 30 * 86400000).toISOString(), subscription_status: "ACTIVE" }).eq("business_id", id); toast("Extended +30 Days!"); } await renderSuperAdmin(); } finally { saBusy = false; } }
async function saToggleSuspend(id, suspend) { if (saBusy || !window.confirm(suspend ? "⚠️ Suspend this merchant?" : "Activate this merchant?")) return; saBusy = true; try { const b = saBusinesses.find(x => x.business_id === id); await db.from("businesses").update({ subscription_status: suspend ? "SUSPENDED" : "ACTIVE" }).eq("business_id", id); const { data: owners } = await db.from("staff_users").select("phone, staff_name, full_name").eq("business_id", id).eq("role", "OWNER"); for (const o of (owners || new Array())) { await notifyUserEvent(suspend ? "DEACTIVATED" : "REACTIVATED", o.phone, o.staff_name || o.full_name, "OWNER", b ? b.business_name : "Business", ""); } toast(suspend ? "Suspended" : "Activated!"); await renderSuperAdmin(); } finally { saBusy = false; } }
