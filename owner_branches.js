let cachedBranches = new Array();

async function renderBranchesCard(root) {
  if (!biz) return;
  if (biz.branch_mode === "SEPARATE_WA") {
    const rootId = biz.parent_business_id || biz.business_id;
    const { data: sibs } = await db.from("businesses").select("business_id,business_name,shop_lat,shop_lng").or("business_id.eq." + rootId + ",parent_business_id.eq." + rootId).order("created_at");
    const list = sibs || new Array();
    if (list.length <= 1) return;
    const c = elCard("🔗 Linked Branches (" + list.length + ")");
    list.forEach(s => {
      const isCur = s.business_id === biz.business_id;
      const pin = s.shop_lat ? "✅ GPS Pinned" : "⚠️ No GPS";
      const btn = isCur ? '<span class="badge">Current</span>' : '<button onclick="switchLinkedBranch(\'' + s.business_id + '\')" class="btn-sm btn-nav">Switch →</button>';
      c.appendChild(elRow('<div><b>' + s.business_name + '</b><div style="font-size:11px;color:#94a3b8;">' + pin + '</div></div>', btn));
    });
    root.appendChild(c); return;
  }

  const { data } = await db.from("business_branches").select("*").eq("business_id", biz.business_id).order("created_at");
  cachedBranches = data || new Array();
  const c = elCard("🏢 Shared-WhatsApp Branches (" + cachedBranches.length + ")");
  c.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:8px;"><input id="newBranchName" placeholder="Add Branch (e.g. Kimulot)" style="flex:1;margin:0;" /><button onclick="addSharedBranch()" class="btn-primary" style="width:36%;height:46px;">📍 Add & Pin</button></div>');
  cachedBranches.forEach(br => {
    const pin = br.branch_lat ? "✅ (" + Number(br.branch_lat).toFixed(4) + ", " + Number(br.branch_lng).toFixed(4) + ")" : "⚠️ No GPS";
    c.appendChild(elRow('<div><b>' + br.branch_name + '</b><div style="font-size:11px;color:#94a3b8;">' + pin + '</div></div>', '<div style="display:flex;gap:6px;"><button onclick="pinSharedBranch(\'' + br.branch_id + '\')" class="btn-sm btn-util">📍 Re-Pin</button><button onclick="deleteSharedBranch(\'' + br.branch_id + '\')" class="btn-exit" style="height:32px;">Remove</button></div>'));
  });
  root.appendChild(c);
}

function switchLinkedBranch(targetBizId) {
  user.business_id = targetBizId;
  store.setItem("agizapap_user", JSON.stringify(user));
  loadAllData();
}

function addSharedBranch() {
  const name = document.getElementById("newBranchName").value.trim();
  if (!name) return toast("Enter branch name", true);
  if (!navigator.geolocation) return toast("GPS unavailable", true);
  toast("📡 Getting Branch GPS...");
  navigator.geolocation.getCurrentPosition(async (pos) => {
    const { error } = await db.from("business_branches").insert({ business_id: biz.business_id, branch_name: name, branch_lat: Number(pos.coords.latitude.toFixed(6)), branch_lng: Number(pos.coords.longitude.toFixed(6)), max_delivery_km: Number(biz.max_delivery_km || 10), delivery_bands: biz.delivery_bands || new Array() });
    if (error) return toast(error.message, true);
    toast("✅ Branch added & pinned!"); renderSpotsTab();
  }, () => toast("⚠️ Enable browser location permission", true), { enableHighAccuracy: true, timeout: 10000 });
}

function pinSharedBranch(branchId) {
  if (!navigator.geolocation) return toast("GPS unavailable", true);
  navigator.geolocation.getCurrentPosition(async (pos) => {
    await db.from("business_branches").update({ branch_lat: Number(pos.coords.latitude.toFixed(6)), branch_lng: Number(pos.coords.longitude.toFixed(6)) }).eq("branch_id", branchId);
    toast("📍 Branch GPS updated!"); renderSpotsTab();
  }, () => toast("⚠️ Enable browser location permission", true), { enableHighAccuracy: true, timeout: 10000 });
}

async function deleteSharedBranch(branchId) {
  if (!window.confirm("Remove this branch?")) return;
  await db.from("business_branches").delete().eq("branch_id", branchId);
  toast("Branch removed"); renderSpotsTab();
}
