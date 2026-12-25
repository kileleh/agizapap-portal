window.store = window.store || _store;
window._teamSub = window._teamSub || "MEMBERS";
window.showAddStaff = window.showAddStaff || false;
window.showAddRole = window.showAddRole || false;
window.cachedStaff = window.cachedStaff || [];
window.cachedBizRoles = window.cachedBizRoles || [];
window.notifyUserEvent = window.notifyUserEvent || async function(ev, phone, name, role, bizName, pin) {
  if (typeof fireUserAlert === "function") await fireUserAlert(ev, null, { phone, full_name: name, role_label: role, business_name: bizName, pin });
};

function toggleAddRoleForm() { window.showAddRole = !window.showAddRole; renderSettingsTab(true); }
function toggleAddStaffForm() { window.showAddStaff = !window.showAddStaff; renderSettingsTab(true); }

function appendTeamAndRolesCards(frag, staffList, rolesList) {
  window.cachedStaff = staffList || [];
  window.cachedBizRoles = rolesList || [];

  const subNav = document.createElement("div");
  subNav.className = "sub-nav";
  subNav.style.gridTemplateColumns = "1fr 1fr";
  [["MEMBERS", "👥 Team (" + staffList.length + ")"], ["ROLES", "🏷️ Roles (" + rolesList.length + ")"]].forEach(([id, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab-btn" + (window._teamSub === id ? " active" : "");
    b.textContent = label;
    b.onclick = () => { window._teamSub = id; renderSettingsTab(true); };
    subNav.appendChild(b);
  });
  frag.appendChild(subNav);

  const pinCard = elCard("🔐 My Security (Change PIN)");
  pinCard.innerHTML += '<div style="display:flex;gap:8px;"><input id="myNewPin" type="password" inputmode="numeric" maxlength="6" placeholder="New 4–6 Digit PIN" style="margin:0;flex:1;" /><button type="button" onclick="changeMyPin()" class="btn-sm btn-create" style="height:44px;padding:0 18px;">Update</button></div>';
  frag.appendChild(pinCard);

  if (window._teamSub === "ROLES") {
    const rc = document.createElement("div");
    rc.className = "order-card";
    rc.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h3 style="font-size:16px;font-weight:700;">🏷️ Custom Roles (' + rolesList.length + ')</h3><button type="button" onclick="toggleAddRoleForm()" class="' + (window.showAddRole ? "btn-exit" : "btn-sm btn-create") + '" style="height:36px;padding:0 14px;">' + (window.showAddRole ? "✕ Close" : "+ New Role") + '</button></div>';
    if (window.showAddRole) {
      const permBoxes = [
        ["can_manage_menu", "Manage Menu & Zones"],
        ["can_collect_cash", "Confirm Cash / Counter Pay"],
        ["can_prep_orders", "Prepare & Mark Orders Ready"],
        ["can_dispatch_release", "Verify Handover PIN & Release"],
        ["can_assign_riders", "Dispatch & Assign Riders"]
      ].map(([k, lblTxt]) => '<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:8px;"><input type="checkbox" class="rl-perm" value="' + k + '" style="width:17px;height:17px;margin:0;" /> ' + lblTxt + '</label>').join("");
      const form = document.createElement("div");
      form.style.cssText = "padding:12px;margin-bottom:12px;border-radius:12px;background:var(--inp);border:1px solid var(--ibdr);";
      form.innerHTML = '<label class="fld-lbl">Role Name</label><input id="rlName" type="text" placeholder="e.g. Cashier & Kitchen" /><label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:10px;"><input id="rlIsRider" type="checkbox" style="width:17px;height:17px;margin:0;" /> Delivery Rider Role</label>' + permBoxes + '<button id="saveRoleBtn" type="button" onclick="saveNewCustomRole()" class="btn-primary">Save Role</button>';
      rc.appendChild(form);
    }
    rolesList.forEach(r => {
      const pKeys = Object.keys(r.permissions || {}).filter(k => r.permissions[k]);
      const left = '<b>' + r.role_name + '</b>' + (r.is_rider ? ' <span class="badge">RIDER</span>' : '') + '<div style="font-size:11px;color:var(--sub);margin-top:2px;">' + (pKeys.length ? pKeys.join(", ") : "View only") + '</div>';
      const right = '<button type="button" onclick="deleteCustomRole(\'' + r.role_id + '\')" class="btn-sm btn-danger">Delete</button>';
      rc.appendChild(elRow(left, right));
    });
    frag.appendChild(rc);
    return;
  }

  const tc = document.createElement("div");
  tc.className = "order-card";
  tc.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h3 style="font-size:16px;font-weight:700;">👥 Team Members (' + staffList.length + ')</h3><button type="button" onclick="toggleAddStaffForm()" class="' + (window.showAddStaff ? "btn-exit" : "btn-sm btn-create") + '" style="height:36px;padding:0 14px;">' + (window.showAddStaff ? "✕ Close" : "+ Add Member") + '</button></div>';
  if (window.showAddStaff) {
    const roleOpts = '<option value="STAFF">General Staff</option><option value="RIDER">Delivery Rider</option>' + rolesList.map(r => '<option value="CUSTOM:' + r.role_id + '">' + r.role_name + '</option>').join("");
    const form = document.createElement("div");
    form.style.cssText = "padding:12px;margin-bottom:12px;border-radius:12px;background:var(--inp);border:1px solid var(--ibdr);";
    form.innerHTML = '<label class="fld-lbl">Full Name</label><input id="stName" type="text" placeholder="e.g. Jane Chepkoech" /><label class="fld-lbl">Kenyan Phone Number</label><input id="stPhone" type="tel" placeholder="07..., 01..., or +254..." /><label class="fld-lbl">Role</label><select id="stRole">' + roleOpts + '</select><button type="button" onclick="addStaffMember()" class="btn-primary">Save & Send PIN</button>';
    tc.appendChild(form);
  }
  staffList.forEach(s => {
    const customRole = s.custom_role_id ? rolesList.find(r => r.role_id === s.custom_role_id) : null;
    const rName = customRole ? customRole.role_name : s.role;
    const devLine = s.allowed_device_id ? '<div style="font-size:11px;color:#38bdf8;margin-top:2px;">📱 Device Locked (' + s.allowed_device_id + ')</div>' : '';
    const left = '<b>' + (s.full_name || s.phone) + '</b> <span class="badge">' + rName + '</span><div style="font-size:11.5px;color:var(--sub);margin-top:3px;">' + s.phone + ' • PIN: ' + (s.staff_pin || "****") + '</div>' + devLine;
    let right = "";
    if (s.role !== "OWNER") {
      right = '<div style="display:flex;flex-direction:column;gap:5px;align-items:flex-end;">' +
        (s.allowed_device_id ? '<button type="button" onclick="resetStaffDevice(\'' + s.phone + '\')" class="btn-sm btn-nav">📱 Unlock</button>' : '') +
        '<div style="display:flex;gap:5px;"><button type="button" onclick="resetStaffPin(\'' + s.phone + '\')" class="btn-sm btn-nav">🔑 PIN</button><button type="button" onclick="toggleStaffActive(\'' + s.phone + '\',' + (!s.is_active) + ')" class="btn-sm ' + (s.is_active ? 'btn-nav' : 'btn-danger') + '">' + (s.is_active ? 'Active' : 'Off') + '</button></div></div>';
    }
    tc.appendChild(elRow(left, right));
  });
  frag.appendChild(tc);
}

async function saveNewCustomRole() {
  if (window.togglingBusy) return;
  const name = (document.getElementById("rlName")?.value || "").trim();
  if (!name) return toast("⚠️ Enter role name", true);
  const isRider = !!document.getElementById("rlIsRider")?.checked;
  const perms = {};
  document.querySelectorAll(".rl-perm:checked").forEach(cb => { perms[cb.value] = true; });
  const btn = document.getElementById("saveRoleBtn");
  window.togglingBusy = true;
  if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try {
    const { error } = await db.from("business_roles").insert({ business_id: biz.business_id, role_name: name, is_rider: isRider, permissions: perms });
    if (error) return toast(error.message, true);
    window.showAddRole = false;
    toast("✅ Role created!");
    await renderSettingsTab(true);
  } finally {
    window.togglingBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = "Save Role"; }
  }
}

async function deleteCustomRole(roleId) {
  if (window.togglingBusy || !window.confirm("⚠️ Delete this custom role?")) return;
  window.togglingBusy = true;
  try {
    const { error } = await db.from("business_roles").delete().eq("role_id", roleId);
    if (error) return toast(error.message, true);
    toast("Role removed");
    await renderSettingsTab(true);
  } finally { window.togglingBusy = false; }
}
