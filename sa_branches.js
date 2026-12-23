async function openSaBranchesModal(bizId) {
  const b = saBusinesses.find(x => x.business_id === bizId); if (!b) return;
  const host = document.getElementById("saEditModal");
  if (b.branch_mode === "SEPARATE_WA") {
    const subs = saBusinesses.filter(x => x.parent_business_id === bizId);
    const rows = subs.map(s => '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid #1f293d;font-size:13px;"><div><b>' + s.business_name + '</b><div style="font-size:11px;color:#94a3b8;">+' + (s.whatsapp_display_phone || "-") + ' • ID: ' + (s.whatsapp_phone_id || "Pending") + '</div></div><span class="badge">' + (s.subscription_status || "ACTIVE") + '</span></div>').join("") || '<p style="font-size:12px;color:#64748b;margin:8px 0;">No separate-WhatsApp branches added yet.</p>';
    host.innerHTML = '<div class="card" style="max-width:420px;padding:20px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><h3 style="font-size:16px;font-weight:700;">🔗 Branches: ' + b.business_name + ' (' + subs.length + ')</h3><button onclick="closeSaEditModal()" class="btn-exit" style="padding:6px 10px;">✕</button></div><label class="fld-lbl">New Branch Name</label><input id="saSubBranchName" placeholder="e.g. ' + b.business_name + ' - Kimulot" /><div style="display:flex;gap:8px;"><input id="saSubWaPhone" type="tel" placeholder="Branch WA Phone" style="flex:1;" /><input id="saSubWaId" placeholder="Meta Phone ID" style="flex:1;" /></div><button onclick="createSeparateWaBranch(\'' + bizId + '\')" class="btn-primary">➕ Add Linked Branch</button><div style="margin-top:12px;">' + rows + '</div></div>';
    host.classList.remove("hidden"); return;
  }
  const { data } = await db.from("business_branches").select("*").eq("business_id", bizId).order("created_at");
  const list = data || new Array();
  const rows = list.map(br => '<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid #1f293d;font-size:13px;"><div><b>' + br.branch_name + '</b><div style="font-size:11px;color:#94a3b8;">' + (br.branch_lat ? "📍 GPS Pinned" : "⚠️ Owner to pin GPS") + '</div></div><button onclick="saDeleteSharedBranch(\'' + bizId + '\',\'' + br.branch_id + '\')" class="btn-exit" style="height:28px;">Remove</button></div>').join("") || '<p style="font-size:12px;color:#64748b;margin:8px 0;">No shared-WhatsApp branches added yet.</p>';
  host.innerHTML = '<div class="card" style="max-width:420px;padding:20px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><h3 style="font-size:16px;font-weight:700;">🏢 Shared-WA Branches: ' + b.business_name + ' (' + list.length + ')</h3><button onclick="closeSaEditModal()" class="btn-exit" style="padding:6px 10px;">✕</button></div><div style="display:flex;gap:8px;"><input id="saSharedBrName" placeholder="Branch Name (e.g. Kimulot)" style="flex:1;margin:0;" /><button onclick="saAddSharedBranch(\'' + bizId + '\')" class="btn-primary" style="width:32%;height:46px;">Add</button></div><div style="margin-top:12px;">' + rows + '</div></div>';
  host.classList.remove("hidden");
}

async function saAddSharedBranch(bizId) {
  const b = saBusinesses.find(x => x.business_id === bizId), name = document.getElementById("saSharedBrName").value.trim();
  if (!b || !name) return toast("Enter branch name", true);
  const { error } = await db.from("business_branches").insert({ business_id: bizId, branch_name: name, max_delivery_km: Number(b.max_delivery_km || 10), delivery_bands: b.delivery_bands || new Array() });
  if (error) return toast(error.message, true);
  toast("✅ Branch added!"); await renderSuperAdmin(); openSaBranchesModal(bizId);
}

async function saDeleteSharedBranch(bizId, branchId) {
  await db.from("business_branches").delete().eq("branch_id", branchId);
  toast("Branch removed"); await renderSuperAdmin(); openSaBranchesModal(bizId);
}

async function createSeparateWaBranch(parentId) {
  const p = saBusinesses.find(x => x.business_id === parentId); if (!p) return;
  const name = document.getElementById("saSubBranchName").value.trim(), waPhone = normalizeKePhone(document.getElementById("saSubWaPhone").value), waId = document.getElementById("saSubWaId").value.trim();
  if (!name || !waPhone) return toast("Enter branch name and valid WhatsApp phone", true);
  const { error } = await db.from("businesses").insert({ business_name: name, branch_mode: "SEPARATE_WA", parent_business_id: parentId, whatsapp_display_phone: waPhone, support_phone: p.support_phone, manager_phone: p.manager_phone, whatsapp_phone_id: waId || ("PENDING_" + Date.now()), ui_labels: p.ui_labels, is_open_now: true, package_id: p.package_id, billing_plan: p.billing_plan, subscription_status: p.subscription_status, subscription_expires_at: p.subscription_expires_at, monthly_fee_kes: 0, per_order_fee_kes: p.per_order_fee_kes, commission_pct: p.commission_pct });
  if (error) return toast(error.message, true);
  toast("✅ Linked branch created!"); await renderSuperAdmin(); openSaBranchesModal(parentId);
}
