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

function saveShopGpsAndRates() {
  if (!navigator.geolocation) return toast("GPS not supported on this device", true);
  navigator.geolocation.getCurrentPosition(async pos => {
    const rate = Number(document.getElementById("delivRateKm").value) || 50;
    const minFee = Number(document.getElementById("delivMinFee").value) || 100;
    const patch = { shop_lat: pos.coords.latitude, shop_lng: pos.coords.longitude, rate_per_km: rate, min_delivery_fee: minFee };
    const { error } = await db.from("businesses").update(patch).eq("business_id", biz.business_id);
    if (error) return toast(error.message, true);
    Object.assign(biz, patch); toast("✅ Shop GPS & per-km rates saved!"); renderSpotsTab();
  }, () => toast("⚠️ Enable Location/GPS permission", true), { enableHighAccuracy: true });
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
