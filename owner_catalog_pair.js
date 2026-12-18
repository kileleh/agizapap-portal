let pairSelectedTarget = "";

function setPairTarget(val) {
  pairSelectedTarget = val;
  renderCatalogTab(true);
}

async function toggleAddonChip(addonId) {
  if (!pairSelectedTarget) return toast("Select a main item or category first", true);
  const mains = pairSelectedTarget.startsWith("CAT:")
    ? cachedItems.filter(x => (x.category || "General") === pairSelectedTarget.slice(4) && x.item_id !== addonId)
    : cachedItems.filter(x => x.item_id === pairSelectedTarget.slice(5) && x.item_id !== addonId);
  if (!mains.length) return;

  const allLinked = mains.every(m => Array.isArray(m.related_item_ids) && m.related_item_ids.includes(addonId));
  for (const m of mains) {
    const cur = Array.isArray(m.related_item_ids) ? m.related_item_ids.slice() : new Array();
    const next = allLinked ? cur.filter(id => id !== addonId) : (cur.includes(addonId) ? cur : [...cur, addonId]);
    m.related_item_ids = next;
    await db.from("catalog_items").update({ related_item_ids: next }).eq("item_id", m.item_id);
  }
  const sub = cachedItems.find(x => x.item_id === addonId);
  toast((allLinked ? "Removed " : "✅ Added ") + (sub ? sub.item_name : "add-on"));
  renderCatalogTab(true);
}

function renderCatalogPairTab(root) {
  const cats = Array.from(new Set(cachedItems.map(x => (x.category || "General").trim()).filter(Boolean)));
  if (!pairSelectedTarget && cachedItems.length) pairSelectedTarget = "ITEM:" + cachedItems.at(0).item_id;

  const mainOpts = cats.map(c => '<option value="CAT:' + c + '"' + (pairSelectedTarget === "CAT:" + c ? " selected" : "") + '>📁 Entire Category: ' + c + '</option>').join("") +
    cachedItems.map(x => '<option value="ITEM:' + x.item_id + '"' + (pairSelectedTarget === "ITEM:" + x.item_id ? " selected" : "") + '>🍽️ ' + x.item_name + ' (' + (x.category || "General") + ')</option>').join("");

  const mains = pairSelectedTarget.startsWith("CAT:")
    ? cachedItems.filter(x => (x.category || "General") === pairSelectedTarget.slice(4))
    : cachedItems.filter(x => x.item_id === pairSelectedTarget.slice(5));
  const mainIds = new Set(mains.map(m => m.item_id));
  const candidates = cachedItems.filter(x => !mainIds.has(x.item_id));

  const chipsHtml = candidates.length ? candidates.map(sub => {
    const active = mains.length > 0 && mains.every(m => Array.isArray(m.related_item_ids) && m.related_item_ids.includes(sub.item_id));
    const st = active
      ? "background:rgba(16,185,129,0.18);border:1px solid #10b981;color:#10b981;font-weight:700;"
      : "background:#182136;border:1px solid #28354d;color:#cbd5e1;font-weight:500;";
    return '<button onclick="toggleAddonChip(\'' + sub.item_id + '\')" style="' + st + 'padding:8px 12px;border-radius:10px;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><span>' + (active ? "✓" : "+") + '</span><span>' + sub.item_name + '</span><small style="opacity:0.75;">KES ' + sub.price_kes + '</small></button>';
  }).join("") : '<p style="color:#64748b;font-size:12px;">Add more menu items first to link them as add-ons.</p>';

  const pc = elCard("🍟 Fast 1-Tap Add-On Links");
  pc.style.gridColumn = "1 / -1";
  pc.insertAdjacentHTML("beforeend", '<label class="fld-lbl">1. Choose Main Item or Category</label><select onchange="setPairTarget(this.value)">' + mainOpts + '</select><label class="fld-lbl">2. Tap Items Below to Toggle Add-Ons Instantly</label><div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:4px;">' + chipsHtml + '</div>');
  root.appendChild(pc);
}
