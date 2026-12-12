let saBusy = false, saSubTab = "LIST", saQuery = "", saBusinesses = new Array();

function setSaSub(tab) { if (!saBusy) { saSubTab = tab; renderSuperAdmin(true); } }
function copyText(txt) { if (navigator.clipboard) navigator.clipboard.writeText(txt); toast("Copied: " + txt); }
function filterSaCards(q) { saQuery = q.toLowerCase().trim(); document.querySelectorAll(".sa-biz-card").forEach(c => { c.style.display = !saQuery || c.dataset.search.includes(saQuery) ? "" : "none"; }); }

function updateSaPlanLabel() {
  const p = document.getElementById("saPlan").value, lblEl = document.getElementById("saRateLbl"), amtEl = document.getElementById("saAmount"), initEl = document.getElementById("saInitBal");
  if (p === "PER_ORDER") { lblEl.textContent = "Rate / Order (KES)"; amtEl.value = "20"; initEl.value = "100"; }
  else if (p === "COMMISSION") { lblEl.textContent = "Commission (%)"; amtEl.value = "5"; initEl.value = "1000"; }
  else { lblEl.textContent = "Monthly Fee (KES)"; amtEl.value = "3500"; initEl.value = "30"; }
}

async function renderSuperAdmin(skipFetch) {
  const root = document.getElementById("tabSuperAdmin"); root.innerHTML = "";
  if (!skipFetch) { const { data } = await db.from("businesses").select("*").order("created_at", { ascending: false }); saBusinesses = data || new Array(); }

  const nav = document.createElement("div"); nav.className = "sub-nav"; nav.style.cssText = "grid-column:1 / -1;grid-template-columns:repeat(2,1fr);margin-bottom:12px;";
  nav.innerHTML = '<button onclick="setSaSub(\'LIST\')" class="tab-btn ' + (saSubTab === "LIST" ? "active" : "") + '">🏢 Merchants (' + saBusinesses.length + ')</button><button onclick="setSaSub(\'ADD\')" class="tab-btn ' + (saSubTab === "ADD" ? "active" : "") + '">➕ Onboard New</button>';
  root.appendChild(nav);

  if (saSubTab === "ADD") {
    const ob = elCard("🚀 Onboard New Business");
    ob.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Business Name</label><input id="saBizName" placeholder="e.g. ABC Electricals" /><label class="fld-lbl">Industry Preset</label><select id="saPreset"><option value="FOOD">🍽️ Restaurant / Hotel</option><option value="SALON">💇 Salon / Barber</option><option value="RETAIL">🛒 Retail / Gas / Shop</option><option value="WASH">🚗 Car Wash / Bay</option></select><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">WhatsApp Display Phone</label><input id="saWaPhone" type="tel" placeholder="0725208020" /></div><div style="flex:1;"><label class="fld-lbl">Meta Phone Number ID</label><input id="saWaId" placeholder="15419325689..." /></div></div><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Billing Model</label><select id="saPlan" onchange="updateSaPlanLabel()"><option value="MONTHLY_RETAINER">Retainer (Mo/Yr)</option><option value="PER_ORDER">Per-Order Credits</option><option value="COMMISSION">% Commission Wallet</option></select></div><div style="width:34%;"><label id="saRateLbl" class="fld-lbl">Monthly Fee (KES)</label><input id="saAmount" type="number" value="3500" /></div><div style="width:28%;"><label class="fld-lbl">Start Bal/Days</label><input id="saInitBal" type="number" value="30" /></div></div><label class="fld-lbl">Initial Owner Title & Phone (PIN auto-generated)</label><input id="saOwnerName" placeholder="Owner Title (e.g. Manager)" /><input id="saOwnerPhone" type="tel" placeholder="Owner Login Phone (07...)" /><button onclick="saCreateBusiness()" id="saCreateBtn" class="btn-primary">Create Merchant & Send PIN</button>');
    root.appendChild(ob); return;
  }

  const sWrap = document.createElement("div"); sWrap.style.cssText = "grid-column:1 / -1;margin-bottom:4px;";
  sWrap.innerHTML = '<input id="saSearchInput" type="search" value="' + saQuery + '" oninput="filterSaCards(this.value)" placeholder="🔍  Search merchants by name or phone..." style="margin-bottom:10px;background:#0e1422;border:1px solid #28354d;" />';
  root.appendChild(sWrap);

  saBusinesses.forEach(b => {
    const st = (b.subscription_status || "ACTIVE").toUpperCase(), isSusp = st === "SUSPENDED", isTrial = st === "TRIAL";
    const badgeStyle = isSusp ? "color:#fca5a5;background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.35);" : isTrial ? "color:#fbbf24;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.35);" : "color:#10b981;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.35);";
    const exp = b.subscription_expires_at ? new Date(b.subscription_expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "N/A";
    const planLine = b.billing_plan === "PER_ORDER" ? "🎟️ Balance: <b>" + (b.order_credits ?? 0) + " credits</b> (KES " + (b.per_order_fee_kes || 20) + "/order)" : b.billing_plan === "COMMISSION" ? "💼 Wallet: <b>KES " + Number(b.order_credits || 0).toLocaleString() + "</b> (" + (b.commission_pct || 0) + "% fee)" : "📅 Expires: <b>" + exp + "</b> (KES " + Number(b.monthly_fee_kes || 3500).toLocaleString() + "/mo)";
    const fullId = String(b.whatsapp_phone_id || ""), shortId = fullId.length > 6 ? "..." + fullId.slice(-6) : (fullId || "Pending");
    const copyHtml = fullId && !fullId.startsWith("PENDING_") ? '<span onclick="copyText(\'' + fullId + '\')" style="background:#182136;border:1px solid #28354d;padding:2px 7px;border-radius:6px;font-size:11px;color:#94a3b8;cursor:pointer;margin-left:6px;">ID: ' + shortId + ' 📋</span>' : '<span style="color:#64748b;font-size:11px;margin-left:6px;">ID: Pending</span>';
    const encN = encodeURIComponent(b.business_name);
    const card = document.createElement("div"); card.className = "order-card sa-biz-card";
    card.dataset.search = ((b.business_name || "") + " " + (b.whatsapp_display_phone || "") + " " + (b.manager_phone || "")).toLowerCase();
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><b style="font-size:16px;">' + b.business_name + '</b><span style="' + badgeStyle + 'font-size:11px;font-weight:700;padding:3px 9px;border-radius:6px;white-space:nowrap;">' + st + '</span></div><div style="font-size:12px;color:#94a3b8;margin-top:8px;display:flex;align-items:center;flex-wrap:wrap;gap:4px;"><span>📞 ' + (b.whatsapp_display_phone || "-") + '</span>' + copyHtml + '</div><div style="font-size:13px;color:#cbd5e1;margin-top:10px;">' + planLine + '</div><div class="action-row" style="margin-top:14px;"><button onclick="openSaEditModal(\'' + b.business_id + '\')" class="act-btn" style="background:rgba(16,185,129,0.1);color:#10b981;border:1px solid rgba(16,185,129,0.4);">✏️ Edit</button><button data-n="' + encN + '" onclick="saTransferOwner(\'' + b.business_id + '\',decodeURIComponent(this.dataset.n))" class="act-btn" style="background:#182136;color:#f8fafc;border:1px solid #28354d;">🔑 Owner</button><button onclick="saToggleSuspend(\'' + b.business_id + '\',' + (!isSusp) + ')" class="act-btn" style="background:' + (isSusp ? "rgba(14,165,233,0.12);color:#38bdf8;border:1px solid rgba(14,165,233,0.4);" : "rgba(239,68,68,0.1);color:#fca5a5;border:1px solid rgba(239,68,68,0.4);") + '">' + (isSusp ? "✓ Activate" : "⊘ Suspend") + '</button></div>';
    root.appendChild(card);
  });
  if (saQuery) filterSaCards(saQuery);
}
