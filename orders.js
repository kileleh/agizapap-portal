function isLocationGpsMissing() {
  if (!biz || biz.enable_delivery === false) return false;
  if (user.branch_id) {
    const br = (bizBranches || new Array()).find(x => x.branch_id === user.branch_id);
    return br ? (!br.branch_lat || !br.branch_lng) : false;
  }
  return !biz.shop_lat || !biz.shop_lng;
}

function buildTabs() {
  const nav = document.getElementById("navTabs"); nav.innerHTML = "";
  nav.style.cssText = "display:grid;gap:6px;padding:6px;margin:12px 16px 0;background:var(--card);border:1px solid var(--bdr);border-radius:16px;max-width:1008px;";
  const isOwner = user.role === "OWNER";
  const tabs = [["Orders", "📋", lbl("order_noun", "Orders")]];
  if (isOwner && biz.enable_delivery !== false) tabs.push(["Deliveries", "🛵", "Deliveries"]);
  if (isOwner || user.perms?.can_manage_menu) tabs.push(["Catalog", "🏷️", lbl("catalog_noun", "Menu")]);
  if (isOwner || user.perms?.can_manage_menu) tabs.push(["Spots", "📍", "Zones"]);
  if (isOwner) tabs.push(["Settings", "⚙️", "Setup"]);
  nav.style.gridTemplateColumns = "repeat(" + tabs.length + ",minmax(0,1fr))";
  tabs.forEach(([id, ico, label]) => {
    const b = document.createElement("button"); b.id = "nav" + id; b.className = "tab-btn";
    b.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:10px 4px;border-radius:12px;font-size:11px;font-weight:700;";
    b.innerHTML = '<span style="font-size:16px;line-height:1;">' + ico + '</span><span>' + label + '</span>';
    b.onclick = () => showTab(id); nav.appendChild(b);
  });
  showTab(isOwner && isLocationGpsMissing() ? "Spots" : "Orders");
}

function showTab(id) {
  const isOwner = user.role === "OWNER", gpsMissing = isLocationGpsMissing();
  if (gpsMissing && isOwner && id !== "Spots") { toast("🔒 Pin your Shop/Branch GPS first to unlock the portal", true); id = "Spots"; }
  ["Orders", "Deliveries", "Catalog", "Spots", "Settings", "SuperAdmin"].forEach(t => {
    const el = document.getElementById("tab" + t), nb = document.getElementById("nav" + t);
    if (el) el.classList.toggle("hidden", t !== id);
    if (nb) { nb.classList.toggle("active", t === id); nb.style.opacity = (gpsMissing && isOwner && t !== "Spots") ? "0.4" : "1"; }
  });
  if (gpsMissing && !isOwner) { document.getElementById("ordersList").innerHTML = '<div class="order-card" style="text-align:center;border-color:#f59e0b;"><h3 style="color:#fbbf24;margin-bottom:6px;">🔒 Location GPS Not Set</h3><p style="font-size:13px;color:#cbd5e1;">Ask your Business Owner to sign in and pin the Shop/Branch GPS location before taking orders.</p></div>'; return; }
  if (id === "Orders") renderOrders();
  if (id === "Deliveries" && typeof renderDeliveriesTab === "function") renderDeliveriesTab();
  if (id === "Catalog" && typeof renderCatalogTab === "function") renderCatalogTab();
  if (id === "Spots" && typeof renderSpotsTab === "function") renderSpotsTab();
  if (id === "Settings" && typeof renderSettingsTab === "function") renderSettingsTab();
}
