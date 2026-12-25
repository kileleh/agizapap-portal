function appendRolesCard(frag, rolesList) {
  const rc = document.createElement("div"); rc.className = "order-card";
  const rBtn = window.showAddRole ? '<button type="button" onclick="toggleAddRoleForm()" style="' + CLOSE_BTN + '">✕ Close</button>' : '<button type="button" onclick="toggleAddRoleForm()" class="btn-sm btn-create" style="height:36px;padding:0 14px;">+ New Role</button>';
  rc.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h3 style="font-size:16px;font-weight:700;">🏷️ Custom Roles (' + rolesList.length + ')</h3>' + rBtn + '</div>';
  if (window.showAddRole) {
    const boxes = [["can_manage_menu", "Manage Menu & Zones"], ["can_collect_cash", "Confirm Cash / Counter Pay"], ["can_prep_orders", "Prepare & Mark Orders Ready"], ["can_dispatch_release", "Verify Handover PIN & Release"], ["can_assign_riders", "Dispatch & Assign Riders"]].map(([k, t]) => '<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:8px;"><input type="checkbox" class="rl-perm" value="' + k + '" style="width:17px;height:17px;margin:0;" /> ' + t + '</label>').join("");
    const form = document.createElement("div"); form.style.cssText = "padding:12px;margin-bottom:12px;border-radius:12px;background:var(--inp);border:1px solid var(--ibdr);";
    form.innerHTML = '<label class="fld-lbl">Role Name</label><input id="rlName" type="text" placeholder="e.g. Cashier & Kitchen" /><label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:10px;"><input id="rlIsRider" type="checkbox" style="width:17px;height:17px;margin:0;" /> Delivery Rider Role</label>' + boxes + '<button id="saveRoleBtn" type="button" onclick="saveNewCustomRole()" class="btn-primary">Save Role</button>';
    rc.appendChild(form);
  }
  rolesList.forEach(r => {
    const pKeys = Object.keys(r.permissions || {}).filter(k => r.permissions[k]);
    rc.appendChild(elRow('<b>' + r.role_name + '</b>' + (r.is_rider ? ' <span class="badge">RIDER</span>' : '') + '<div style="font-size:11px;color:var(--sub);margin-top:2px;">' + (pKeys.length ? pKeys.join(", ") : "View only") + '</div>', '<button type="button" onclick="deleteCustomRole(\'' + r.role_id + '\')" class="btn-sm btn-danger">Delete</button>'));
  });
  frag.appendChild(rc);
}

async function saveNewCustomRole() {
  if (window.togglingBusy) return;
  const name = (document.getElementById("rlName")?.value || "").trim();
  if (!name) return toast("⚠️ Enter role name", true);
  const perms = {}; document.querySelectorAll(".rl-perm:checked").forEach(cb => { perms[cb.value] = true; });
  const btn = document.getElementById("saveRoleBtn"); window.togglingBusy = true;
  if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try {
    const { error } = await db.from("business_roles").insert({ business_id: biz.business_id, role_name: name, is_rider: !!document.getElementById("rlIsRider")?.checked, permissions: perms });
    if (error) return toast(error.message, true);
    window.showAddRole = false; toast("✅ Role created!"); await renderSettingsTab(true);
  } finally { window.togglingBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Save Role"; } }
}

async function deleteCustomRole(roleId) {
  if (window.togglingBusy || !window.confirm("⚠️ Delete this custom role?")) return;
  window.togglingBusy = true;
  try { const { error } = await db.from("business_roles").delete().eq("role_id", roleId); if (error) return toast(error.message, true); toast("Role removed"); await renderSettingsTab(true); } finally { window.togglingBusy = false; }
}
