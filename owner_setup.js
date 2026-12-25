window._setupSub = window._setupSub || "TEAM";
window._setupGen = 0;

async function renderSettingsTab(keepSub) {
  const root = document.getElementById("tabSettings");
  if (!root || !user || !user.business_id) return;
  const gen = ++window._setupGen;
  if (!root.innerHTML.trim()) {
    root.innerHTML = '<div class="order-card" style="text-align:center;color:var(--sub);font-size:13px;">Loading setup...</div>';
  }
  const needBiz = !keepSub || !biz;
  const [bRes, sRes, rRes, brRes] = await Promise.all([
    needBiz ? db.from("businesses").select("*").eq("business_id", user.business_id).single() : Promise.resolve({ data: biz }),
    db.from("staff_users").select("*,business_roles(role_name)").eq("business_id", user.business_id).order("created_at"),
    db.from("business_roles").select("*").eq("business_id", user.business_id).order("created_at"),
    needBiz ? db.from("business_branches").select("*").eq("business_id", user.business_id).order("created_at") : Promise.resolve({ data: bizBranches })
  ]);
  if (gen !== window._setupGen) return;
  if (bRes.data) biz = bRes.data;
  const staffList = sRes.data || [];
  const rolesList = rRes.data || [];
  bizBranches = brRes.data || [];
  const frag = document.createDocumentFragment();

  const nav = document.createElement("div");
  nav.className = "sub-nav";
  nav.style.gridTemplateColumns = "repeat(4,minmax(0,1fr))";
  [["PLAN", "💎 Plan"], ["HOURS", "⏰ Hours"], ["FEATURES", "⚙️ Features"], ["TEAM", "👥 Team (" + staffList.length + ")"]].forEach(([id, label]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "tab-btn" + (window._setupSub === id ? " active" : "");
    b.style.cssText = "font-size:11.5px;padding:9px 4px;white-space:nowrap;";
    b.textContent = label;
    b.onclick = () => { window._setupSub = id; renderSettingsTab(true); };
    nav.appendChild(b);
  });
  frag.appendChild(nav);

  if (window._setupSub === "PLAN") {
    const c = elCard("💎 Subscription & Plan");
    const st = biz.subscription_status || "ACTIVE";
    const exp = biz.subscription_expires_at ? new Date(biz.subscription_expires_at).toLocaleDateString("en-GB") : "No expiry";
    c.appendChild(elRow("<b>Status</b>", '<span class="badge">' + st + '</span>'));
    c.appendChild(elRow("<b>Valid Until</b>", '<span style="color:var(--sub);">' + exp + '</span>'));
    c.appendChild(elRow("<b>Branches</b>", '<span style="color:var(--sub);">' + bizBranches.length + ' active</span>'));
    frag.appendChild(c);
  } else if (window._setupSub === "HOURS") {
    const c = elCard("⏰ Operating Hours & Status");
    c.innerHTML += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;"><div><label class="fld-lbl">Opens At</label><input id="setOpenTime" type="time" value="' + (biz.opening_time || "07:00") + '" style="margin:0;" /></div><div><label class="fld-lbl">Closes At</label><input id="setCloseTime" type="time" value="' + (biz.closing_time || "22:00") + '" style="margin:0;" /></div></div><label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;"><input id="setManualClosed" type="checkbox" ' + (biz.is_manually_closed ? "checked" : "") + ' style="width:18px;height:18px;margin:0;" /> Temporarily Close Store</label><button type="button" onclick="saveBusinessHours()" class="btn-primary">Save Operating Hours</button>';
    frag.appendChild(c);
  } else if (window._setupSub === "FEATURES") {
    const c = elCard("⚙️ Store Features & Security");
    c.innerHTML += '<label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:10px;"><input id="setEnDelivery" type="checkbox" ' + (biz.enable_delivery !== false ? "checked" : "") + ' style="width:18px;height:18px;margin:0;" /> Enable Delivery Orders</label><label style="display:flex;align-items:center;gap:8px;font-size:13px;margin-bottom:12px;"><input id="setDevLock" type="checkbox" ' + (biz.enforce_device_lock ? "checked" : "") + ' style="width:18px;height:18px;margin:0;" /> Lock Staff Accounts to One Device</label><button type="button" onclick="saveBusinessFeatures()" class="btn-primary">Save Feature Settings</button>';
    frag.appendChild(c);
    if (typeof buildLoyaltyCard === "function") frag.appendChild(buildLoyaltyCard());
    if (typeof buildBranchesCard === "function") frag.appendChild(buildBranchesCard());
  } else if (typeof appendTeamAndRolesCards === "function") {
    appendTeamAndRolesCards(frag, staffList, rolesList);
  }
  root.replaceChildren(frag);
}
