function renderCatalogPairTab(root) {
  const pc = elCard("🍟 Subgroups & Add-On Links (" + cachedGroups.length + ")");
  pc.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Subgroup Name</label><input id="grpName" placeholder="e.g. Choose Side / Accompaniment" /><label class="fld-lbl">Selection Rule</label><select id="grpReq"><option value="false">Optional (0 or 1)</option><option value="true">Required (Must pick 1)</option></select><button onclick="addPairingGroup()" class="btn-primary">Create Subgroup</button>');
  const cats = Array.from(new Set(cachedItems.map(x => (x.category || "").trim()).filter(Boolean)));
  const itemPickerOpts = '<option value="">-- Pick Existing Menu Item --</option>' + cachedItems.map(x => '<option value="' + x.item_id + '">' + x.item_name + ' (' + (x.category || 'General') + ' • KES ' + x.price_kes + ')</option>').join("");
  const targetOpts = '<option value="">-- Assign to Main Meal or Category --</option>' + cats.map(c => '<option value="CAT:' + c + '">📁 Entire Category: ' + c + '</option>').join("") + cachedItems.map(x => '<option value="ITEM:' + x.item_id + '">🍽️ Meal: ' + x.item_name + '</option>').join("");
  cachedGroups.forEach(g => {
    const box = document.createElement("div"); box.style.cssText = "margin-top:16px;padding-top:14px;border-top:1px solid #1f293d;";
    const opts = Array.isArray(g.options) ? g.options : new Array();
    const linkedMeals = cachedItems.filter(x => x.pairing_group_id === g.group_id);
    const linkedHtml = linkedMeals.length ? '<div style="font-size:11px;color:#38bdf8;margin-bottom:8px;">🍽️ Attached to: ' + linkedMeals.map(m => '<b>' + m.item_name + '</b> <span onclick="unlinkItemFromGroup(\'' + m.item_id + '\')" style="color:#fca5a5;cursor:pointer;">✕</span>').join(', ') + '</div>' : '';
    box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><b>' + g.group_name + ' <small style="color:#94a3b8;">(' + (g.is_required ? "Required" : "Optional") + ')</small></b><button onclick="deleteGroup(\'' + g.group_id + '\')" class="btn-exit" style="height:32px;">Delete</button></div>' + linkedHtml + '<div style="display:flex;gap:6px;margin-bottom:8px;"><select id="addOptItem_' + g.group_id + '" style="flex:1;margin:0;height:40px;font-size:12px;">' + itemPickerOpts + '</select><input id="addOptPrice_' + g.group_id + '" type="number" placeholder="Price*" style="width:24%;margin:0;height:40px;font-size:12px;" /><button onclick="addCatalogItemAsOption(\'' + g.group_id + '\')" class="btn-sm" style="height:40px;">+ Add</button></div>';
    opts.forEach((o, i) => box.insertAdjacentHTML("beforeend", '<div style="display:flex;justify-content:space-between;font-size:12px;color:#cbd5e1;padding:4px 0;"><span>• ' + o.name + ' (+KES ' + o.price_kes + ')</span><span onclick="removeGroupOption(\'' + g.group_id + '\',' + i + ')" style="color:#fca5a5;cursor:pointer;">✕</span></div>'));
    box.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:6px;margin-top:8px;"><select id="linkTarget_' + g.group_id + '" style="flex:1;margin:0;height:40px;font-size:12px;">' + targetOpts + '</select><button onclick="assignGroupToTarget(\'' + g.group_id + '\')" class="btn-sm" style="height:40px;background:#065f46;color:#fff;border:none;">Link</button></div>');
    pc.appendChild(box);
  });
  root.appendChild(pc);
}
