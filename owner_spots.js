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
    const maxKm = Number(biz.max_delivery_km ?? 5);
    const gps = elCard("📍 Shop GPS & Base Radius");
    const pinStatus = biz.shop_lat ? '✅ Pinned (' + Number(biz.shop_lat).toFixed(4) + ', ' + Number(biz.shop_lng).toFixed(4) + ')' : '⚠️ Not pinned yet';
    gps.insertAdjacentHTML("beforeend", '<p style="font-size:12px;color:#94a3b8;margin-bottom:10px;">' + pinStatus + '</p><label class="fld-lbl">Base Delivery Distance (0 to Max Km)</label><input id="delivMaxKm" type="number" step="0.5" value="' + maxKm + '" /><button onclick="saveShopGpsAndMaxKm()" class="btn-primary">📍 Pin Shop Location & Set Base Km</button>');
    root.appendChild(gps);

    const bands = typeof getNormalizedBands === "function" ? getNormalizedBands() : [{ from_km: 0, to_km: maxKm, fee_kes: 0 }];
    const lastTo = bands.at(-1).to_km;
    const zCard = elCard("🛵 Distance Delivery Zones (" + bands.length + ")");
    zCard.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Start Km (Locked)</label><input id="bandFromKm" type="number" value="' + lastTo + '" readonly style="opacity:0.65;cursor:not-allowed;" /></div><div style="flex:1;"><label class="fld-lbl">End Km</label><input id="bandToKm" type="number" step="0.5" placeholder="' + (lastTo + 5) + '" /></div><div style="flex:1;"><label class="fld-lbl">Fee (KES)</label><input id="bandFeeKes" type="number" placeholder="150" /></div></div><button onclick="addDistanceBand()" class="btn-primary">➕ Add Distance Tier</button>');
    bands.forEach((b, idx) => {
      const editBtn = '<button onclick="editBandFee(' + idx + ')" class="btn-sm" style="height:32px;">✏️ Price</button>';
      const right = idx === 0 ? '<div style="display:flex;gap:6px;align-items:center;">' + editBtn + '<span class="badge">Base</span></div>' : '<div style="display:flex;gap:6px;align-items:center;">' + editBtn + '<button onclick="removeDistanceBand(' + idx + ')" class="btn-exit" style="height:32px;">Remove</button></div>';
      zCard.appendChild(elRow('<div><b>' + b.from_km + ' km → ' + b.to_km + ' km</b> <small style="color:#64748b;">🔒</small><div style="color:#10b981;font-weight:700;">KES ' + Number(b.fee_kes || 0).toLocaleString() + '</div></div>', right));
    });
    root.appendChild(zCard);
  }
}
