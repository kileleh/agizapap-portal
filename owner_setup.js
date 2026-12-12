let cachedSpots = new Array(), cachedStaff = new Array(), togglingBusy = false;

function elCard(title) {
  const d = document.createElement("div"); d.className = "order-card";
  const h = document.createElement("h3"); h.style.cssText = "font-size:16px;font-weight:700;margin-bottom:12px;"; h.textContent = title;
  d.appendChild(h); return d;
}

function elRow(leftHtml, rightHtml) {
  const r = document.createElement("div");
  r.style.cssText = "display:flex;justify-content:space-between;align-items:center;padding:12px 0;border-top:1px solid #1f293d;font-size:13px;gap:12px;";
  r.innerHTML = leftHtml + rightHtml; return r;
}

async function renderSpotsTab() {
  const root = document.getElementById("tabSpots"); root.innerHTML = "";
  const hasOnsite = biz.enable_onsite !== false, hasDelivery = biz.enable_delivery !== false, resNoun = lbl("resource_noun", "Spot");
  if (hasOnsite) {
    const { data } = await db.from("business_spots").select("*").eq("business_id", biz.business_id).order("spot_code");
    cachedSpots = data || new Array();
    const c = elCard("🏠 Manage " + resNoun + "s");
    c.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:10px;"><input id="spotCode" placeholder="Code (T05)" style="width:35%;" /><input id="spotLabel" placeholder="Label (' + resNoun + ' 05)" style="flex:1;" /></div><input id="spotZone" placeholder="Area / Section" /><button onclick="addSpot()" class="btn-primary">Add ' + resNoun + '</button>');
    cachedSpots.forEach(s => c.appendChild(elRow('<span><b>' + s.spot_label + '</b> <span style="color:#94a3b8;">(' + s.spot_code + ')</span></span>', '<button data-l="' + encodeURIComponent(s.spot_label) + '" onclick="deleteSpot(\'' + s.spot_id + '\',decodeURIComponent(this.dataset.l))" class="btn-exit">Remove</button>')));
    root.appendChild(c);
  }
  if (hasDelivery) {
    const zones = Array.isArray(biz.delivery_zones) ? biz.delivery_zones : new Array();
    const c = elCard("🛵 Delivery Zones (" + zones.length + ")");
    c.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:10px;"><input id="zoneName" placeholder="Zone / Estate Name" style="flex:1;" /><input id="zoneFee" type="number" placeholder="KES" style="width:32%;" /></div><button onclick="addZone()" class="btn-primary">Add Delivery Zone</button>');
    zones.forEach((z, idx) => c.appendChild(elRow('<div style="flex:1;"><b>' + z.name + '</b><div style="color:#10b981;font-weight:700;">KES ' + z.fee_kes + '</div></div>', '<div style="display:flex;gap:8px;"><button onclick="editZone(' + idx + ')" class="btn-sm" style="height:36px;">✏️ Edit</button><button data-z="' + encodeURIComponent(z.name) + '" onclick="removeZone(' + idx + ',decodeURIComponent(this.dataset.z))" class="btn-exit">Remove</button></div>')));
    root.appendChild(c);
  }
}

