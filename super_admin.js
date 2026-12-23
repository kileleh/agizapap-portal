let saBusy = false, saSubTab = "LIST", saQuery = "", saBusinesses = new Array(), saPackages = new Array();

function setSaSub(tab) { if (!saBusy) { saSubTab = tab; renderSuperAdmin(true); } }
function copyText(txt) { if (navigator.clipboard) navigator.clipboard.writeText(txt); toast("Copied: " + txt); }
function filterSaCards(q) { saQuery = q.toLowerCase().trim(); document.querySelectorAll(".sa-biz-card").forEach(c => { c.style.display = !saQuery || c.dataset.search.includes(saQuery) ? "" : "none"; }); }

async function exportFullBackup() {
  toast("⏳ Preparing full backup...");
  const [b, c, s, z, o, p] = await Promise.all([
    db.from("businesses").select("*"),
    db.from("catalog_items").select("*"),
    db.from("business_spots").select("*"),
    db.from("saved_landmarks").select("*"),
    db.from("orders").select("*"),
    db.from("subscription_packages").select("*")
  ]);
  const dump = { exported_at: new Date().toISOString(), businesses: b.data || [], catalog_items: c.data || [], business_spots: s.data || [], saved_landmarks: z.data || [], orders: o.data || [], subscription_packages: p.data || [] };
  const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = "agizapap_backup_" + new Date().toISOString().slice(0, 10) + ".json";
  a.click(); toast("✅ Backup downloaded!");
}

