window._teamSub = window._teamSub || "MEMBERS";

function appendTeamAndRolesCards(frag, staffList, rolesList) {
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
  pinCard.innerHTML += '<div style="display:flex;gap:8px;"><input id="myNewPin" type="password" inputmode="numeric" maxlength="6" placeholder="New 4–6 Digit PIN" style="margin:0;flex:1;" /><button type="button" onclick="updateOwnPin()" class="btn-sm btn-create" style="height:44px;padding:0 18px;">Update</button></div>';
  frag.appendChild(pinCard);

  if (window._teamSub === "ROLES") {
    const rc = elCard("🏷️ Custom Staff Roles (" + rolesList.length + ")");
    const addR = document.createElement("button");
    addR.type = "button";
    addR.className = "btn-sm btn-create";
    addR.style.cssText = "margin-bottom:10px;width:100%;";
    addR.textContent = "+ Create Custom Role";
    addR.onclick = () => { if (typeof openRoleModal === "function") openRoleModal(); };
    rc.appendChild(addR);
    rolesList.forEach(r => {
      const pKeys = Object.keys(r.permissions || {}).filter(k => r.permissions[k]);
      const left = '<b>' + r.role_name + '</b><div style="font-size:11px;color:var(--sub);margin-top:2px;">' + (pKeys.length ? pKeys.join(", ") : "View only") + '</div>';
      const right = '<button type="button" onclick="deleteCustomRole(\'' + r.role_id + '\')" class="btn-sm btn-danger">Delete</button>';
      rc.appendChild(elRow(left, right));
    });
    frag.appendChild(rc);
    return;
  }

  const tc = document.createElement("div");
  tc.className = "order-card";
  tc.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;"><h3 style="font-size:16px;font-weight:700;">👥 Team Members (' + staffList.length + ')</h3><button type="button" onclick="if(typeof openAddStaffModal===\'function\')openAddStaffModal()" class="btn-sm btn-create">+ Add Member</button></div>';
  staffList.forEach(s => {
    const rName = s.business_roles?.role_name || s.role;
    const devLine = s.allowed_device_id ? '<div style="font-size:11px;color:#38bdf8;margin-top:2px;">📱 Device Locked (' + s.allowed_device_id + ')</div>' : '';
    const left = '<b>' + (s.full_name || s.phone) + '</b> <span class="badge">' + rName + '</span><div style="font-size:11.5px;color:var(--sub);margin-top:3px;">' + s.phone + ' • PIN: ' + (s.staff_pin || "****") + '</div>' + devLine;
    let right = "";
    if (s.role !== "OWNER") {
      right = '<div style="display:flex;flex-direction:column;gap:5px;align-items:flex-end;">' +
        (s.allowed_device_id ? '<button type="button" onclick="resetStaffDevice(\'' + s.staff_id + '\')" class="btn-sm btn-nav">📱 Unlock</button>' : '') +
        '<div style="display:flex;gap:5px;"><button type="button" onclick="resetStaffPin(\'' + s.staff_id + '\')" class="btn-sm btn-nav">🔑 PIN</button><button type="button" onclick="toggleStaffActive(\'' + s.staff_id + '\',' + (!s.is_active) + ')" class="btn-sm ' + (s.is_active ? 'btn-nav' : 'btn-danger') + '">' + (s.is_active ? 'Active' : 'Off') + '</button></div></div>';
    }
    tc.appendChild(elRow(left, right));
  });
  frag.appendChild(tc);
}
