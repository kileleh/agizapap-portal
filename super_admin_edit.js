function openSaEditModal(bizId) {
  const b = saBusinesses.find(x => x.business_id === bizId); if (!b) return;
  const host = document.getElementById("saEditModal");
  const waVal = String(b.whatsapp_phone_id || "").startsWith("PENDING_") ? "" : (b.whatsapp_phone_id || "");
  const curNoun = b.ui_labels?.catalog_noun || "Menu";
  const curPreset = curNoun === "Services" ? "SALON" : curNoun === "Products" ? "RETAIL" : curNoun === "Packages" ? "WASH" : "FOOD";
  const pkgOpts = '<option value="KEEP">-- Keep Current Plan (' + (b.billing_plan || "ACTIVE") + ') --</option>' + saPackages.map(p => '<option value="' + p.package_id + '"' + (p.package_id === b.package_id ? " selected" : "") + '>' + p.package_name + ' (' + (p.billing_plan === "PER_ORDER" ? "KES " + p.rate_kes + "/order" : p.billing_plan === "COMMISSION" ? p.rate_kes + "%" : "KES " + Number(p.rate_kes).toLocaleString() + "/mo") + ')</option>').join("");
  host.innerHTML = '<div class="card" style="max-width:410px;padding:20px;max-height:88vh;overflow-y:auto;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;"><h3 style="font-size:16px;font-weight:700;">✏️ Edit Business Details</h3><button onclick="closeSaEditModal()" class="btn-exit" style="padding:6px 10px;">✕</button></div><input type="hidden" id="editBizId" /><label class="fld-lbl">Business Name</label><input id="editBizName" type="text" /><label class="fld-lbl">Industry Preset</label><select id="editBizPreset"><option value="FOOD">🍽️ Restaurant / Hotel</option><option value="SALON">💇 Salon / Barber</option><option value="RETAIL">🛒 Retail / Gas / Shop</option><option value="WASH">🚗 Car Wash / Bay</option></select><label style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#0e1422;border:1px solid #28354d;border-radius:12px;margin-bottom:14px;cursor:pointer;font-size:13px;font-weight:600;color:#e2e8f0;"><input type="checkbox" id="editBizSharedWa"' + (b.branch_mode !== "SEPARATE_WA" ? " checked" : "") + ' style="width:18px;height:18px;margin:0;accent-color:#10b981;" /><span>WhatsApp number is shared with branches</span></label><div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">WhatsApp Phone</label><input id="editBizWaPhone" type="tel" placeholder="0725208020" /></div><div style="flex:1;"><label class="fld-lbl">Meta Phone ID</label><input id="editBizWaId" type="text" placeholder="15419325689..." /></div></div><label class="fld-lbl">Subscription Package</label><select id="editBizPkg">' + pkgOpts + '</select><button onclick="saveSaBusinessEdit()" id="saveEditBizBtn" class="btn-primary">Save Business Changes</button></div>';
  document.getElementById("editBizId").value = b.business_id;
  document.getElementById("editBizName").value = b.business_name || "";
  document.getElementById("editBizPreset").value = curPreset;
  document.getElementById("editBizWaPhone").value = b.whatsapp_display_phone || "";
  document.getElementById("editBizWaId").value = waVal;
  host.classList.remove("hidden");
}

function closeSaEditModal() { document.getElementById("saEditModal").classList.add("hidden"); }

async function saveSaBusinessEdit() {
  if (saBusy) return;
  const id = document.getElementById("editBizId").value, name = document.getElementById("editBizName").value.trim();
  const waId = document.getElementById("editBizWaId").value.trim(), waPhone = normalizeKePhone(document.getElementById("editBizWaPhone").value);
  const pkgId = document.getElementById("editBizPkg").value, branchMode = document.getElementById("editBizSharedWa")?.checked ? "SHARED_WA" : "SEPARATE_WA";
  if (!name || !waPhone) return toast("⚠️ Enter business name and valid Kenyan WhatsApp phone", true);
  const presets = { FOOD: { catalog_noun: "Menu", order_noun: "Orders", resource_noun: "Table", onsite_label: "Dine-In", prep_action_label: "Start Cooking", complete_onsite_label: "Served & Complete" }, SALON: { catalog_noun: "Services", order_noun: "Bookings", resource_noun: "Chair", onsite_label: "In-Shop", prep_action_label: "Start Service", complete_onsite_label: "Finish Session" }, RETAIL: { catalog_noun: "Products", order_noun: "Orders", resource_noun: "Counter", onsite_label: "In-Store", prep_action_label: "Pack Order", complete_onsite_label: "Handed Over" }, WASH: { catalog_noun: "Packages", order_noun: "Jobs", resource_noun: "Wash Bay", onsite_label: "On-Site", prep_action_label: "Start Wash", complete_onsite_label: "Wash Complete" } };
  const patch = { business_name: name, whatsapp_display_phone: waPhone, branch_mode: branchMode, ui_labels: presets[document.getElementById("editBizPreset").value] || presets.FOOD };
  if (waId) patch.whatsapp_phone_id = waId;
  if (pkgId !== "KEEP") { const pkg = saPackages.find(p => p.package_id === pkgId); if (pkg) Object.assign(patch, buildPayloadFromPackage(pkg)); }
  saBusy = true; const btn = document.getElementById("saveEditBizBtn"); if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try {
    const { error } = await db.from("businesses").update(patch).eq("business_id", id);
    if (error) return toast(error.message, true);
    toast("✅ Business details updated!"); closeSaEditModal(); await renderSuperAdmin();
  } finally { saBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Save Business Changes"; } }
}
