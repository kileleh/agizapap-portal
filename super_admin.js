
let saBusy = false, saBusinesses = new Array();

async function renderSuperAdmin() {
  const el = document.getElementById("tabSuperAdmin");
  const { data } = await db.from("businesses").select("*").order("created_at", { ascending: false });
  saBusinesses = data || new Array();

  const onboardCard = `<div class="order-card">
    <h3 style="font-size:17px;font-weight:700;margin-bottom:14px;">🚀 Onboard New Business</h3>
    <label class="fld-lbl">Business Name</label><input id="saBizName" placeholder="e.g. Kilimani Grill & Lounge" />
    <label class="fld-lbl">Industry Preset</label>
    <select id="saPreset"><option value="FOOD">🍽️ Restaurant / Hotel</option><option value="SALON">💇 Salon / Barber</option><option value="RETAIL">🛒 Retail / Gas / Shop</option><option value="WASH">🚗 Car Wash / Bay</option></select>
    <label class="fld-lbl">WhatsApp Phone Number ID</label><input id="saWaId" placeholder="Meta Phone ID (e.g. 1541932...)" />
    <div style="display:flex;gap:8px;">
      <div style="flex:1;"><label class="fld-lbl">Billing Plan</label><select id="saPlan"><option value="MONTHLY_RETAINER">Monthly Retainer</option><option value="PER_ORDER">Per-Order Credits</option></select></div>
      <div style="width:36%;"><label class="fld-lbl">Fee / Credits</label><input id="saAmount" type="number" value="3500" /></div>
    </div>
    <label class="fld-lbl">Owner Title & Login</label>
    <input id="saOwnerName" placeholder="Owner Title (e.g. General Manager)" />
    <div style="display:flex;gap:8px;"><input id="saOwnerPhone" placeholder="Owner Phone (07...)" style="flex:1;" /><input id="saOwnerPin" maxlength="6" placeholder="PIN (1234)" style="width:35%;" /></div>
    <button onclick="saCreateBusiness()" id="saCreateBtn" class="btn-primary">Create Merchant & Owner</button>
  </div>`;

  const listHtml = saBusinesses.map(b => {
    const isSusp = b.subscription_status === "SUSPENDED";
    const exp = b.subscription_expires_at ? new Date(b.subscription_expires_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "N/A";
    const planInfo = b.billing_plan === "PER_ORDER" ? `🎟️ Per-Order (${b.order_credits ?? 0} credits left)` : `📅 Monthly (Expires: ${exp})`;
    const stBadge = isSusp ? `<span style="color:#fca5a5;background:rgba(239,68,68,0.18);padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;">SUSPENDED</span>` : `<span style="color:#10b981;background:rgba(16,185,129,0.18);padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;">${b.subscription_status || "ACTIVE"}</span>`;
    return `<div class="order-card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;"><b>${b.business_name}</b>${stBadge}</div>
      <div style="font-size:12px;color:#38bdf8;margin-top:6px;">${planInfo}</div>
      <div style="font-size:11px;color:#94a3b8;margin-top:3px;">WA ID: ${b.whatsapp_phone_id || "Not set"}</div>
      <div class="action-row" style="margin-top:12px;">
        <button onclick="saExtendSub('${b.business_id}', '${b.billing_plan}')" class="act-btn" style="background:#10b981;color:#fff;">${b.billing_plan === "PER_ORDER" ? "+100 Credits" : "+30 Days"}</button>
        <button onclick="saToggleSuspend('${b.business_id}', ${!isSusp})" class="act-btn" style="background:${isSusp ? "#0ea5e9" : "#ef4444"};color:#fff;">${isSusp ? "Activate" : "Suspend"}</button>
      </div>
    </div>`;
  }).join("");

  el.innerHTML = onboardCard + `<div style="font-size:13px;font-weight:700;color:#94a3b8;margin:6px 0 12px;">🏢 Merchants & Subscriptions (${saBusinesses.length})</div>` + listHtml;
}

async function saCreateBusiness() {
  if (saBusy) return;
  const name = document.getElementById("saBizName").value.trim(), waId = document.getElementById("saWaId").value.trim();
  const plan = document.getElementById("saPlan").value, amt = Number(document.getElementById("saAmount").value) || 3500;
  const oName = document.getElementById("saOwnerName").value.trim() || "Business Manager", oPhone = document.getElementById("saOwnerPhone").value.trim(), oPin = document.getElementById("saOwnerPin").value.trim();
  if (!name || !oPhone || !oPin) return toast("Enter business name, owner phone & PIN", true);
  if (saBusinesses.some(b => (b.business_name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ Business name already exists!", true);

  const presets = {
    FOOD: { catalog_noun: "Menu", order_noun: "Orders", resource_noun: "Table", onsite_label: "Dine-In", prep_action_label: "Start Cooking", complete_onsite_label: "Served & Complete" },
    SALON: { catalog_noun: "Services", order_noun: "Bookings", resource_noun: "Chair", onsite_label: "In-Shop", prep_action_label: "Start Service", complete_onsite_label: "Finish Session" },
    RETAIL: { catalog_noun: "Products", order_noun: "Orders", resource_noun: "Counter", onsite_label: "In-Store", prep_action_label: "Pack Order", complete_onsite_label: "Handed Over" },
    WASH: { catalog_noun: "Packages", order_noun: "Jobs", resource_noun: "Wash Bay", onsite_label: "On-Site", prep_action_label: "Start Wash", complete_onsite_label: "Wash Complete" }
  };
  const preset = presets[document.getElementById("saPreset").value] || presets.FOOD;

  saBusy = true; const btn = document.getElementById("saCreateBtn"); if (btn) { btn.disabled = true; btn.textContent = "Creating..."; }
  try {
    const exp = new Date(Date.now() + 30 * 86400000).toISOString();
    const { data: newBiz, error } = await db.from("businesses").insert({ business_name: name, whatsapp_phone_id: waId || null, billing_plan: plan, subscription_status: "ACTIVE", subscription_expires_at: exp, order_credits: plan === "PER_ORDER" ? amt : 0, monthly_fee_kes: plan === "MONTHLY_RETAINER" ? amt : 0, ui_labels: preset, is_open_now: true }).select().single();
    if (error) return toast(error.message, true);
    const uErr = await db.from("staff_users").insert({ business_id: newBiz.business_id, phone: oPhone, staff_pin: oPin, pin_code: oPin, staff_name: oName, full_name: oName, role: "OWNER", is_active: true });
    if (uErr.error) return toast("Business created, but owner error: " + uErr.error.message, true);
    toast("Merchant onboarded!"); await renderSuperAdmin();
  } finally { saBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Create Merchant & Owner"; } }
}

async function saExtendSub(id, plan) {
  if (saBusy) return; saBusy = true;
  try {
    const b = saBusinesses.find(x => x.business_id === id);
    if (plan === "PER_ORDER") {
      await db.from("businesses").update({ order_credits: (Number(b.order_credits) || 0) + 100, subscription_status: "ACTIVE" }).eq("business_id", id);
      toast("+100 Order Credits added!");
    } else {
      const base = b.subscription_expires_at && new Date(b.subscription_expires_at) > new Date() ? new Date(b.subscription_expires_at) : new Date();
      const nextExp = new Date(base.getTime() + 30 * 86400000).toISOString();
      await db.from("businesses").update({ subscription_expires_at: nextExp, subscription_status: "ACTIVE" }).eq("business_id", id);
      toast("Extended +30 Days!");
    }
    await renderSuperAdmin();
  } finally { saBusy = false; }
}

async function saToggleSuspend(id, suspend) {
  if (saBusy || !window.confirm(suspend ? "⚠️ Suspend this merchant's WhatsApp bot & portal?" : "Reactivate this merchant?")) return;
  saBusy = true;
  try {
    await db.from("businesses").update({ subscription_status: suspend ? "SUSPENDED" : "ACTIVE" }).eq("business_id", id);
    toast(suspend ? "Merchant suspended" : "Merchant activated!"); await renderSuperAdmin();
  } finally { saBusy = false; }
}
