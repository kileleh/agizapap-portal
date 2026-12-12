let saBusy = false, saSubTab = "LIST", saBusinesses = new Array();

function setSaSub(tab) { if (!saBusy) { saSubTab = tab; renderSuperAdmin(); } }

async function renderSuperAdmin() {
  const root = document.getElementById("tabSuperAdmin"); root.innerHTML = "";
  const { data } = await db.from("businesses").select("*").order("created_at", { ascending: false });
  saBusinesses = data || new Array();

  const nav = document.createElement("div");
  nav.className = "sub-nav";
  nav.style.gridColumn = "1 / -1";
  nav.style.gridTemplateColumns = "repeat(2,1fr)";
  nav.innerHTML = '<button onclick="setSaSub(\'LIST\')" class="tab-btn ' + (saSubTab === "LIST" ? "active" : "") + '">🏢 Merchants (' + saBusinesses.length + ')</button><button onclick="setSaSub(\'ADD\')" class="tab-btn ' + (saSubTab === "ADD" ? "active" : "") + '">🚀 Onboard New</button>';
  root.appendChild(nav);

  if (saSubTab === "ADD") {
    const ob = elCard("🚀 Onboard New Business");
    ob.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Business Name</label><input id="saBizName" placeholder="e.g. ABC Electricals" /><label class="fld-lbl">Industry Preset</label><select id="saPreset"><option value="FOOD">🍽️ Restaurant / Hotel</option><option value="SALON">💇 Salon / Barber</option><option value="RETAIL">🛒 Retail / Gas / Shop</option><option value="WASH">🚗 Car Wash / Bay</option></select><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">WhatsApp Display Phone</label><input id="saWaPhone" type="tel" placeholder="254725208020" /></div><div style="flex:1;"><label class="fld-lbl">Meta Phone Number ID</label><input id="saWaId" placeholder="15419325689..." /></div></div><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Billing Plan</label><select id="saPlan"><option value="MONTHLY_RETAINER">Monthly Retainer</option><option value="PER_ORDER">Per-Order Credits</option></select></div><div style="width:36%;"><label class="fld-lbl">Fee / Credits</label><input id="saAmount" type="number" value="3500" /></div></div><label class="fld-lbl">Initial Owner Title & Phone (PIN auto-generated)</label><input id="saOwnerName" placeholder="Owner Title (e.g. Manager)" /><input id="saOwnerPhone" type="tel" placeholder="Owner Login Phone (07...)" /><button onclick="saCreateBusiness()" id="saCreateBtn" class="btn-primary">Create Merchant & Send PIN</button>');
    root.appendChild(ob);
    return;
  }

  saBusinesses.forEach(b => {
    const isSusp = b.subscription_status === "SUSPENDED";
    const exp = b.subscription_expires_at ? new Date(b.subscription_expires_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) : "N/A";
    const planInfo = b.billing_plan === "PER_ORDER" ? "🎟️ " + (b.order_credits ?? 0) + " credits left" : "📅 Exp: " + exp;
    const badge = isSusp ? '<span style="color:#fca5a5;background:rgba(239,68,68,0.18);padding:2px 8px;border-radius:6px;font-size:11px;font-weight:700;">SUSPENDED</span>' : '<span class="badge">' + (b.subscription_status || "ACTIVE") + '</span>';
    const encN = encodeURIComponent(b.business_name);
    const card = elCard(b.business_name);
    card.insertAdjacentHTML("beforeend", '<div style="margin-bottom:10px;">' + badge + ' <span style="font-size:12px;color:#38bdf8;margin-left:6px;">' + planInfo + '</span><div style="font-size:11px;color:#94a3b8;margin-top:6px;">WA: ' + (b.whatsapp_display_phone || "-") + ' • ID: ' + (b.whatsapp_phone_id || "Pending") + '</div></div><div class="action-row"><button onclick="saExtendSub(\'' + b.business_id + '\',\'' + b.billing_plan + '\')" class="act-btn" style="background:#10b981;color:#fff;">' + (b.billing_plan === "PER_ORDER" ? "+100 Credits" : "+30 Days") + '</button><button data-n="' + encN + '" onclick="saTransferOwner(\'' + b.business_id + '\',decodeURIComponent(this.dataset.n))" class="act-btn" style="background:#182136;color:#f8fafc;border:1px solid #28354d;">🔑 New Owner</button><button onclick="saToggleSuspend(\'' + b.business_id + '\',' + (!isSusp) + ')" class="act-btn" style="background:' + (isSusp ? "#0ea5e9" : "#ef4444") + ';color:#fff;">' + (isSusp ? "Activate" : "Suspend") + '</button></div>');
    root.appendChild(card);
  });
}
