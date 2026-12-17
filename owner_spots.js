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
    const maxKm = Math.max(0.5, Number(biz.max_delivery_km ?? 10));
    const gps = elCard("📍 Shop GPS & Max Delivery Limit");
    const pinStatus = biz.shop_lat ? '✅ Pinned (' + Number(biz.shop_lat).toFixed(4) + ', ' + Number(biz.shop_lng).toFixed(4) + ')' : '⚠️ Not pinned yet';
    gps.insertAdjacentHTML("beforeend", '<p style="font-size:12px;color:#94a3b8;margin-bottom:10px;">' + pinStatus + '</p><label class="fld-lbl">Maximum Delivery Distance (km)</label><input id="delivMaxKm" type="number" step="0.5" value="' + maxKm + '" /><button onclick="saveShopGpsAndMaxKm()" class="btn-primary">📍 Pin Shop & Save Max Km</button>');
    root.appendChild(gps);

    const bands = typeof getNormalizedBands === "function" ? getNormalizedBands() : [];
    const nextFrom = bands.length ? Number(bands.at(-1).to_km) : 0;
    const isFull = nextFrom >= maxKm;
    const zCard = elCard("🛵 Distance Delivery Zones (0 → " + maxKm + " km)");
    if (isFull) {
      zCard.insertAdjacentHTML("beforeend", '<p style="font-size:12px;color:#10b981;font-weight:600;margin-bottom:8px;">✅ Full 0 km → ' + maxKm + ' km delivery range covered.</p>');
    } else {
      zCard.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">Start Km (Locked)</label><input id="bandFromKm" type="number" value="' + nextFrom + '" readonly style="opacity:0.65;cursor:not-allowed;" /></div><div style="flex:1;"><label class="fld-lbl">End Km (Max ' + maxKm + ')</label><input id="bandToKm" type="number" step="0.5" max="' + maxKm + '" placeholder="' + maxKm + '" /></div><div style="flex:1;"><label class="fld-lbl">Fee (KES)</label><input id="bandFeeKes" type="number" value="' + (bands.length === 0 ? 0 : "") + '" placeholder="150" /></div></div><button onclick="addDistanceBand()" class="btn-primary">➕ Add Distance Tier</button>');
    }
    bands.forEach((b, idx) => {
      const right = '<div style="display:flex;gap:6px;align-items:center;"><button onclick="editBandFee(' + idx + ')" class="btn-sm" style="height:32px;">✏️ Price</button><button onclick="removeDistanceBand(' + idx + ')" class="btn-exit" style="height:32px;">Remove</button></div>';
      zCard.appendChild(elRow('<div><b>' + b.from_km + ' km → ' + b.to_km + ' km</b> <small style="color:#64748b;">🔒</small><div style="color:#10b981;font-weight:700;">KES ' + Number(b.fee_kes || 0).toLocaleString() + '</div></div>', right));
    });
    root.appendChild(zCard);
  }
}
