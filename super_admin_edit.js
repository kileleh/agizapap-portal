function openSaEditModal(bizId) {
  const b = saBusinesses.find(x => x.business_id === bizId); if (!b) return;
  const host = document.getElementById("saEditModal");
  const waVal = String(b.whatsapp_phone_id || "").startsWith("PENDING_") ? "" : (b.whatsapp_phone_id || "");
  const pkgOpts = saPackages.map(p => '<option value="' + p.package_id + '"' + (p.package_id === b.package_id ? " selected" : "") + '>' + p.package_name + ' (' + (p.billing_plan === "PER_ORDER" ? "KES " + p.rate_kes + "/order" : p.billing_plan === "COMMISSION" ? p.rate_kes + "%" : "KES " + Number(p.rate_kes).toLocaleString() + "/mo") + ')</option>').join("");
  host.innerHTML = '<div class="card" style="max-width:400px;padding:20px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><h3 style="font-size:16px;font-weight:700;">📦 Assign Package & Edit</h3><button onclick="closeSaEditModal()" class="btn-exit" style="padding:6px 10px;">✕</button></div><input type="hidden" id="editBizId" /><label class="fld-lbl">Business Name</label><input id="editBizName" type="text" /><label class="fld-lbl">Meta Phone Number ID</label><input id="editBizWaId" type="text" placeholder="15419325689..." /><label class="fld-lbl">Agreed Subscription Package</label><select id="editBizPkg">' + pkgOpts + '</select><button onclick="saveSaBusinessEdit()" id="saveEditBizBtn" class="btn-primary">Apply Package & Save</button></div>';
  document.getElementById("editBizId").value = b.business_id;
  document.getElementById("editBizName").value = b.business_name || "";
  document.getElementById("editBizWaId").value = waVal;
  host.classList.remove("hidden");
}

function closeSaEditModal() { document.getElementById("saEditModal").classList.add("hidden"); }

