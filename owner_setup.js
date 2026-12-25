window.togglingBusy = window.togglingBusy || false;
window._setupSub = window._setupSub || "FEATURES";
window._setupGen = 0;

function mkToggleBtn(col, isOn, invertColor) {
  const active = invertColor ? !isOn : isOn;
  const isDangerOn = invertColor && active;
  const bg = isDangerOn ? "#dc2626" : active ? "var(--blu)" : "var(--pill)";
  const clr = active ? "#fff" : "var(--sub)";
  const bdr = isDangerOn ? "#ef4444" : active ? "var(--blu)" : "var(--ibdr)";
  return '<button id="tog_' + col + '" type="button" onclick="toggleBizFlag(\'' + col + '\',' + (!isOn) + ')" class="btn-sm" style="min-width:66px;height:36px;background:' + bg + ';color:' + clr + ';border-color:' + bdr + ';font-weight:800;">' + (active ? "ON" : "OFF") + '</button>';
}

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
    db.from("staff_users").select("*").eq("business_id", user.business_id).neq("role", "SUPER_ADMIN").order("created_at"),
    db.from("business_roles").select("*").eq("business_id", user.business_id).order("created_at"),
    needBiz ? db.from("business_branches").select("*").eq("business_id", user.business_id).order("created_at") : Promise.resolve({ data: bizBranches })
  ]);
  if (gen !== window._setupGen) return;
  if (bRes.data) biz = bRes.data;
  const staffList = (sRes.data || []).filter(s => s.role !== "SUPER_ADMIN");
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
    const plan = biz.billing_plan || "MONTHLY_RETAINER";
    const st = biz.subscription_status || "ACTIVE";
    const exp = biz.subscription_expires_at ? new Date(biz.subscription_expires_at).toLocaleDateString("en-GB") : "No expiry";
    c.appendChild(elRow("<b>Status</b>", '<span class="badge">' + st + '</span>'));
    c.appendChild(elRow("<b>Billing Plan</b>", '<span style="color:var(--sub);">' + plan + '</span>'));
    if (plan === "PER_ORDER") {
      c.appendChild(elRow("<b>Prepaid Credits</b>", '<b>' + Number(biz.order_credits || 0) + ' orders</b>'));
    } else {
      c.appendChild(elRow("<b>Valid Until</b>", '<span style="color:var(--sub);">' + exp + '</span>'));
    }
    const topBox = document.createElement("div");
    topBox.style.cssText = "margin-top:12px;padding-top:12px;border-top:1px solid var(--bdr);";
    topBox.innerHTML = '<label class="fld-lbl">' + (plan === "PER_ORDER" ? "Top Up Order Credits" : "Renew Subscription (KES)") + '</label><div style="display:flex;gap:8px;"><input id="topupUnits" type="number" value="' + (plan === "PER_ORDER" ? "100" : "1500") + '" style="margin:0;flex:1;" /><button type="button" onclick="initiateBillingTopup()" class="btn-sm btn-create" style="height:44px;padding:0 16px;">📲 Pay via M-Pesa</button></div>';
    c.appendChild(topBox);
    frag.appendChild(c);
  } else if (window._setupSub === "HOURS") {
    const c = elCard("⏰ Operating Hours");
    c.innerHTML += '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;"><div><label class="fld-lbl">Opens At</label><input id="bizOpenTime" type="time" value="' + (biz.opening_time || "07:00") + '" style="margin:0;" /></div><div><label class="fld-lbl">Closes At</label><input id="bizCloseTime" type="time" value="' + (biz.closing_time || "22:00") + '" style="margin:0;" /></div></div><button id="saveHoursBtn" type="button" onclick="saveHours()" class="btn-primary">Save Operating Hours</button>';
    frag.appendChild(c);
  } else if (window._setupSub === "FEATURES") {
    const c = elCard("⚙️ Business Feature Toggles");
    const toggles = [
      ["⏸️ Operations Paused", "is_open_now", biz.is_open_now !== false, true],
      ["📱 Lock Staff to 1 Device", "enforce_device_lock", !!biz.enforce_device_lock, false],
      ["💳 Pay First (Dine-In)", "pay_first_onsite", biz.pay_first_onsite !== false, false],
      ["💵 Allow Cash / Counter Pay", "allow_counter_pay", biz.allow_counter_pay !== false, false],
      ["🏠 Enable Dine-In / On-Site", "enable_onsite", biz.enable_onsite !== false, false],
      ["🛍️ Enable Pickup / Takeaway", "enable_pickup", biz.enable_pickup !== false, false],
      ["🛵 Enable Delivery Mode", "enable_delivery", biz.enable_delivery !== false, false],
      ["🖼️ Enable Catalog Photos", "enable_catalog_photos", biz.enable_catalog_photos !== false, false],
      ["📦 Track Live Stock Qty", "track_inventory_qty", !!biz.track_inventory_qty, false],
      ["🎁 Customer Loyalty Points", "enable_loyalty", !!biz.enable_loyalty, false],
      ["🔗 Share Loyalty Across Branches", "share_loyalty_branches", !!biz.share_loyalty_branches, false]
    ];
    toggles.forEach(([label, col, val, invert]) => {
      c.appendChild(elRow('<span style="font-weight:700;font-size:14px;">' + label + '</span>', mkToggleBtn(col, val, invert)));
    });
    frag.appendChild(c);
    if (biz.enable_loyalty && typeof buildLoyaltyCard === "function") frag.appendChild(buildLoyaltyCard());
    if (typeof buildBranchesCard === "function") frag.appendChild(buildBranchesCard());
  } else if (typeof appendTeamAndRolesCards === "function") {
    appendTeamAndRolesCards(frag, staffList, rolesList);
  }
  root.replaceChildren(frag);
}
