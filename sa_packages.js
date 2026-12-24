let showNewPkgForm = false, editingPkgId = null;

function toggleNewPkgForm(pkgId) {
  editingPkgId = pkgId || null;
  showNewPkgForm = pkgId ? true : !showNewPkgForm;
  renderSuperAdmin(true);
  if (showNewPkgForm) syncPkgForm();
}

function syncPkgForm() {
  const plan = document.getElementById("pkgPlan")?.value || "MONTHLY_RETAINER", rateLbl = document.getElementById("pkgRateLbl"), rateInp = document.getElementById("pkgRate");
  const yrBox = document.getElementById("pkgYrBox"), unitsBox = document.getElementById("pkgUnitsBox"), unitsLbl = document.getElementById("pkgUnitsLbl"), brBox = document.getElementById("pkgBranchBox");
  if (!rateLbl || !rateInp) return;
  if (plan === "MONTHLY_RETAINER") {
    rateLbl.textContent = "Monthly Fee (KES)"; if (!rateInp.value) rateInp.value = "3500";
    yrBox.classList.remove("hidden"); unitsBox.classList.remove("hidden"); brBox.classList.remove("hidden"); unitsLbl.textContent = "Starter Free Days";
    const mult = Math.min(12, Math.max(1, Number(document.getElementById("pkgYrMult")?.value) || 10));
    const yrEl = document.getElementById("pkgYrCalc"); if (yrEl) yrEl.textContent = "= KES " + ((Number(rateInp.value) || 0) * mult).toLocaleString() + " / yr";
  } else if (plan === "PER_ORDER") {
    rateLbl.textContent = "Fee Per Order (KES)"; rateInp.value = rateInp.value === "3500" ? "20" : rateInp.value;
    yrBox.classList.add("hidden"); brBox.classList.add("hidden"); unitsBox.classList.remove("hidden"); unitsLbl.textContent = "Starter Order Credits";
  } else {
    rateLbl.textContent = "Commission Rate (%)"; rateInp.value = rateInp.value === "3500" ? "5" : rateInp.value;
    yrBox.classList.add("hidden"); brBox.classList.add("hidden"); unitsBox.classList.add("hidden");
  }
}