async function renderSuperAdmin(skipFetch) {
  const root = document.getElementById("tabSuperAdmin"); root.innerHTML = "";
  if (!skipFetch) {
    const [bRes, pRes] = await Promise.all([
      db.from("businesses").select("*").order("created_at", { ascending: false }),
      db.from("subscription_packages").select("*").order("created_at", { ascending: true })
    ]);
    saBusinesses = bRes.data || new Array();
    saPackages = pRes.data || new Array();
  }

  const nav = document.createElement("div"); nav.className = "sub-nav"; nav.style.cssText = "grid-column:1 / -1;grid-template-columns:repeat(3,1fr);margin-bottom:12px;";
  nav.innerHTML = '<button onclick="setSaSub(\'LIST\')" class="tab-btn ' + (saSubTab === "LIST" ? "active" : "") + '">🏢 Merchants (' + saBusinesses.length + ')</button><button onclick="setSaSub(\'ADD\')" class="tab-btn ' + (saSubTab === "ADD" ? "active" : "") + '">➕ Onboard</button><button onclick="setSaSub(\'PKGS\')" class="tab-btn ' + (saSubTab === "PKGS" ? "active" : "") + '">📦 Packages (' + saPackages.length + ')</button>';
  root.appendChild(nav);

  if (saSubTab === "PKGS") { if (typeof renderPackagesSubTab === "function") renderPackagesSubTab(root); return; }

  if (saSubTab === "ADD") {
    const pkgOpts = saPackages.filter(p => p.is_active !== false).map(p => '<option value="' + p.package_id + '">' + p.package_name + ' — ' + (p.billing_plan === "PER_ORDER" ? "KES " + p.rate_kes + "/order" : p.billing_plan === "COMMISSION" ? p.rate_kes + "% fee" : "KES " + Number(p.rate_kes).toLocaleString() + "/mo") + '</option>').join("");
    const ob = elCard("🚀 Onboard New Business");
    ob.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Business Name</label><input id="saBizName" placeholder="e.g. ABC Electricals" /><label class="fld-lbl">Industry Preset</label><select id="saPreset"><option value="FOOD">🍽️ Restaurant / Hotel</option><option value="SALON">💇 Salon / Barber</option><option value="RETAIL">🛒 Retail / Gas / Shop</option><option value="WASH">🚗 Car Wash / Bay</option></select><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">WhatsApp Phone</label><input id="saWaPhone" type="tel" placeholder="0725208020" /></div><div style="flex:1;"><label class="fld-lbl">Meta Phone ID</label><input id="saWaId" placeholder="15419325689..." /></div></div><label class="fld-lbl">Agreed Subscription Package</label><select id="saPkgSelect">' + pkgOpts + '</select><label class="fld-lbl">Initial Owner Title & Phone (PIN auto-generated)</label><input id="saOwnerName" placeholder="Owner Title (e.g. Manager)" /><input id="saOwnerPhone" type="tel" placeholder="Owner Login Phone (07...)" /><button onclick="saCreateBusiness()" id="saCreateBtn" class="btn-primary">Create Merchant & Send PIN</button>');
    root.appendChild(ob); return;
  }

  const sWrap = document.createElement("div"); sWrap.style.cssText = "grid-column:1 / -1;margin-bottom:4px;display:flex;gap:8px;";
  sWrap.innerHTML = '<input id="saSearchInput" type="search" value="' + saQuery + '" oninput="filterSaCards(this.value)" placeholder="Search merchants by name or phone..." style="flex:1;margin-bottom:10px;background:#0e1422;border:1px solid #28354d;" /><button onclick="exportFullBackup()" class="btn-sm" style="height:44px;padding:0 12px;background:#182136;border:1px solid #28354d;color:#38bdf8;white-space:nowrap;">📥 Backup JSON</button>';
  root.appendChild(sWrap);

  saBusinesses.forEach(b => {
    const st = (b.subscription_status || "ACTIVE").toUpperCase(), isSusp = st === "SUSPENDED";
    const badgeStyle = isSusp ? "color:#fca5a5;background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.35);" : "color:#10b981;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.35);";
    const exp = b.subscription_expires_at ? new Date(b.subscription_expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "N/A";
    const pkg = saPackages.find(p => p.package_id === b.package_id);
    const pkgTag = pkg ? '<span class="badge" style="margin-left:6px;">📦 ' + pkg.package_name + '</span>' : '';
    const planLine = b.billing_plan === "PER_ORDER" ? "🎟️ Balance: <b>" + (b.order_credits ?? 0) + " credits</b> (KES " + (b.per_order_fee_kes || 20) + "/order)" : b.billing_plan === "COMMISSION" ? "💼 Wallet: <b>KES " + Number(b.order_credits || 0).toLocaleString() + "</b> (" + (b.commission_pct || 0) + "% fee)" : "📅 Expires: <b>" + exp + "</b> (KES " + Number(b.monthly_fee_kes || 3500).toLocaleString() + "/mo)";
    const fullId = String(b.whatsapp_phone_id || ""), shortId = fullId.length > 6 ? "..." + fullId.slice(-6) : (fullId || "Pending");
    const copyHtml = fullId && !fullId.startsWith("PENDING_") ? '<span onclick="copyText(\'' + fullId + '\')" style="background:#182136;border:1px solid #28354d;padding:2px 7px;border-radius:6px;font-size:11px;color:#94a3b8;cursor:pointer;margin-left:6px;">ID: ' + shortId + ' 📋</span>' : '<span style="color:#64748b;font-size:11px;margin-left:6px;">ID: Pending</span>';
    const encN = encodeURIComponent(b.business_name);
    const card = document.createElement("div"); card.className = "order-card sa-biz-card";
    card.dataset.search = ((b.business_name || "") + " " + (b.whatsapp_display_phone || "") + " " + (b.manager_phone || "")).toLowerCase();
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><b style="font-size:16px;">' + b.business_name + '</b><span style="' + badgeStyle + 'font-size:11px;font-weight:700;padding:3px 9px;border-radius:6px;white-space:nowrap;">' + st + '</span></div><div style="font-size:12px;color:#94a3b8;margin-top:8px;display:flex;align-items:center;flex-wrap:wrap;gap:4px;"><span>📞 ' + (b.whatsapp_display_phone || "-") + '</span>' + copyHtml + pkgTag + '</div><div style="font-size:13px;color:#cbd5e1;margin-top:10px;">' + planLine + '</div><div class="action-row" style="margin-top:14px;"><button onclick="openSaEditModal(\'' + b.business_id + '\')" class="act-btn" style="background:rgba(16,185,129,0.1);color:#10b981;border:1px solid rgba(16,185,129,0.4);">📦 Package / Edit</button><button data-n="' + encN + '" onclick="saTransferOwner(\'' + b.business_id + '\',decodeURIComponent(this.dataset.n))" class="act-btn" style="background:#182136;color:#f8fafc;border:1px solid #28354d;">🔑 Owner</button><button onclick="saToggleSuspend(\'' + b.business_id + '\',' + (!isSusp) + ')" class="act-btn" style="background:' + (isSusp ? "rgba(14,165,233,0.12);color:#38bdf8;border:1px solid rgba(14,165,233,0.4);" : "rgba(239,68,68,0.1);color:#fca5a5;border:1px solid rgba(239,68,68,0.4);") + '">' + (isSusp ? "✓ Activate" : "⊘ Suspend") + '</button></div>';
    root.appendChild(card);
  });
  if (saQuery) filterSaCards(saQuery);
}
