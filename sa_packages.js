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

  const hdr = document.createElement("div");
  hdr.style.cssText = "grid-column:1 / -1;display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;";
  hdr.innerHTML = '<h3 style="font-size:17px;font-weight:800;color:#f8fafc;">📦 Available Packages (' + saPackages.length + ')</h3><button onclick="toggleNewPkgForm()" class="btn-sm btn-create">+ New Package</button>';
  root.appendChild(hdr);

  saPackages.forEach(p => {
    const plan = p.billing_plan || "MONTHLY_RETAINER";
    const bFee = Number(p.extra_branch_fee_kes || 0);
    const pillStyle = plan === "PER_ORDER"
      ? "background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.35);color:#fbbf24;"
      : plan === "COMMISSION"
      ? "background:rgba(99,102,241,0.16);border:1px solid rgba(99,102,241,0.38);color:#a5b4fc;"
      : "background:rgba(37,99,235,0.16);border:1px solid rgba(59,130,246,0.38);color:#93c5fd;";
    const pillTxt = plan === "PER_ORDER" ? "PREPAID CREDITS" : plan === "COMMISSION" ? "COMMISSION" : "MONTHLY";
    const priceHtml = plan === "PER_ORDER"
      ? '<b style="color:#10b981;font-size:16px;">KES ' + Number(p.rate_kes || 0).toLocaleString() + ' / order</b>'
      : plan === "COMMISSION"
      ? '<b style="color:#10b981;font-size:16px;">' + Number(p.rate_kes || 0) + '% per order</b>'
      : '<b style="color:#10b981;font-size:16px;">KES ' + Number(p.rate_kes || 0).toLocaleString() + ' / mo</b> <span style="color:#94a3b8;font-size:13px;">KES ' + Number(p.annual_fee_kes || p.rate_kes * 10).toLocaleString() + ' / yr</span>';
    const tags = plan === "MONTHLY_RETAINER"
      ? [p.initial_units + " Days", bFee > 0 ? "+KES " + bFee.toLocaleString() + "/branch" : "Branches Free"]
      : plan === "PER_ORDER"
      ? [p.initial_units + " Starter Credits", "Shared Branch Pool"]
      : ["Owner M-Pesa Wallet", "Shared Branch Pool"];
    const tagPills = tags.map(t => '<span style="font-size:11px;font-weight:600;padding:4px 10px;border-radius:99px;background:#0e1422;border:1px solid #28354d;color:#cbd5e1;">' + t + '</span>').join("");

    const card = document.createElement("div"); card.className = "order-card";
    card.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;"><b style="font-size:16px;color:#f8fafc;">' + p.package_name + '</b><span style="font-size:10px;font-weight:800;letter-spacing:0.6px;padding:4px 9px;border-radius:7px;' + pillStyle + '">' + pillTxt + '</span></div><div style="margin-bottom:10px;">' + priceHtml + '</div><div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:14px;">' + tagPills + '</div><div class="action-row"><button onclick="toggleNewPkgForm(\'' + p.package_id + '\')" class="act-btn btn-util" style="height:40px;">✏️ Edit</button><button onclick="deleteSaPackage(\'' + p.package_id + '\')" class="act-btn btn-exit" style="height:40px;">🗑️ Remove</button></div>';
    root.appendChild(card);
  });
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
