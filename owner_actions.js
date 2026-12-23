async function addStaffMember() {
  if (togglingBusy) return;
  const name = document.getElementById("stName").value.trim(), rawRole = document.getElementById("stRole").value;
  const phone = normalizeKePhone(document.getElementById("stPhone").value);
  if (!name || !phone) return toast("⚠️ Enter title and a valid Kenyan phone (07..., 01..., or +254...)", true);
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
    alert("✅ Team Member Added!\n\nName: " + name + "\nRole: " + roleLabel + "\nPhone: +" + phone + "\nAuto-PIN: " + data.pin);
    await renderSettingsTab();
  } finally { togglingBusy = false; }
}