async function saveSaBusinessEdit() {
  if (saBusy) return;
  const id = document.getElementById("editBizId").value, name = document.getElementById("editBizName").value.trim(), waId = document.getElementById("editBizWaId").value.trim();
  const pkgId = document.getElementById("editBizPkg").value;
  if (!name) return toast("Enter business name", true);
  const pkg = saPackages.find(p => p.package_id === pkgId);
  if (!pkg) return toast("⚠️ Select a subscription package", true);
  const patch = { business_name: name, ...buildPayloadFromPackage(pkg) };
  if (waId) patch.whatsapp_phone_id = waId;
  saBusy = true; const btn = document.getElementById("saveEditBizBtn"); if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try {
    const { error } = await db.from("businesses").update(patch).eq("business_id", id);
    if (error) return toast(error.message, true);
    toast("✅ Package assigned!"); closeSaEditModal(); await renderSuperAdmin();
  } finally { saBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Apply Package & Save"; } }
}

function syncPkgForm() {
  const plan = document.getElementById("pkgPlan")?.value || "MONTHLY_RETAINER";
  const rateLbl = document.getElementById("pkgRateLbl"), rateInp = document.getElementById("pkgRate");
  const yrBox = document.getElementById("pkgYrBox"), unitsBox = document.getElementById("pkgUnitsBox"), unitsLbl = document.getElementById("pkgUnitsLbl"), brBox = document.getElementById("pkgBranchBox");
  if (plan === "MONTHLY_RETAINER") {
    rateLbl.textContent = "Monthly Fee (KES)"; if (!rateInp.value) rateInp.value = "3500";
    yrBox.classList.remove("hidden"); unitsBox.classList.remove("hidden"); brBox.classList.remove("hidden"); unitsLbl.textContent = "Starter Free Days";
    const mult = Math.min(12, Math.max(1, Number(document.getElementById("pkgYrMult")?.value) || 10));
    const yrEl = document.getElementById("pkgYrCalc");
    if (yrEl) yrEl.textContent = "= KES " + ((Number(rateInp.value) || 0) * mult).toLocaleString() + " / yr";
  } else if (plan === "PER_ORDER") {
    rateLbl.textContent = "Fee Per Order (KES)"; rateInp.value = rateInp.value === "3500" ? "20" : rateInp.value;
    yrBox.classList.add("hidden"); brBox.classList.add("hidden"); unitsBox.classList.remove("hidden"); unitsLbl.textContent = "Starter Order Credits";
  } else {
    rateLbl.textContent = "Commission Rate (%)"; rateInp.value = rateInp.value === "3500" ? "5" : rateInp.value;
    yrBox.classList.add("hidden"); brBox.classList.add("hidden"); unitsBox.classList.add("hidden");
  }
}

function renderPackagesSubTab(root) {
  const multOpts = Array.from({ length: 12 }, (_, i) => '<option value="' + (i + 1) + '"' + (i + 1 === 10 ? " selected" : "") + '>' + (i + 1) + ' mo' + (i > 0 ? 's' : '') + '</option>').join("");
  const c = elCard("➕ Create Subscription Package");
  c.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Package Name</label><input id="pkgName" placeholder="e.g. Gold Hotel Retainer" /><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Billing Model</label><select id="pkgPlan" onchange="syncPkgForm()"><option value="MONTHLY_RETAINER">Retainer (Mo/Yr)</option><option value="PER_ORDER">Per-Order Credits</option><option value="COMMISSION">% Commission</option></select></div><div style="width:42%;"><label id="pkgRateLbl" class="fld-lbl">Monthly Fee (KES)</label><input id="pkgRate" type="number" value="3500" oninput="syncPkgForm()" /></div></div><div id="pkgYrBox" style="display:flex;gap:8px;align-items:center;margin-bottom:6px;"><div style="flex:1;"><label class="fld-lbl">Yearly Multiplier (1–12)</label><select id="pkgYrMult" onchange="syncPkgForm()">' + multOpts + '</select></div><div id="pkgYrCalc" style="flex:1;padding-top:14px;font-size:13px;font-weight:700;color:#10b981;">= KES 35,000 / yr</div></div><div id="pkgUnitsBox"><label id="pkgUnitsLbl" class="fld-lbl">Starter Free Days</label><input id="pkgUnits" type="number" min="0" value="30" /></div><div id="pkgBranchBox"><label class="fld-lbl">Extra Branch Fee (KES/mo, 0 = Free)</label><input id="pkgBranchFee" type="number" min="0" value="0" placeholder="0" /></div><button onclick="createSaPackage()" class="btn-primary">Save Package</button>');
  root.appendChild(c);

  const listCard = elCard("📦 Available Packages (" + saPackages.length + ")");
  saPackages.forEach(p => {
    const bFee = Number(p.extra_branch_fee_kes || 0);
    const brTag = p.billing_plan !== "MONTHLY_RETAINER" ? " • Shared Branch Pool" : (bFee > 0 ? " • +KES " + bFee.toLocaleString() + "/branch" : " • Branches Free");
    const desc = (p.billing_plan === "PER_ORDER" ? "KES " + p.rate_kes + "/order • " + p.initial_units + " starter credits" : p.billing_plan === "COMMISSION" ? p.rate_kes + "% per order • Owner M-Pesa wallet" : "KES " + Number(p.rate_kes).toLocaleString() + "/mo (KES " + Number(p.annual_fee_kes || p.rate_kes * 10).toLocaleString() + "/yr) • " + p.initial_units + " days") + brTag;
    listCard.appendChild(elRow('<div><b>' + p.package_name + '</b><div style="font-size:12px;color:#38bdf8;margin-top:2px;">' + desc + '</div></div>', '<button onclick="deleteSaPackage(\'' + p.package_id + '\')" class="btn-exit" style="height:32px;">Remove</button>'));
  });
  root.appendChild(listCard);
}

async function createSaPackage() {
  if (saBusy) return;
  const name = document.getElementById("pkgName").value.trim(), plan = document.getElementById("pkgPlan").value;
  const rate = Number(document.getElementById("pkgRate").value) || 0;
  const mult = Math.min(12, Math.max(1, Number(document.getElementById("pkgYrMult")?.value) || 10));
  const annual = plan === "MONTHLY_RETAINER" ? rate * mult : null;
  const units = plan === "COMMISSION" ? 0 : Math.max(0, Number(document.getElementById("pkgUnits")?.value) || 0);
  const branchFee = plan === "MONTHLY_RETAINER" ? Math.max(0, Number(document.getElementById("pkgBranchFee")?.value) || 0) : 0;
  if (!name || rate <= 0) return toast("Enter package name and valid rate", true);
  if (plan === "COMMISSION" && rate > 100) return toast("Commission % cannot exceed 100%", true);
  saBusy = true;
  try {
    const { error } = await db.from("subscription_packages").insert({ package_name: name, billing_plan: plan, rate_kes: rate, annual_fee_kes: annual, initial_units: units, extra_branch_fee_kes: branchFee });
    if (error) return toast(error.message, true);
    toast("✅ Package created!"); await renderSuperAdmin();
  } finally { saBusy = false; }
}

async function deleteSaPackage(id) {
  if (saBusy || !window.confirm("⚠️ Remove this package?")) return;
  saBusy = true;
  try { await db.from("subscription_packages").delete().eq("package_id", id); toast("Removed"); await renderSuperAdmin(); } finally { saBusy = false; }
}
