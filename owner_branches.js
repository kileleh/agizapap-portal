let cachedBranches = new Array();

async function renderBranchesCard(root) {
  if (!biz) return;
  if (biz.branch_mode === "SEPARATE_WA") {
    const rootId = biz.parent_business_id || biz.business_id;
    const { data: sibs } = await db.from("businesses").select("business_id,business_name,shop_lat,shop_lng,is_open_now").or("business_id.eq." + rootId + ",parent_business_id.eq." + rootId).order("created_at");
    const list = sibs || new Array();
    if (!list.length) return;
    const c = elCard("🔗 Branches (" + list.length + ")");
    list.forEach(s => {
      const pin = s.shop_lat ? "✅ (" + Number(s.shop_lat).toFixed(4) + ", " + Number(s.shop_lng).toFixed(4) + ")" : "⚠️ No GPS";
      const act = s.is_open_now !== false;
      const btns = '<div style="display:flex;gap:6px;"><button onclick="pinLinkedBranch(\'' + s.business_id + '\')" class="btn-sm btn-util">📍 Pin GPS</button><button onclick="toggleLinkedBranchActive(\'' + s.business_id + '\',' + (!act) + ')" class="' + (act ? "btn-sm btn-nav" : "btn-exit") + '" style="height:32px;padding:0 10px;">' + (act ? "Active" : "Inactive") + '</button></div>';
      c.appendChild(elRow('<div><b>' + s.business_name + '</b><div style="font-size:11px;color:#94a3b8;">' + pin + '</div></div>', btns));
    });
    root.appendChild(c); return;
  }

  const { data } = await db.from("business_branches").select("*").eq("business_id", biz.business_id).order("created_at");
  cachedBranches = data || new Array();
  if (!cachedBranches.length) return;
  const c = elCard("🏢 Branches (" + cachedBranches.length + ")");
  cachedBranches.forEach(br => {
    const pin = br.branch_lat ? "✅ (" + Number(br.branch_lat).toFixed(4) + ", " + Number(br.branch_lng).toFixed(4) + ")" : "⚠️ No GPS";
    const act = br.is_active !== false;
    const btns = '<div style="display:flex;gap:6px;"><button onclick="pinSharedBranch(\'' + br.branch_id + '\')" class="btn-sm btn-util">📍 Pin GPS</button><button onclick="toggleSharedBranchActive(\'' + br.branch_id + '\',' + (!act) + ')" class="' + (act ? "btn-sm btn-nav" : "btn-exit") + '" style="height:32px;padding:0 10px;">' + (act ? "Active" : "Inactive") + '</button></div>';
    c.appendChild(elRow('<div><b>' + br.branch_name + '</b><div style="font-size:11px;color:#94a3b8;">' + pin + '</div></div>', btns));
  });
  root.appendChild(c);
}

function pinSharedBranch(branchId) {
  if (!navigator.geolocation) return toast("GPS unavailable", true);
  toast("📡 Getting Branch GPS...");
  navigator.geolocation.getCurrentPosition(async (pos) => {
    await db.from("business_branches").update({ branch_lat: Number(pos.coords.latitude.toFixed(6)), branch_lng: Number(pos.coords.longitude.toFixed(6)) }).eq("branch_id", branchId);
    toast("📍 Branch GPS updated!"); await loadAllData(); renderSpotsTab();
  }, () => toast("⚠️ Enable browser location permission", true), { enableHighAccuracy: true, timeout: 10000 });
}

async function toggleSharedBranchActive(branchId, nextActive) {
  await db.from("business_branches").update({ is_active: nextActive }).eq("branch_id", branchId);
  toast(nextActive ? "✅ Branch activated" : "⏸️ Branch deactivated"); await loadAllData(true); renderSpotsTab();
}

function pinLinkedBranch(targetBizId) {
  if (!navigator.geolocation) return toast("GPS unavailable", true);
  toast("📡 Getting Branch GPS...");
  navigator.geolocation.getCurrentPosition(async (pos) => {
    await db.from("businesses").update({ shop_lat: Number(pos.coords.latitude.toFixed(6)), shop_lng: Number(pos.coords.longitude.toFixed(6)) }).eq("business_id", targetBizId);
    toast("📍 Branch GPS updated!"); await loadAllData(); renderSpotsTab();
  }, () => toast("⚠️ Enable browser location permission", true), { enableHighAccuracy: true, timeout: 10000 });
}

async function toggleLinkedBranchActive(targetBizId, nextActive) {
  await db.from("businesses").update({ is_open_now: nextActive }).eq("business_id", targetBizId);
  toast(nextActive ? "✅ Branch activated" : "⏸️ Branch deactivated"); await loadAllData(true); renderSpotsTab();
}
