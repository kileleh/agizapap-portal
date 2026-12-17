async function setItemPromo(itemId, basePrice) {
  const raw = prompt("Enter Offer Price in KES (must be less than KES " + basePrice + ", or 0 to remove offer):", "");
  if (raw === null) return;
  const promo = Number(raw);
  if (promo <= 0) {
    await db.from("catalog_items").update({ promo_price_kes: null, promo_expires_at: null }).eq("item_id", itemId);
    toast("Offer removed"); if (typeof renderCatalogTab === "function") renderCatalogTab(); return;
  }
  if (promo >= basePrice) return toast("⚠️ Offer price must be lower than KES " + basePrice, true);
  const hrs = Number(prompt("Valid for how many hours? (Leave 0 for no auto-expiry):", "24")) || 0;
  const exp = hrs > 0 ? new Date(Date.now() + hrs * 3600000).toISOString() : null;
  await db.from("catalog_items").update({ promo_price_kes: promo, promo_expires_at: exp }).eq("item_id", itemId);
  toast("🔥 Offer set at KES " + promo + "!"); if (typeof renderCatalogTab === "function") renderCatalogTab();
}

function getNormalizedBands() {
  const maxCap = Math.max(0.5, Number(biz.max_delivery_km ?? 10));
  const raw = Array.isArray(biz.delivery_bands) ? biz.delivery_bands.slice() : [];
  const clean = [];
  let cursor = 0;
  for (let i = 0; i < raw.length && cursor < maxCap; i++) {
    const span = Math.max(0.5, Number(raw[i].to_km) - Number(raw[i].from_km) || 1);
    const nextTo = Math.min(maxCap, Number((cursor + span).toFixed(2)));
    clean.push({ from_km: cursor, to_km: nextTo, fee_kes: Number(raw[i].fee_kes || 0) });
    cursor = nextTo;
  }
  return clean;
}

function saveShopGpsAndMaxKm() {
  if (!navigator.geolocation) return toast("GPS not supported on this device", true);
  navigator.geolocation.getCurrentPosition(async pos => {
    const maxKm = Math.max(0.5, Number(document.getElementById("delivMaxKm").value) || 10);
    biz.max_delivery_km = maxKm;
    const bands = getNormalizedBands();
    const patch = { shop_lat: pos.coords.latitude, shop_lng: pos.coords.longitude, max_delivery_km: maxKm, delivery_bands: bands };
    const { error } = await db.from("businesses").update(patch).eq("business_id", biz.business_id);
    if (error) return toast(error.message, true);
    Object.assign(biz, patch); toast("✅ Shop GPS & " + maxKm + " km max radius saved!"); renderSpotsTab();
  }, () => toast("⚠️ Enable Location/GPS permission", true), { enableHighAccuracy: true });
}

async function addDistanceBand() {
  const maxCap = Math.max(0.5, Number(biz.max_delivery_km ?? 10));
  const bands = getNormalizedBands();
  const lockedFrom = bands.length ? Number(bands.at(-1).to_km) : 0;
  if (lockedFrom >= maxCap) return toast("⚠️ Already reached max delivery limit (" + maxCap + " km)", true);
  const toKm = Number(document.getElementById("bandToKm").value);
  const fee = Math.max(0, Number(document.getElementById("bandFeeKes").value) || 0);
  if (isNaN(toKm) || toKm <= lockedFrom) return toast("⚠️ End km must be greater than " + lockedFrom + " km", true);
  if (toKm > maxCap) return toast("⚠️ End km cannot exceed max delivery distance (" + maxCap + " km)", true);
  bands.push({ from_km: lockedFrom, to_km: toKm, fee_kes: fee });
  const { error } = await db.from("businesses").update({ delivery_bands: bands }).eq("business_id", biz.business_id);
  if (error) return toast(error.message, true);
  biz.delivery_bands = bands; toast("✅ Added " + lockedFrom + "–" + toKm + " km tier!"); renderSpotsTab();
}

async function editBandFee(idx) {
  const bands = getNormalizedBands();
  const b = bands[idx]; if (!b) return;
  const raw = prompt("Fee (KES) for " + b.from_km + " km → " + b.to_km + " km:", b.fee_kes);
  if (raw === null) return;
  b.fee_kes = Math.max(0, Number(raw) || 0);
  const { error } = await db.from("businesses").update({ delivery_bands: bands }).eq("business_id", biz.business_id);
  if (error) return toast(error.message, true);
  biz.delivery_bands = bands; toast("✅ Band price updated!"); renderSpotsTab();
}

async function removeDistanceBand(idx) {
  const raw = getNormalizedBands().filter((_, i) => i !== idx);
  biz.delivery_bands = raw;
  const bands = getNormalizedBands();
  const { error } = await db.from("businesses").update({ delivery_bands: bands }).eq("business_id", biz.business_id);
  if (error) return toast(error.message, true);
  biz.delivery_bands = bands; toast("Tier removed & distances realigned"); renderSpotsTab();
}

async function saveLoyaltyRates() {
  const kesPerPt = Math.max(1, Number(document.getElementById("loyKesPerPt").value) || 100);
  const ptVal = Math.max(1, Number(document.getElementById("loyPtVal").value) || 1);
  const minRed = Math.max(1, Number(document.getElementById("loyMinRed").value) || 50);
  const patch = { loyalty_kes_per_point: kesPerPt, loyalty_point_value_kes: ptVal, loyalty_min_redeem: minRed };
  const { error } = await db.from("businesses").update(patch).eq("business_id", biz.business_id);
  if (error) return toast(error.message, true);
  Object.assign(biz, patch); toast("✅ Loyalty rules saved!");
}
