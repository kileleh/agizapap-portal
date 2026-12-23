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

function renderPackagesSubTab(root) {
  const c = elCard("➕ Create Subscription Package");
  c.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Package Name</label><input id="pkgName" placeholder="e.g. Gold Hotel Retainer" /><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Billing Model</label><select id="pkgPlan"><option value="MONTHLY_RETAINER">Retainer (Mo/Yr)</option><option value="PER_ORDER">Per-Order Credits</option><option value="COMMISSION">% Commission</option></select></div><div style="width:36%;"><label class="fld-lbl">Main Rate / %</label><input id="pkgRate" type="number" value="3500" /></div></div><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Yearly Fee (Retainer)</label><input id="pkgAnnual" type="number" placeholder="Optional (10x mo)" /></div><div style="flex:1;"><label class="fld-lbl">Starter Days / Credits</label><input id="pkgUnits" type="number" value="30" /></div></div><label class="fld-lbl">Extra Branch Fee (KES, 0 = Free)</label><input id="pkgBranchFee" type="number" min="0" value="0" placeholder="0" /><button onclick="createSaPackage()" class="btn-primary">Save Package</button>');
  root.appendChild(c);

  const listCard = elCard("📦 Available Packages (" + saPackages.length + ")");
  saPackages.forEach(p => {
    const bFee = Number(p.extra_branch_fee_kes || 0);
    const brTag = bFee > 0 ? " • +KES " + bFee.toLocaleString() + "/branch" : " • Branches Free";
    const desc = (p.billing_plan === "PER_ORDER" ? "KES " + p.rate_kes + "/order • Starts w/ " + p.initial_units + " credits" : p.billing_plan === "COMMISSION" ? p.rate_kes + "% per order • Starts w/ KES " + p.initial_units : "KES " + Number(p.rate_kes).toLocaleString() + "/mo • " + p.initial_units + " days") + brTag;
    listCard.appendChild(elRow('<div><b>' + p.package_name + '</b><div style="font-size:12px;color:#38bdf8;margin-top:2px;">' + desc + '</div></div>', '<button onclick="deleteSaPackage(\'' + p.package_id + '\')" class="btn-exit" style="height:32px;">Remove</button>'));
  });
  root.appendChild(listCard);
}

async function createSaPackage() {
  if (saBusy) return;
  const name = document.getElementById("pkgName").value.trim(), plan = document.getElementById("pkgPlan").value;
  const rate = Number(document.getElementById("pkgRate").value) || 0, annual = Number(document.getElementById("pkgAnnual").value) || null, units = Number(document.getElementById("pkgUnits").value) || 0;
  const branchFee = Math.max(0, Number(document.getElementById("pkgBranchFee").value) || 0);
  if (!name || rate <= 0) return toast("Enter package name and rate", true);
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

