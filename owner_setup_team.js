let cachedBizRoles = [];

async function renderTeamSubTab(root) {
  const { data: rData } = await db.from("business_roles").select("*").eq("business_id", biz.business_id).order("created_at");
  cachedBizRoles = rData || [];

  const pinCard = elCard("🔐 My Security (Change PIN)");
  pinCard.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:8px;"><input id="myNewPin" type="password" inputmode="numeric" maxlength="6" placeholder="New 4–6 Digit PIN" style="flex:1;" /><button onclick="changeMyPin()" class="btn-primary" style="width:38%;height:46px;">Update</button></div>');
  root.appendChild(pinCard);

  const roleCard = elCard("🏷️ Staff Roles & Tasks (" + cachedBizRoles.length + ")");
  roleCard.insertAdjacentHTML("beforeend", '<input id="newRoleName" placeholder="Staff Role (e.g. Head Chef, Cashier, Rider)" /><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;margin:8px 0;color:#cbd5e1;"><label><input type="checkbox" id="rpPrep" style="width:auto;height:auto;margin:0 6px 0 0;" />🔥 Prep / Kitchen</label><label><input type="checkbox" id="rpCash" style="width:auto;height:auto;margin:0 6px 0 0;" />💵 Collect Cash</label><label><input type="checkbox" id="rpDisp" style="width:auto;height:auto;margin:0 6px 0 0;" />✅ Dispatch / Release</label><label><input type="checkbox" id="rpMenu" style="width:auto;height:auto;margin:0 6px 0 0;" />📋 Edit Menu/Spots</label><label><input type="checkbox" id="rpRider" style="width:auto;height:auto;margin:0 6px 0 0;" />🛵 Delivery Rider</label><div>Max Active Orders: <input id="rpMax" type="number" min="0" value="0" style="width:52px;height:28px;padding:4px;margin:0;" /></div></div><button onclick="createCustomRole()" class="btn-primary">Save Staff Role</button>');
  cachedBizRoles.forEach(r => {
    const tags = [r.can_prep_orders && "Prep", r.can_collect_cash && "Cash", r.can_dispatch_release && "Release", r.can_manage_menu && "Menu", r.is_rider && "Rider"].filter(Boolean).join(" • ") || "View Only";
    roleCard.appendChild(elRow('<div><b>' + r.role_name + '</b><div style="font-size:11px;color:#38bdf8;">' + tags + (r.max_active_orders > 0 ? ' • Max ' + r.max_active_orders : '') + '</div></div>', '<button onclick="deleteCustomRole(\'' + r.role_id + '\')" class="btn-exit" style="height:30px;">Remove</button>'));
  });
  root.appendChild(roleCard);

  const roleOpts = cachedBizRoles.map(r => '<option value="CUSTOM:' + r.role_id + '">' + r.role_name + '</option>').join("") + '<option value="STAFF">General Staff</option><option value="RIDER">General Rider</option>';
  const stf = elCard("👥 Staff & Riders (" + cachedStaff.length + ")");
  stf.insertAdjacentHTML("beforeend", '<input id="stName" placeholder="Full Name (e.g. John Kamau)" /><div style="display:flex;gap:8px;"><input id="stPhone" type="tel" placeholder="Phone (07...)" style="flex:1;" /><select id="stRole" style="width:44%;">' + roleOpts + '</select></div><button onclick="addStaffMember()" class="btn-primary">Add Member & Auto-Generate PIN</button>');
  cachedStaff.forEach(u => {
    const act = u.is_active !== false, rLabel = u.custom_role_name || u.role;
    const btns = u.role !== "OWNER" ? '<div style="display:flex;gap:6px;"><button onclick="resetStaffPin(\'' + u.phone + '\')" class="btn-sm">🔄 PIN</button><button onclick="toggleStaffActive(\'' + u.phone + '\',' + (!act) + ')" class="btn-sm" style="background:' + (act ? "#065f46" : "#7f1d1d") + ';color:#fff;border:none;">' + (act ? "Active" : "Disabled") + '</button></div>' : '';
    stf.appendChild(elRow('<div><b>' + (u.staff_name || u.full_name) + '</b> <span class="badge">' + rLabel + '</span><div style="font-size:11px;color:#94a3b8;margin-top:2px;">' + u.phone + ' • PIN: ' + (u.staff_pin || u.pin_code) + '</div></div>', btns));
  });
  root.appendChild(stf);
}

async function createCustomRole() {
  const name = document.getElementById("newRoleName").value.trim();
  if (!name) return toast("Enter a staff role name", true);
  const { error } = await db.from("business_roles").insert({
    business_id: biz.business_id, role_name: name,
    can_prep_orders: document.getElementById("rpPrep").checked,
    can_collect_cash: document.getElementById("rpCash").checked,
    can_dispatch_release: document.getElementById("rpDisp").checked,
    can_manage_menu: document.getElementById("rpMenu").checked,
    is_rider: document.getElementById("rpRider").checked,
    max_active_orders: Math.max(0, Number(document.getElementById("rpMax").value) || 0)
  });
  if (error) return toast(error.message, true);
  toast("✅ Staff role saved!"); renderSettingsTab(true);
}

async function deleteCustomRole(id) {
  if (!window.confirm("Remove this staff role?")) return;
  await db.from("business_roles").delete().eq("role_id", id);
  toast("Role removed"); renderSettingsTab(true);
}