function renderPackagesSubTab(root) {
  const editPkg = editingPkgId ? saPackages.find(p => p.package_id === editingPkgId) : null;
  if (showNewPkgForm || !saPackages.length) {
    const curPlan = editPkg?.billing_plan || "MONTHLY_RETAINER";
    const curRate = editPkg ? Number(editPkg.rate_kes || 0) : 3500;
    const curMult = editPkg && curPlan === "MONTHLY_RETAINER" && curRate > 0 ? Math.min(12, Math.max(1, Math.round(Number(editPkg.annual_fee_kes || curRate * 10) / curRate))) : 10;
    const curUnits = editPkg ? Number(editPkg.initial_units || 0) : 30;
    const curBrFee = editPkg ? Number(editPkg.extra_branch_fee_kes || 0) : 0;
    const multOpts = Array.from({ length: 12 }, (_, i) => '<option value="' + (i + 1) + '"' + (i + 1 === curMult ? " selected" : "") + '>' + (i + 1) + ' mo' + (i > 0 ? 's' : '') + '</option>').join("");
    const c = elCard(editPkg ? "✏️ Edit Package" : "➕ Create Package");
    const closeBtn = saPackages.length ? '<button onclick="toggleNewPkgForm()" class="btn-exit" style="height:32px;">✕ Close</button>' : '';
    c.querySelector("h3").outerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><h3 style="font-size:16px;font-weight:700;">' + (editPkg ? "✏️ Edit Package" : "➕ Create New Package") + '</h3>' + closeBtn + '</div>';
    c.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Package Name</label><input id="pkgName" value="' + (editPkg ? String(editPkg.package_name || "").replace(/"/g, "&quot;") : "") + '" placeholder="e.g. Gold Hotel Retainer" /><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Billing Model</label><select id="pkgPlan" onchange="syncPkgForm()"><option value="MONTHLY_RETAINER"' + (curPlan === "MONTHLY_RETAINER" ? " selected" : "") + '>Retainer (Mo/Yr)</option><option value="PER_ORDER"' + (curPlan === "PER_ORDER" ? " selected" : "") + '>Per-Order Credits</option><option value="COMMISSION"' + (curPlan === "COMMISSION" ? " selected" : "") + '>% Commission</option></select></div><div style="width:42%;"><label id="pkgRateLbl" class="fld-lbl">Monthly Fee (KES)</label><input id="pkgRate" type="number" value="' + curRate + '" oninput="syncPkgForm()" /></div></div><div id="pkgYrBox" style="display:flex;gap:8px;align-items:center;margin-bottom:6px;"><div style="flex:1;"><label class="fld-lbl">Yearly Multiplier (1–12)</label><select id="pkgYrMult" onchange="syncPkgForm()">' + multOpts + '</select></div><div id="pkgYrCalc" style="flex:1;padding-top:14px;font-size:13px;font-weight:700;color:#10b981;">= KES ' + (curRate * curMult).toLocaleString() + ' / yr</div></div><div id="pkgUnitsBox"><label id="pkgUnitsLbl" class="fld-lbl">Starter Free Days</label><input id="pkgUnits" type="number" min="0" value="' + curUnits + '" /></div><div id="pkgBranchBox"><label class="fld-lbl">Extra Branch Fee (KES/mo, 0 = Free)</label><input id="pkgBranchFee" type="number" min="0" value="' + curBrFee + '" placeholder="0" /></div><button onclick="saveSaPackage()" class="btn-primary">' + (editPkg ? "Update Package" : "Save Package") + '</button>');
    root.appendChild(c); syncPkgForm(); return;
  }

  const listCard = elCard("📦 Available Packages (" + saPackages.length + ")");
  listCard.querySelector("h3").outerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><h3 style="font-size:16px;font-weight:700;">📦 Available Packages (' + saPackages.length + ')</h3><button onclick="toggleNewPkgForm()" class="btn-sm btn-create">+ New Package</button></div>';
  saPackages.forEach(p => {
    const bFee = Number(p.extra_branch_fee_kes || 0), brTag = p.billing_plan !== "MONTHLY_RETAINER" ? " • Shared Branch Pool" : (bFee > 0 ? " • +KES " + bFee.toLocaleString() + "/branch" : " • Branches Free");
    const desc = (p.billing_plan === "PER_ORDER" ? "KES " + p.rate_kes + "/order • " + p.initial_units + " starter credits" : p.billing_plan === "COMMISSION" ? p.rate_kes + "% per order • Owner M-Pesa wallet" : "KES " + Number(p.rate_kes).toLocaleString() + "/mo (KES " + Number(p.annual_fee_kes || p.rate_kes * 10).toLocaleString() + "/yr) • " + p.initial_units + " days") + brTag;
    const btns = '<div style="display:flex;gap:6px;"><button onclick="toggleNewPkgForm(\'' + p.package_id + '\')" class="btn-sm btn-util" style="height:32px;">✏️ Edit</button><button onclick="deleteSaPackage(\'' + p.package_id + '\')" class="btn-exit" style="height:32px;">Remove</button></div>';
    listCard.appendChild(elRow('<div><b>' + p.package_name + '</b><div style="font-size:12px;color:#38bdf8;margin-top:2px;">' + desc + '</div></div>', btns));
  });
  root.appendChild(listCard);
}

async function saveSaPackage() {
  if (saBusy) return;
  const name = document.getElementById("pkgName").value.trim(), plan = document.getElementById("pkgPlan").value, rate = Number(document.getElementById("pkgRate").value) || 0;
  const mult = Math.min(12, Math.max(1, Number(document.getElementById("pkgYrMult")?.value) || 10)), annual = plan === "MONTHLY_RETAINER" ? rate * mult : null;
  const units = plan === "COMMISSION" ? 0 : Math.max(0, Number(document.getElementById("pkgUnits")?.value) || 0), branchFee = plan === "MONTHLY_RETAINER" ? Math.max(0, Number(document.getElementById("pkgBranchFee")?.value) || 0) : 0;
  if (!name || rate <= 0 || (plan === "COMMISSION" && rate > 100)) return toast("Enter valid package name and rate", true);
  saBusy = true;
  try {
    const payload = { package_name: name, billing_plan: plan, rate_kes: rate, annual_fee_kes: annual, initial_units: units, extra_branch_fee_kes: branchFee };
    const { error } = editingPkgId ? await db.from("subscription_packages").update(payload).eq("package_id", editingPkgId) : await db.from("subscription_packages").insert(payload);
    if (error) return toast(error.message, true);
    showNewPkgForm = false; editingPkgId = null; toast("✅ Package saved!"); await renderSuperAdmin();
  } finally { saBusy = false; }
}

async function deleteSaPackage(id) {
  if (saBusy || !window.confirm("⚠️ Remove this package?")) return;
  saBusy = true;
  try { await db.from("subscription_packages").delete().eq("package_id", id); toast("Removed"); await renderSuperAdmin(); } finally { saBusy = false; }
}
