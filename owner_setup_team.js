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
const CLOSE_BTN = "background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.38);color:#fca5a5;border-radius:10px;height:36px;padding:0 14px;font-size:12.5px;font-weight:700;cursor:pointer;";
function fmtPhone(p) { const d = String(p || "").replace(/\D/g, ""); return d.length === 12 ? "+" + d.slice(0, 3) + " " + d.slice(3, 6) + " " + d.slice(6, 9) + " " + d.slice(9) : "+" + d; }
function getIni(n) { const p = String(n || "ST").trim().split(/\s+/); return ((p[0]?.[0] || "") + (p[1]?.[0] || p[0]?.[1] || "")).toUpperCase() || "ST"; }

function appendTeamAndRolesCards(frag, staffList, rolesList) {
  const visibleStaff = (staffList || []).filter(s => s.role !== "SUPER_ADMIN");
  window.cachedStaff = visibleStaff;
  window.cachedBizRoles = rolesList || [];
  const subNav = document.createElement("div"); subNav.className = "sub-nav"; subNav.style.gridTemplateColumns = "1fr 1fr";
  [["MEMBERS", "👥 Team (" + visibleStaff.length + ")"], ["ROLES", "🏷️ Roles (" + rolesList.length + ")"]].forEach(([id, label]) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "tab-btn" + (window._teamSub === id ? " active" : ""); b.textContent = label;
    b.onclick = () => { window._teamSub = id; renderSettingsTab(true); }; subNav.appendChild(b);
  });
  frag.appendChild(subNav);

  const pinCard = elCard("🔐 My Security (Change PIN)");
  pinCard.innerHTML += '<div style="display:flex;gap:8px;"><input id="myNewPin" type="password" inputmode="numeric" maxlength="6" placeholder="New 4–6 Digit PIN" style="margin:0;flex:1;" /><button type="button" onclick="changeMyPin()" class="btn-sm btn-create" style="height:44px;padding:0 18px;">Update</button></div>';
  frag.appendChild(pinCard);

  if (window._teamSub === "ROLES") { if (typeof appendRolesCard === "function") appendRolesCard(frag, rolesList); return; }

  const tc = document.createElement("div"); tc.className = "order-card";
  const mBtn = window.showAddStaff ? '<button type="button" onclick="toggleAddStaffForm()" style="' + CLOSE_BTN + '">✕ Close</button>' : '<button type="button" onclick="toggleAddStaffForm()" class="btn-sm" style="background:#10b981;border:none;color:#fff;height:36px;padding:0 14px;font-weight:800;">+ Add Member</button>';
  tc.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><h3 style="font-size:16px;font-weight:800;display:flex;align-items:center;gap:8px;"><span style="color:#10b981;">👥</span> Team Members (' + visibleStaff.length + ')</h3>' + mBtn + '</div>';
  if (window.showAddStaff) {
    const form = document.createElement("div"); form.style.cssText = "padding:12px;margin-bottom:12px;border-radius:12px;background:var(--inp);border:1px solid var(--ibdr);";
    if (!rolesList.length) {
      form.innerHTML = '<p style="font-size:13px;color:var(--sub);margin-bottom:10px;">Create at least one role under the <b>Roles</b> tab before adding team members.</p><button type="button" onclick="window._teamSub=\'ROLES\';window.showAddRole=true;renderSettingsTab(true)" class="btn-primary">+ Create First Role</button>';
    } else {
      const roleBoxes = rolesList.map(r => '<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:8px;cursor:pointer;"><input type="checkbox" class="st-role-cb" value="' + r.role_id + '" style="width:17px;height:17px;margin:0;" /> <span>' + r.role_name + '</span></label>').join("");
      form.innerHTML = '<label class="fld-lbl">Full Name</label><input id="stName" type="text" placeholder="e.g. John Doe" /><label class="fld-lbl">Kenyan Phone Number</label><input id="stPhone" type="tel" placeholder="e.g. 0712 345 678" /><label class="fld-lbl">Assign Roles (Select one or more)</label><div style="margin-bottom:12px;">' + roleBoxes + '</div><button type="button" onclick="addStaffMember()" class="btn-primary">Save & Send PIN</button>';
    }
    tc.appendChild(form);
  }
  visibleStaff.forEach(s => {
    const ids = Array.isArray(s.custom_role_ids) && s.custom_role_ids.length ? s.custom_role_ids : (s.custom_role_id ? [s.custom_role_id] : []);
    const matched = ids.map(id => rolesList.find(r => r.role_id === id)?.role_name).filter(Boolean);
    const roleLabels = matched.length ? matched : [s.role];
    const isOwn = s.role === "OWNER";
    const avSty = isOwn ? "background:rgba(16,185,129,0.18);color:#6ee7b7;" : "background:rgba(59,130,246,0.18);color:#93c5fd;";
    const bdgSty = avSty + "border:1px solid " + (isOwn ? "rgba(16,185,129,0.35)" : "rgba(59,130,246,0.35)") + ";";
    const badgesHtml = roleLabels.map(lbl => '<span style="padding:2px 8px;border-radius:6px;font-size:10.5px;font-weight:800;' + bdgSty + '">' + String(lbl).toUpperCase() + '</span>').join("");
    const devBdg = s.allowed_device_id ? '<div style="margin-top:8px;"><span style="display:inline-flex;align-items:center;gap:5px;padding:4px 9px;border-radius:8px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);color:#fbbf24;font-size:11px;font-weight:700;">📱 Device Locked • ' + s.allowed_device_id + '</span></div>' : '';
    const row = document.createElement("div"); row.style.cssText = "padding:14px 0;border-top:1px solid var(--bdr);display:flex;flex-direction:column;gap:10px;";
    row.innerHTML = '<div style="display:flex;align-items:center;gap:12px;"><div style="width:42px;height:42px;border-radius:50%;' + avSty + 'display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800;flex-shrink:0;">' + getIni(s.full_name || s.phone) + '</div><div style="min-width:0;flex:1;"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;"><b style="font-size:14.5px;color:var(--txt);">' + (s.full_name || s.phone) + '</b>' + badgesHtml + '</div><div style="font-size:12px;color:var(--sub);margin-top:4px;">' + fmtPhone(s.phone) + ' • PIN: ••••</div>' + devBdg + '</div></div>';
    let acts = "";
    if (s.allowed_device_id) acts += '<button type="button" onclick="resetStaffDevice(\'' + s.phone + '\')" class="btn-sm" style="background:rgba(59,130,246,0.15);border:1px solid rgba(59,130,246,0.4);color:#93c5fd;height:34px;padding:0 12px;">🔓 Unlock</button>';
    acts += '<button type="button" onclick="resetStaffPin(\'' + s.phone + '\')" class="btn-sm btn-nav" style="height:34px;padding:0 12px;">🔑 Reset PIN</button>';
    if (!isOwn) acts += '<button type="button" onclick="toggleStaffActive(\'' + s.phone + '\',' + (!s.is_active) + ')" class="btn-sm" style="' + (s.is_active ? "background:rgba(16,185,129,0.15);border:1px solid rgba(16,185,129,0.4);color:#6ee7b7;" : "background:rgba(239,68,68,0.15);border:1px solid rgba(239,68,68,0.4);color:#fca5a5;") + 'height:34px;padding:0 12px;">● ' + (s.is_active ? 'Active' : 'Off') + '</button>';
    row.innerHTML += '<div style="display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;">' + acts + '</div>';
    tc.appendChild(row);
  });
  frag.appendChild(tc);
}
