let cachedBizRoles = [];

function adjMaxOrd(delta) {
  const inp = document.getElementById("rpMax"), lblEl = document.getElementById("rpMaxVal");
  if (!inp || !lblEl) return;
  const next = Math.max(0, (Number(inp.value) || 0) + delta);
  inp.value = next; lblEl.textContent = next;
}

async function renderTeamSubTab(root) {
  const { data: rData } = await db.from("business_roles").select("*").eq("business_id", biz.business_id).order("created_at");
  cachedBizRoles = rData || [];

  const pinCard = elCard("🔐 My Security (Change PIN)");
  pinCard.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:8px;"><input id="myNewPin" type="password" inputmode="numeric" maxlength="6" placeholder="New 4–6 Digit PIN" style="flex:1;margin:0;" /><button onclick="changeMyPin()" class="btn-primary" style="width:38%;height:46px;">Update</button></div>');
  root.appendChild(pinCard);

  const permRows = [
    ["rpPrep", "🔥", "Prep & Kitchen", "Access orders sent to kitchen"],
    ["rpCash", "💵", "Collect Cash", "Accept payments at counter"],
    ["rpDisp", "✅", "Dispatch & Release", "Hand over orders to riders & release"],
    ["rpMenu", "📋", "Edit Menu & Spots", "Update catalog items & table layouts"],
    ["rpRider", "🛵", "Delivery Rider", "Claim and deliver customer orders"]
  ].map(([id, ico, title, sub]) => '<label style="display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-top:1px solid #1f293d;cursor:pointer;gap:12px;"><div style="display:flex;align-items:center;gap:10px;"><span style="font-size:18px;">' + ico + '</span><div><div style="font-size:13px;font-weight:700;color:#f8fafc;">' + title + '</div><div style="font-size:11px;color:#94a3b8;">' + sub + '</div></div></div><input type="checkbox" id="' + id + '" style="width:20px;height:20px;margin:0;accent-color:#10b981;flex-shrink:0;" /></label>').join("");

  const maxRow = '<div style="display:flex;justify-content:space-between;align-items:center;padding:14px 0;border-top:1px solid #1f293d;margin-bottom:10px;"><div><div style="font-size:13px;font-weight:700;color:#f8fafc;">Max Active Orders</div><div style="font-size:11px;color:#94a3b8;">Limit simultaneous orders (0 = unlimited)</div></div><div style="display:flex;align-items:center;background:#0e1422;border:1px solid #28354d;border-radius:10px;overflow:hidden;"><input type="hidden" id="rpMax" value="0" /><button type="button" onclick="adjMaxOrd(-1)" style="width:34px;height:34px;background:transparent;border:none;color:#94a3b8;font-size:16px;font-weight:700;cursor:pointer;">−</button><span id="rpMaxVal" style="min-width:28px;text-align:center;font-size:13px;font-weight:800;color:#f8fafc;">0</span><button type="button" onclick="adjMaxOrd(1)" style="width:34px;height:34px;background:transparent;border:none;color:#94a3b8;font-size:16px;font-weight:700;cursor:pointer;">+</button></div></div>';

  const roleCard = elCard("🏷️ Role Permissions (" + cachedBizRoles.length + ")");
  roleCard.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Role Name</label><input id="newRoleName" placeholder="e.g., Head Chef, Cashier, Rider" />' + permRows + maxRow + '<button onclick="createCustomRole()" class="btn-primary">Save Role</button>');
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
  if (!name) return toast("Enter a role name", true);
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
  toast("✅ Role saved!"); renderSettingsTab(true);
}

async function deleteCustomRole(id) {
  if (!window.confirm("Remove this role?")) return;
  await db.from("business_roles").delete().eq("role_id", id);
  toast("Role removed"); renderSettingsTab(true);
}
