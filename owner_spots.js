function adjMaxRadius(delta) {
  const inp = document.getElementById("delivMaxKm"), lbl = document.getElementById("delivMaxLbl"), rad = document.getElementById("radarKmTxt");
  if (!inp) return;
  const next = Math.max(1, Math.min(100, (Number(inp.value) || 10) + delta));
  inp.value = next;
  if (lbl) lbl.textContent = next + " km";
  if (rad) rad.textContent = next + " km";
}

async function toggleMinDelivInp() {
  const on = document.getElementById("chkMinDeliv")?.checked === true;
  const box = document.getElementById("minDelivBox");
  if (box) box.classList.toggle("hidden", !on);
  if (!on) await saveMinDelivSettings();
}

async function saveMinDelivSettings() {
  const minOn = document.getElementById("chkMinDeliv")?.checked === true;
  const minKes = Math.max(0, Number(document.getElementById("minDelivKesInp")?.value) || 0);
  const { error } = await db.from("businesses").update({ enforce_min_delivery_order: minOn, min_delivery_order_kes: minKes }).eq("business_id", biz.business_id);
  if (error) return toast(error.message, true);
  biz.enforce_min_delivery_order = minOn;
  biz.min_delivery_order_kes = minKes;
  toast(minOn ? "✅ Minimum delivery order set to KES " + minKes.toLocaleString() : "✅ Minimum delivery order turned off");
}

