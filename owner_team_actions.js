async function addStaffMember() {
  if (togglingBusy) return;
  const name = document.getElementById("stName").value.trim(), rawRole = document.getElementById("stRole").value;
  const phone = normalizeKePhone(document.getElementById("stPhone").value);
  if (!name || !phone) return toast("⚠️ Enter name and a valid Kenyan phone (07..., 01..., or +254...)", true);
  if (cachedStaff.some(u => normalizeKePhone(u.phone) === phone)) return toast("⚠️ Phone already registered!", true);
  const isCustom = rawRole.startsWith("CUSTOM:");
  const customId = isCustom ? rawRole.slice(7) : null;
  const pickedRole = isCustom && Array.isArray(cachedBizRoles) ? cachedBizRoles.find(r => r.role_id === customId) : null;
  const role = isCustom ? (pickedRole?.is_rider ? "RIDER" : "STAFF") : rawRole;
  const roleLabel = pickedRole ? pickedRole.role_name : role;
  togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "ADD", p_business_id: biz.business_id, p_phone: phone, p_name: name, p_role: role, p_custom_role_id: customId });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    await notifyUserEvent("CREATED", phone, name, roleLabel, biz.business_name, data.pin);
    showAddStaff = false;
    alert("✅ Team Member Added!\n\nName: " + name + "\nRole: " + roleLabel + "\nPhone: +" + phone + "\nAuto-PIN: " + data.pin);
    await renderSettingsTab();
  } finally { togglingBusy = false; }
}

async function resetStaffDevice(phone) {
  if (togglingBusy || !window.confirm("Unlock device for +" + phone + "? Their next login will bind their new phone.")) return;
  togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "RESET_DEVICE", p_business_id: biz.business_id, p_phone: phone });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    toast("📱 Device unlocked!"); await renderSettingsTab();
  } finally { togglingBusy = false; }
}

async function toggleStaffActive(phone, active) {
  if (togglingBusy) return;
  const u = cachedStaff.find(x => x.phone === phone); if (!u) return;
  togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "TOGGLE_ACTIVE", p_business_id: biz.business_id, p_phone: phone, p_active: active });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    await notifyUserEvent(active ? "REACTIVATED" : "DEACTIVATED", u.phone, u.staff_name || u.full_name, u.role, biz.business_name, "");
    toast(active ? "Reactivated!" : "Deactivated & logged out!");
    await renderSettingsTab();
  } finally { togglingBusy = false; }
}

async function resetStaffPin(phone) {
  if (togglingBusy) return;
  const u = cachedStaff.find(x => x.phone === phone); if (!u) return;
  togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "RESET_PIN", p_business_id: biz.business_id, p_phone: phone });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    await notifyUserEvent("PIN_CHANGED", u.phone, u.staff_name || u.full_name, u.role, biz.business_name, data.pin);
    alert("🔄 PIN Reset!\n\nUser: " + (u.staff_name || u.full_name) + "\nNew PIN: " + data.pin);
    await renderSettingsTab();
  } finally { togglingBusy = false; }
}

async function changeMyPin() {
  if (togglingBusy) return;
  const np = document.getElementById("myNewPin").value.trim();
  if (!/^\d{4,6}$/.test(np)) return toast("Enter 4 to 6 digits", true);
  togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "CHANGE_MY_PIN", p_pin: np });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    user.staff_pin = np; user.pin_code = np; store.setItem("agizapap_user", JSON.stringify(user));
    await notifyUserEvent("PIN_CHANGED", user.phone, user.staff_name || user.full_name, user.role, biz.business_name, np);
    document.getElementById("myNewPin").value = ""; toast("PIN updated!");
  } finally { togglingBusy = false; }
}
