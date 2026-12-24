async function renderSpotsTab() {
  const root = document.getElementById("tabSpots"); root.innerHTML = "";
  const hasOnsite = biz.enable_onsite !== false, hasDelivery = biz.enable_delivery !== false, resNoun = lbl("resource_noun", "Spot");
  const curBranch = user.branch_id ? (bizBranches || new Array()).find(x => x.branch_id === user.branch_id) : null;
  const locTitle = curBranch ? curBranch.branch_name : (biz.business_name + " (Main)");

  if (hasDelivery) {
    const curLat = curBranch ? curBranch.branch_lat : biz.shop_lat;
    const curLng = curBranch ? curBranch.branch_lng : biz.shop_lng;
    const maxKm = Math.max(0.5, Number((curBranch && curBranch.max_delivery_km) ?? biz.max_delivery_km ?? 10));
    const gps = elCard("📍 " + locTitle + " — GPS & Max Delivery Limit");
    const pinStatus = curLat && curLng ? '✅ Pinned (' + Number(curLat).toFixed(4) + ', ' + Number(curLng).toFixed(4) + ')' : '⚠️ Not pinned yet — pin location to unlock portal';
    gps.insertAdjacentHTML("beforeend", '<p style="font-size:12px;color:' + (curLat ? '#10b981' : '#fbbf24') + ';margin-bottom:10px;font-weight:600;">' + pinStatus + '</p><label class="fld-lbl">Maximum Delivery Distance (km)</label><input id="delivMaxKm" type="number" step="0.5" value="' + maxKm + '" /><button onclick="saveShopGpsAndMaxKm()" class="btn-primary">📍 Pin Live GPS & Save Max Km</button><div style="margin-top:12px;padding-top:12px;border-top:1px solid #1f293d;"><label class="fld-lbl">Or Paste Coordinates / Google Maps Link (Remote Setup)</label><div style="display:flex;gap:8px;"><input id="manualCoordsInp" placeholder="-0.4833, 35.2833 or Maps URL" style="flex:1;margin:0;" /><button onclick="saveManualCoordsAndMaxKm()" class="btn-sm btn-util" style="height:46px;white-space:nowrap;">Save Pin</button></div></div>');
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
