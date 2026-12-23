function getNormalizedBands() {
  const maxKm = Math.max(0.5, Number(biz.max_delivery_km ?? 10));
  const raw = Array.isArray(biz.delivery_bands) && biz.delivery_bands.length
    ? biz.delivery_bands.slice()
    : [{ from_km: 0, to_km: maxKm, fee_kes: 0 }];
  raw.sort((a, b) => Number(a.to_km) - Number(b.to_km));
  let prev = 0;
  return raw.map((b, i) => {
    const to = i === raw.length - 1 ? maxKm : Math.min(maxKm, Math.max(prev + 0.5, Number(b.to_km)));
    const row = { from_km: prev, to_km: to, fee_kes: Number(b.fee_kes || 0) };
    prev = to;
    return row;
  });
}

async function saveBandsToDb(bands, extraPatch = {}) {
  const patch = { delivery_bands: bands, ...extraPatch };
  const { error } = await db.from("businesses").update(patch).eq("business_id", biz.business_id);
  if (error) return toast(error.message, true);
  Object.assign(biz, patch);
  toast("✅ Saved!");
  if (typeof buildTabs === "function") buildTabs();
  renderSpotsTab();
}

function saveShopGpsAndMaxKm() {
  const maxKm = Math.max(0.5, Number(document.getElementById("delivMaxKm").value) || 10);
  if (!navigator.geolocation) return toast("⚠️ GPS not supported on this browser", true);
  toast("📡 Getting Shop GPS...");
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      const bands = getNormalizedBands();
      if (bands.length) bands[bands.length - 1].to_km = maxKm;
      await saveBandsToDb(bands, {
        shop_lat: Number(pos.coords.latitude.toFixed(6)),
        shop_lng: Number(pos.coords.longitude.toFixed(6)),
        max_delivery_km: maxKm
      });
    },
    () => toast("⚠️ Allow location permission in your browser and try again", true),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

async function addDistanceBand() {
  const maxKm = Math.max(0.5, Number(biz.max_delivery_km ?? 10));
  const toKm = Number(document.getElementById("bandToKm").value);
  const fee = Math.max(0, Number(document.getElementById("bandFeeKes").value) || 0);
  if (!toKm || toKm <= 0 || toKm > maxKm) return toast("⚠️ Enter a breakpoint between 0.5 and " + maxKm + " km", true);
  const bands = getNormalizedBands().filter(b => Number(b.to_km) !== toKm);
  bands.push({ from_km: 0, to_km: toKm, fee_kes: fee });
  await saveBandsToDb(bands);
}

async function editBandFee(idx) {
  const bands = getNormalizedBands();
  if (!bands[idx]) return;
  const val = prompt("Delivery fee (KES) for " + bands[idx].from_km + " km → " + bands[idx].to_km + " km:", bands[idx].fee_kes);
  if (val === null) return;
  bands[idx].fee_kes = Math.max(0, Number(val) || 0);
  await saveBandsToDb(bands);
}

async function removeDistanceBand(idx) {
  const bands = getNormalizedBands();
  if (bands.length <= 1) return toast("⚠️ At least one distance band is required", true);
  bands.splice(idx, 1);
  await saveBandsToDb(bands);
}