async function renderSettingsTab() {
  const root = document.getElementById("tabSettings"); root.innerHTML = "";
  const isPaused = biz.is_open_now === false, onsiteLbl = lbl("onsite_label", "Dine-In"), plan = biz.billing_plan || "MONTHLY_RETAINER";
  const { data } = await db.from("staff_users").select("*").eq("business_id", biz.business_id).neq("role", "SUPER_ADMIN").order("created_at");
  cachedStaff = data || new Array();

  const sub = elCard("💎 AgizaPap Subscription (" + (biz.subscription_status || "ACTIVE") + ")");
  const exp = biz.subscription_expires_at ? new Date(biz.subscription_expires_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "Active";
  const moFee = Number(biz.monthly_fee_kes || 3500), yrFee = Number(biz.annual_fee_kes || moFee * 10), ordRate = Number(biz.per_order_fee_kes || 20);
  let balHtml = "", payHtml = "";
  if (plan === "PER_ORDER") {
    balHtml = '🎟️ Remaining Balance: <b>' + (biz.order_credits ?? 0) + ' order credits</b> (KES ' + ordRate + '/order)';
    payHtml = '<div style="display:flex;gap:8px;margin-top:12px;"><select id="topupUnits" style="flex:1;margin-bottom:0;"><option value="50">50 Credits (KES ' + (50 * ordRate).toLocaleString() + ')</option><option value="100" selected>100 Credits (KES ' + (100 * ordRate).toLocaleString() + ')</option><option value="250">250 Credits (KES ' + (250 * ordRate).toLocaleString() + ')</option><option value="500">500 Credits (KES ' + (500 * ordRate).toLocaleString() + ')</option></select><button onclick="initiateBillingTopup(0,0)" class="act-btn" style="flex:0 0 44%;background:#10b981;color:#fff;height:46px;">📲 M-Pesa Top-Up</button></div>';
  } else if (plan === "COMMISSION") {
    balHtml = '💼 Commission Wallet: <b>KES ' + Number(biz.order_credits || 0).toLocaleString() + '</b> (' + (biz.commission_pct || 0) + '% per paid order)';
    payHtml = '<div style="display:flex;gap:8px;margin-top:12px;"><select id="topupUnits" style="flex:1;margin-bottom:0;"><option value="500">Load KES 500</option><option value="1000" selected>Load KES 1,000</option><option value="2500">Load KES 2,500</option><option value="5000">Load KES 5,000</option></select><button onclick="initiateBillingTopup(0,0)" class="act-btn" style="flex:0 0 44%;background:#10b981;color:#fff;height:46px;">📲 M-Pesa Top-Up</button></div>';
  } else {
    balHtml = '📅 Active Until: <b>' + exp + '</b>';
    payHtml = '<div class="action-row" style="margin-top:12px;"><button onclick="initiateBillingTopup(30,' + moFee + ')" class="act-btn" style="background:rgba(16,185,129,0.12);color:#10b981;border:1px solid rgba(16,185,129,0.4);">📲 +30 Days (KES ' + moFee.toLocaleString() + ')</button><button onclick="initiateBillingTopup(365,' + yrFee + ')" class="act-btn" style="background:#10b981;color:#fff;">🌟 +365 Days (KES ' + yrFee.toLocaleString() + ')</button></div>';
  }
  sub.insertAdjacentHTML("beforeend", '<p style="font-size:13px;color:#cbd5e1;">' + balHtml + '</p>' + payHtml);
  root.appendChild(sub);

  const pinCard = elCard("🔐 My Security (Change PIN)");
  pinCard.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:8px;"><input id="myNewPin" type="password" inputmode="numeric" maxlength="6" placeholder="New 4–6 Digit PIN" style="flex:1;" /><button onclick="changeMyPin()" class="btn-primary" style="width:38%;height:46px;">Update</button></div>');
  root.appendChild(pinCard);

  const hrs = elCard("⏰ Operating Hours (EAT)");
  hrs.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:10px;"><div style="flex:1;"><label class="fld-lbl">Opens</label><input id="bizOpenTime" type="time" value="' + (biz.opening_time || "07:00").slice(0,5) + '" /></div><div style="flex:1;"><label class="fld-lbl">Closes</label><input id="bizCloseTime" type="time" value="' + (biz.closing_time || "22:00").slice(0,5) + '" /></div></div><button onclick="saveHours()" id="saveHoursBtn" class="btn-primary">Save Operating Hours</button>');
  root.appendChild(hrs);

  const tog = elCard("⚙️ Business Feature Toggles");
  tog.appendChild(elRow('<span style="font-weight:600;">⏸️ Operations Paused</span>', '<button id="tog_is_open_now" onclick="toggleBizFlag(\'is_open_now\',' + isPaused + ')" class="btn-sm" style="background:' + (isPaused ? "#ef4444" : "#182136") + ';color:#fff;border:none;min-width:64px;height:36px;">' + (isPaused ? "ON" : "OFF") + '</button>'));
  [["dinein_pay_first", "💳 Pay First (" + onsiteLbl + ")"], ["enable_onsite", "🏠 Enable " + onsiteLbl + " / On-Site"], ["enable_pickup", "🛍️ Enable Pickup / Takeaway"], ["enable_delivery", "🛵 Enable Delivery Mode"], ["enable_item_pairing", "🍟 Enable Add-On Pairing"], ["enable_item_images", "🖼️ Enable Catalog Photos"], ["track_inventory_qty", "📦 Track Live Stock Qty"]].forEach(([col, label]) => {
    const isOn = col === "track_inventory_qty" ? biz[col] === true : biz[col] !== false;
    tog.appendChild(elRow('<span style="font-weight:600;">' + label + '</span>', '<button id="tog_' + col + '" onclick="toggleBizFlag(\'' + col + '\',' + (!isOn) + ')" class="btn-sm" style="background:' + (isOn ? "#10b981" : "#182136") + ';color:#fff;border:none;min-width:64px;height:36px;">' + (isOn ? "ON" : "OFF") + '</button>'));
  });
  root.appendChild(tog);

  const stf = elCard("👥 Staff & Riders (" + cachedStaff.length + ")");
  stf.insertAdjacentHTML("beforeend", '<input id="stName" placeholder="Title / Name (e.g. Head Chef, Rider 1)" /><div style="display:flex;gap:8px;"><input id="stPhone" type="tel" placeholder="Phone (07...)" style="flex:1;" /><select id="stRole" style="width:36%;"><option value="STAFF">STAFF</option><option value="RIDER">RIDER</option></select></div><button onclick="addStaffMember()" class="btn-primary">Add Member & Auto-Generate PIN</button>');
  cachedStaff.forEach(u => {
    const act = u.is_active !== false;
    const btns = u.role !== "OWNER" ? '<div style="display:flex;gap:6px;"><button onclick="resetStaffPin(\'' + u.phone + '\')" class="btn-sm">🔄 PIN</button><button onclick="toggleStaffActive(\'' + u.phone + '\',' + (!act) + ')" class="btn-sm" style="background:' + (act ? "#065f46" : "#7f1d1d") + ';color:#fff;border:none;">' + (act ? "Active" : "Disabled") + '</button></div>' : '';
    stf.appendChild(elRow('<div><b>' + (u.staff_name || u.full_name) + '</b> <span class="badge">' + u.role + '</span><div style="font-size:11px;color:#94a3b8;margin-top:2px;">' + u.phone + ' • PIN: ' + (u.staff_pin || u.pin_code) + '</div></div>', btns));
  });
  root.appendChild(stf);
}
