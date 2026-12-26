function openMyPinModal() {
  const cEl = document.getElementById("curMyPin"), nEl = document.getElementById("myNewPin");
  if (cEl) cEl.value = "";
  if (nEl) nEl.value = "";
  document.getElementById("myPinModal")?.classList.remove("hidden");
}

async function addStaffMember() {
  if (window.togglingBusy) return;
  const name = document.getElementById("stName").value.trim();
  const phone = normalizeKePhone(document.getElementById("stPhone").value);
  const pickedIds = Array.from(document.querySelectorAll(".st-role-cb:checked")).map(cb => cb.value);
  if (!name || !phone) return toast("⚠️ Enter name and a valid Kenyan phone (e.g. 0712 345 678)", true);
  if (!pickedIds.length) return toast("⚠️ Select at least one role", true);
  if (cachedStaff.some(u => normalizeKePhone(u.phone) === phone)) return toast("⚠️ Phone already registered!", true);

  const pickedRoles = pickedIds.map(id => (cachedBizRoles || []).find(r => r.role_id === id)).filter(Boolean);
  const primaryId = pickedIds[0];
  const isRider = pickedRoles.some(r => r.is_rider);
  const role = isRider ? "RIDER" : "STAFF";
  const roleLabel = pickedRoles.map(r => r.role_name).join(" • ") || role;

  window.togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", {
      p_actor_id: user.staff_id,
      p_action: "ADD",
      p_business_id: biz.business_id,
      p_phone: phone,
      p_name: name,
      p_role: role,
      p_custom_role_id: primaryId
    });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    await db.from("staff_users").update({ custom_role_ids: pickedIds }).eq("business_id", biz.business_id).eq("phone", phone);
    await notifyUserEvent("CREATED", phone, name, roleLabel, biz.business_name, data.pin);
    window.showAddStaff = false;
    alert("✅ Team Member Added!\n\nName: " + name + "\nRoles: " + roleLabel + "\nPhone: +" + phone + "\nAuto-PIN: " + data.pin);
    await renderSettingsTab(true);
  } finally { window.togglingBusy = false; }
}

async function resetStaffDevice(phone) {
  if (window.togglingBusy || !window.confirm("Unlock device for +" + phone + "? Their next login will bind their new phone.")) return;
  window.togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "RESET_DEVICE", p_business_id: biz.business_id, p_phone: phone });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    toast("📱 Device unlocked!"); await renderSettingsTab(true);
  } finally { window.togglingBusy = false; }
}

async function toggleStaffActive(phone, active) {
  if (window.togglingBusy) return;
  const u = cachedStaff.find(x => x.phone === phone); if (!u) return;
  window.togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "TOGGLE_ACTIVE", p_business_id: biz.business_id, p_phone: phone, p_active: active });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    await notifyUserEvent(active ? "REACTIVATED" : "DEACTIVATED", u.phone, u.staff_name || u.full_name, u.role, biz.business_name, "");
    toast(active ? "Reactivated!" : "Deactivated & logged out!");
    await renderSettingsTab(true);
  } finally { window.togglingBusy = false; }
}

async function resetStaffPin(phone) {
  if (window.togglingBusy) return;
  const u = cachedStaff.find(x => x.phone === phone); if (!u) return;
  window.togglingBusy = true;
  try {
    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "RESET_PIN", p_business_id: biz.business_id, p_phone: phone });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    await notifyUserEvent("PIN_CHANGED", u.phone, u.staff_name || u.full_name, u.role, biz.business_name, data.pin);
    alert("🔄 PIN Reset!\n\nUser: " + (u.staff_name || u.full_name) + "\nNew PIN: " + data.pin);
    await renderSettingsTab(true);
  } finally { window.togglingBusy = false; }
}

async function changeMyPin() {
  if (window.togglingBusy) return;
  const cur = (document.getElementById("curMyPin")?.value || "").trim();
  const np = (document.getElementById("myNewPin")?.value || "").trim();
  if (!/^\d{4,6}$/.test(cur)) return toast("⚠️ Enter your current PIN", true);
  if (!/^\d{4,6}$/.test(np)) return toast("⚠️ New PIN must be 4 to 6 digits", true);
  if (cur === np) return toast("⚠️ New PIN must be different from current PIN", true);

  const btn = document.getElementById("saveMyPinBtn");
  window.togglingBusy = true;
  if (btn) { btn.disabled = true; btn.textContent = "Verifying..."; }
  try {
    const { data: row, error: chkErr } = await db.from("staff_users").select("staff_pin").eq("staff_id", user.staff_id).single();
    if (chkErr || !row || String(row.staff_pin || "").trim() !== cur) return toast("❌ Current PIN is incorrect", true);

    const { data, error } = await db.rpc("manage_staff_member", { p_actor_id: user.staff_id, p_action: "CHANGE_MY_PIN", p_pin: np });
    if (error || !data?.ok) return toast(error?.message || data?.error || "Failed", true);
    user.staff_pin = np; user.pin_code = np; store.setItem("agizapap_user", JSON.stringify(user));
    if (typeof notifyUserEvent === "function") await notifyUserEvent("PIN_CHANGED", user.phone, user.staff_name || user.full_name, user.role, biz?.business_name || "AgizaPap", np);
    document.getElementById("myPinModal")?.classList.add("hidden");
    toast("✅ PIN updated!");
  } finally {
    window.togglingBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = "Update PIN"; }
  }
}