async function renderSpotsTab() {
  const root = document.getElementById("tabSpots"); root.innerHTML = "";
  const hasOnsite = biz.enable_onsite !== false, hasDelivery = biz.enable_delivery !== false, resNoun = lbl("resource_noun", "Spot");
  const curBranch = user.branch_id ? (bizBranches || new Array()).find(x => x.branch_id === user.branch_id) : null;
  const locTitle = curBranch ? curBranch.branch_name : (biz.business_name + " (Main)");

  if (hasDelivery) {
    const curLat = curBranch ? curBranch.branch_lat : biz.shop_lat, curLng = curBranch ? curBranch.branch_lng : biz.shop_lng;
    const isPinned = Boolean(curLat && curLng);
    const maxKm = Math.max(1, Number((curBranch && curBranch.max_delivery_km) ?? biz.max_delivery_km ?? 10));
    const minOn = biz.enforce_min_delivery_order === true, minKes = Math.max(0, Number(biz.min_delivery_order_kes ?? 500));

    const badge = isPinned
      ? '<span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.35);color:#10b981;">● Pinned</span>'
      : '<span style="font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(245,158,11,0.14);border:1px solid rgba(245,158,11,0.35);color:#fbbf24;">● Inactive</span>';

    const banner = isPinned
      ? '<div style="padding:10px 12px;border-radius:10px;background:rgba(16,185,129,0.1);border:1px solid rgba(16,185,129,0.3);color:#10b981;font-size:12px;font-weight:600;margin-bottom:14px;">✅ Store Coordinates Locked (' + Number(curLat).toFixed(4) + ', ' + Number(curLng).toFixed(4) + ')</div>'
      : '<div style="padding:10px 12px;border-radius:10px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);color:#fbbf24;font-size:12px;font-weight:600;margin-bottom:14px;">⚠️ GPS Not Pinned — Tap below to lock store coordinates</div>';

    const radar = '<div style="position:relative;height:185px;border-radius:14px;background:radial-gradient(circle at center,rgba(37,99,235,0.28) 0%,rgba(14,20,34,0.98) 72%);border:1px solid #1f293d;display:flex;align-items:center;justify-content:center;margin-bottom:16px;overflow:hidden;"><div style="width:162px;height:162px;border-radius:50%;border:1px dashed rgba(56,189,248,0.28);display:flex;align-items:center;justify-content:center;"><div style="width:116px;height:116px;border-radius:50%;background:rgba(37,99,235,0.2);border:2px solid #38bdf8;box-shadow:0 0 24px rgba(56,189,248,0.25);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;"><span style="font-size:20px;margin-bottom:2px;">🏪</span><b id="radarKmTxt" style="font-size:16px;color:#f8fafc;">' + maxKm + ' km</b><span style="font-size:10px;color:#94a3b8;">Delivery Radius</span></div></div></div>';

    const pinRow = '<label class="fld-lbl">Max Delivery Radius</label><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;"><div style="display:flex;align-items:center;background:#0e1422;border:1px solid #28354d;border-radius:12px;overflow:hidden;height:44px;"><input type="hidden" id="delivMaxKm" value="' + maxKm + '" /><button type="button" onclick="adjMaxRadius(-1)" style="width:38px;height:44px;background:transparent;border:none;color:#94a3b8;font-size:18px;font-weight:700;cursor:pointer;">−</button><span id="delivMaxLbl" style="min-width:58px;text-align:center;font-size:14px;font-weight:800;color:#f8fafc;">' + maxKm + ' km</span><button type="button" onclick="adjMaxRadius(1)" style="width:38px;height:44px;background:transparent;border:none;color:#94a3b8;font-size:18px;font-weight:700;cursor:pointer;">+</button></div><button onclick="saveShopGpsAndMaxKm()" class="btn-primary" style="flex:1;height:44px;font-size:14px;">📍 Pin Store GPS</button></div>';

    const remoteBlock = '<details style="margin-top:10px;"><summary style="font-size:11px;color:#64748b;cursor:pointer;">Setting up remotely? Paste Google Maps link or coordinates</summary><div style="display:flex;gap:8px;margin-top:8px;"><input id="manualCoordsInp" placeholder="-0.5303, 35.2619 or Maps URL" style="flex:1;margin:0;height:40px;font-size:12px;" /><button onclick="saveManualCoordsAndMaxKm()" class="btn-sm btn-util" style="height:40px;white-space:nowrap;">Save Pin</button></div></details>';

    const minOrderHtml = !curBranch
      ? '<div style="margin-top:14px;padding-top:12px;border-top:1px solid #1f293d;"><label style="display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-size:13px;font-weight:600;color:#f8fafc;"><span>🛵 Require Minimum Order for Delivery</span><input id="chkMinDeliv" type="checkbox"' + (minOn ? ' checked' : '') + ' onchange="toggleMinDelivInp()" style="width:20px;height:20px;margin:0;accent-color:#2563eb;" /></label><div id="minDelivBox" class="' + (minOn ? '' : 'hidden') + '" style="margin-top:10px;"><label class="fld-lbl">Minimum Order Subtotal (KES)</label><div style="display:flex;gap:8px;"><input id="minDelivKesInp" type="number" min="0" step="50" value="' + minKes + '" placeholder="e.g. 500" style="flex:1;margin:0;height:42px;" /><button onclick="saveMinDelivSettings()" class="btn-sm btn-create" style="height:42px;white-space:nowrap;">Save Limit</button></div></div></div>'
      : '';

    const gps = elCard("Store Location & Radius");
    gps.querySelector("h3").outerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><h3 style="font-size:16px;font-weight:700;">◎ Store Location & Radius</h3>' + badge + '</div>';
    gps.insertAdjacentHTML("beforeend", banner + radar + pinRow + remoteBlock + minOrderHtml);
    root.appendChild(gps);

    if (!curBranch) {
      const bands = typeof getNormalizedBands === "function" ? getNormalizedBands() : new Array();
      const zCard = elCard("🛵 Distance Delivery Bands (Max " + maxKm + " km)");
      zCard.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:10px;"><div style="flex:1;"><label class="fld-lbl">New Km Breakpoint (≤ ' + maxKm + ')</label><input id="bandToKm" type="number" step="0.5" max="' + maxKm + '" placeholder="e.g. 7" /></div><div style="flex:1;"><label class="fld-lbl">Fee (KES)</label><input id="bandFeeKes" type="number" placeholder="150" /></div></div><button onclick="addDistanceBand()" class="btn-primary">➕ Add / Split Distance Band</button>');
      bands.forEach((b, idx) => {
        const right = '<div style="display:flex;gap:6px;align-items:center;"><button onclick="editBandFee(' + idx + ')" class="btn-sm btn-util" style="height:32px;">✏️ Price</button><button onclick="removeDistanceBand(' + idx + ')" class="btn-exit" style="height:32px;">Remove</button></div>';
        zCard.appendChild(elRow('<div><b>' + b.from_km + ' km → ' + b.to_km + ' km</b> <small style="color:#64748b;">🔒</small><div style="color:#10b981;font-weight:700;">KES ' + Number(b.fee_kes || 0).toLocaleString() + '</div></div>', right));
      });
      root.appendChild(zCard);
    }
  }

  if (hasOnsite) {
    let sq = db.from("business_spots").select("*").eq("business_id", biz.business_id);
    sq = user.branch_id ? sq.eq("branch_id", user.branch_id) : sq.is("branch_id", null);
    const { data } = await sq.order("spot_code");
    cachedSpots = data || new Array();
    const c = elCard("🏠 Manage " + resNoun + "s (" + locTitle + ")");
    c.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:10px;"><input id="spotCode" placeholder="Code (T05)" style="width:35%;" /><input id="spotLabel" placeholder="Label (' + resNoun + ' 05)" style="flex:1;" /></div><input id="spotZone" placeholder="Area / Section" /><button onclick="addSpot()" class="btn-primary">Add ' + resNoun + '</button>');
    cachedSpots.forEach(s => c.appendChild(elRow('<span><b>' + s.spot_label + '</b> <span style="color:#94a3b8;">(' + s.spot_code + ')</span></span>', '<button data-l="' + encodeURIComponent(s.spot_label) + '" onclick="deleteSpot(\'' + s.spot_id + '\',decodeURIComponent(this.dataset.l))" class="btn-exit">Remove</button>')));
    root.appendChild(c);
  }
}
