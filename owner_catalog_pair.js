function renderCatalogPairTab(root) {
  const pc = elCard("🍟 Link Optional Add-Ons to Main Items");
  const cats = Array.from(new Set(cachedItems.map(x => (x.category || "").trim()).filter(Boolean)));
  const mainOpts = '<option value="">-- Pick Main Item or Category --</option>' + cats.map(c => '<option value="CAT:' + c + '">📁 Category: ' + c + '</option>').join("") + cachedItems.map(x => '<option value="ITEM:' + x.item_id + '">🍽️ ' + x.item_name + ' (' + (x.category || 'General') + ')</option>').join("");
  const addonOpts = '<option value="">-- Pick Related Add-On Item --</option>' + cachedItems.map(x => '<option value="' + x.item_id + '">' + x.item_name + ' (KES ' + x.price_kes + ')</option>').join("");
  pc.insertAdjacentHTML("beforeend", '<label class="fld-lbl">1. Main Item or Category</label><select id="pairMainTarget">' + mainOpts + '</select><label class="fld-lbl">2. Optional Related Add-On Item</label><select id="pairAddonItem">' + addonOpts + '</select><button onclick="linkRelatedAddon()" class="btn-primary">➕ Link Add-On</button>');
  root.appendChild(pc);

  const linkedItems = cachedItems.filter(x => Array.isArray(x.related_item_ids) && x.related_item_ids.length > 0);
  const listCard = elCard("🔗 Active Item Add-On Links (" + linkedItems.length + ")");
  if (!linkedItems.length) listCard.insertAdjacentHTML("beforeend", '<p style="color:#64748b;font-size:13px;">No add-ons linked yet. Items without add-ons automatically skip the add-on step on WhatsApp.</p>');
  linkedItems.forEach(main => {
    const ids = Array.isArray(main.related_item_ids) ? main.related_item_ids : new Array();
    const pills = ids.map(aid => {
      const sub = cachedItems.find(x => x.item_id === aid);
      return sub ? '<span class="badge" style="margin:3px 4px 0 0;">' + sub.item_name + ' (KES ' + sub.price_kes + ') <b onclick="unlinkRelatedAddon(\'' + main.item_id + '\',\'' + aid + '\')" style="color:#fca5a5;cursor:pointer;margin-left:4px;">✕</b></span>' : '';
    }).join("");
    listCard.appendChild(elRow('<div style="flex:1;"><b>' + main.item_name + '</b> <small style="color:#94a3b8;">(' + (main.category || 'General') + ')</small><div style="margin-top:4px;display:flex;flex-wrap:wrap;">' + pills + '</div></div>', ''));
  });
  root.appendChild(listCard);
}
