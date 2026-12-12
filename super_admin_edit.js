function openSaEditModal(bizId) {
  const b = saBusinesses.find(x => x.business_id === bizId); if (!b) return;
  const host = document.getElementById("saEditModal");
  const waVal = String(b.whatsapp_phone_id || "").startsWith("PENDING_") ? "" : (b.whatsapp_phone_id || "");
  host.innerHTML = '<div class="card" style="max-width:400px;padding:20px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><h3 style="font-size:16px;font-weight:700;">✏️ Edit Merchant</h3><button onclick="closeSaEditModal()" class="btn-exit" style="padding:6px 10px;">✕</button></div><input type="hidden" id="editBizId" /><label class="fld-lbl">Business Name</label><input id="editBizName" type="text" /><label class="fld-lbl">Meta Phone Number ID</label><input id="editBizWaId" type="text" placeholder="15419325689..." /><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Billing Plan</label><select id="editBizPlan" onchange="updateEditPlanLabels()"><option value="MONTHLY_RETAINER">Retainer (Mo/Yr)</option><option value="PER_ORDER">Per-Order Credits</option><option value="COMMISSION">% Commission</option></select></div><div style="width:38%;"><label id="editRateLbl" class="fld-lbl">Monthly Fee</label><input id="editBizRate" type="number" /></div></div><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Credits / Wallet (KES)</label><input id="editBizCredits" type="number" /></div><div style="flex:1;"><label class="fld-lbl">Add Retainer Days</label><input id="editBizAddDays" type="number" value="0" /></div></div><button onclick="saveSaBusinessEdit()" id="saveEditBizBtn" class="btn-primary">Save Merchant Changes</button></div>';
  document.getElementById("editBizId").value = b.business_id;
  document.getElementById("editBizName").value = b.business_name || "";
  document.getElementById("editBizWaId").value = waVal;
  document.getElementById("editBizPlan").value = b.billing_plan || "MONTHLY_RETAINER";
  document.getElementById("editBizCredits").value = Number(b.order_credits || 0);
  updateEditPlanLabels(b);
  host.classList.remove("hidden");
}

function closeSaEditModal() { document.getElementById("saEditModal").classList.add("hidden"); }

function updateEditPlanLabels(b) {
  const p = document.getElementById("editBizPlan").value, lblEl = document.getElementById("editRateLbl"), rateEl = document.getElementById("editBizRate");
  if (p === "PER_ORDER") { lblEl.textContent = "KES / Order"; if (b) rateEl.value = b.per_order_fee_kes || 20; }
  else if (p === "COMMISSION") { lblEl.textContent = "Commission %"; if (b) rateEl.value = b.commission_pct || 5; }
  else { lblEl.textContent = "Monthly Fee"; if (b) rateEl.value = b.monthly_fee_kes || 3500; }
}

async function saveSaBusinessEdit() {
  if (saBusy) return;
  const id = document.getElementById("editBizId").value, name = document.getElementById("editBizName").value.trim(), waId = document.getElementById("editBizWaId").value.trim();
  const plan = document.getElementById("editBizPlan").value, rate = Number(document.getElementById("editBizRate").value) || 0;
  const credits = Number(document.getElementById("editBizCredits").value) || 0, addDays = Number(document.getElementById("editBizAddDays").value) || 0;
  if (!name) return toast("Enter business name", true);
  const b = saBusinesses.find(x => x.business_id === id);
  const patch = { business_name: name, billing_plan: plan, order_credits: credits, subscription_status: "ACTIVE" };
  if (waId) patch.whatsapp_phone_id = waId;
  if (plan === "PER_ORDER") patch.per_order_fee_kes = rate || 20;
  else if (plan === "COMMISSION") patch.commission_pct = rate || 5;
  else patch.monthly_fee_kes = rate || 3500;
  if (addDays > 0) {
    const base = b && b.subscription_expires_at && new Date(b.subscription_expires_at) > new Date() ? new Date(b.subscription_expires_at).getTime() : Date.now();
    patch.subscription_expires_at = new Date(base + addDays * 86400000).toISOString();
  }
  saBusy = true; const btn = document.getElementById("saveEditBizBtn"); if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try {
    const { error } = await db.from("businesses").update(patch).eq("business_id", id);
    if (error) return toast(error.message, true);
    toast("✅ Merchant updated!"); closeSaEditModal(); await renderSuperAdmin();
  } finally { saBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Save Merchant Changes"; } }
}
