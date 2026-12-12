function renderTeamSubTab(root) {
  const pinCard = elCard("🔐 My Security (Change PIN)");
  pinCard.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:8px;"><input id="myNewPin" type="password" inputmode="numeric" maxlength="6" placeholder="New 4–6 Digit PIN" style="flex:1;" /><button onclick="changeMyPin()" class="btn-primary" style="width:38%;height:46px;">Update</button></div>');
  root.appendChild(pinCard);

  const stf = elCard("👥 Staff & Riders (" + cachedStaff.length + ")");
  stf.insertAdjacentHTML("beforeend", '<input id="stName" placeholder="Title / Name (e.g. Head Chef, Rider 1)" /><div style="display:flex;gap:8px;"><input id="stPhone" type="tel" placeholder="Phone (07...)" style="flex:1;" /><select id="stRole" style="width:36%;"><option value="STAFF">STAFF</option><option value="RIDER">RIDER</option></select></div><button onclick="addStaffMember()" class="btn-primary">Add Member & Auto-Generate PIN</button>');
  cachedStaff.forEach(u => {
    const act = u.is_active !== false;
    const btns = u.role !== "OWNER" ? '<div style="display:flex;gap:6px;"><button onclick="resetStaffPin(\'' + u.phone + '\')" class="btn-sm">🔄 PIN</button><button onclick="toggleStaffActive(\'' + u.phone + '\',' + (!act) + ')" class="btn-sm" style="background:' + (act ? "#065f46" : "#7f1d1d") + ';color:#fff;border:none;">' + (act ? "Active" : "Disabled") + '</button></div>' : '';
    stf.appendChild(elRow('<div><b>' + (u.staff_name || u.full_name) + '</b> <span class="badge">' + u.role + '</span><div style="font-size:11px;color:#94a3b8;margin-top:2px;">' + u.phone + ' • PIN: ' + (u.staff_pin || u.pin_code) + '</div></div>', btns));
  });
  root.appendChild(stf);
}
