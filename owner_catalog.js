let cachedItems = new Array(), cachedGroups = new Array(), catSubTab = "ITEMS", editItemId = null;

function setCatSub(tab) { catSubTab = tab; renderCatalogTab(true); }
function openPhotoModal(title, url) { document.getElementById("imgModalTitle").textContent = title; document.getElementById("imgModalPreview").src = url; document.getElementById("imgModal").classList.remove("hidden"); }
function closePhotoModal() { document.getElementById("imgModal").classList.add("hidden"); }

function toggleNewCatInput(val) {
  const box = document.getElementById("newCatBox");
  if (box) box.classList.toggle("hidden", val !== "__NEW__");
}

async function renderOwner() {
  if (typeof renderCatalogTab === "function") await renderCatalogTab();
  if (typeof renderSpotsTab === "function") await renderSpotsTab();
  if (typeof renderSettingsTab === "function") await renderSettingsTab();
}

async function renderCatalogTab(skipFetch) {
  const root = document.getElementById("tabCatalog"); root.innerHTML = "";
  const catNoun = lbl("catalog_noun", "Menu"), hasImg = biz.enable_item_images !== false, hasPair = biz.enable_item_pairing !== false, hasStock = biz.track_inventory_qty === true;
  if (!skipFetch) {
    const [iRes, gRes] = await Promise.all([db.from("catalog_items").select("*").eq("business_id", biz.business_id).order("category"), db.from("pairing_groups").select("*").eq("business_id", biz.business_id).order("group_name")]);
    if (iRes.error) toast("⚠️ Catalog load error: " + iRes.error.message, true);
    cachedItems = iRes.data || new Array(); cachedGroups = gRes.data || new Array();
  }

  const nav = document.createElement("div"); nav.className = "sub-nav";
  nav.innerHTML = '<button onclick="setCatSub(\'ITEMS\')" class="tab-btn ' + (catSubTab === "ITEMS" ? "active" : "") + '">📋 ' + catNoun + ' (' + cachedItems.length + ')</button><button onclick="setCatSub(\'ADD\')" class="tab-btn ' + (catSubTab === "ADD" ? "active" : "") + '">' + (editItemId ? "✏️ Edit Item" : "➕ Add Item") + '</button>' + (hasPair ? '<button onclick="setCatSub(\'PAIR\')" class="tab-btn ' + (catSubTab === "PAIR" ? "active" : "") + '">🍟 Add-Ons (' + cachedGroups.length + ')</button>' : '');
  root.appendChild(nav);

  if (catSubTab === "ADD") {
    const ed = editItemId ? cachedItems.find(x => x.item_id === editItemId) : null;
    const f = elCard(ed ? "✏️ Edit " + ed.item_name : "➕ Add " + catNoun + " Item");
    const cats = Array.from(new Set(cachedItems.map(x => (x.category || "").trim()).filter(Boolean)));
    const curCat = ed && ed.category ? ed.category : (cats[0] || "General");
    const catOpts = (cats.length ? cats : ["General"]).map(c => '<option value="' + c + '"' + (c === curCat ? ' selected' : '') + '>' + c + '</option>').join("") + '<option value="__NEW__">➕ Create New Category...</option>';
    const grpOpts = '<option value="">-- No Add-On Subgroup --</option>' + cachedGroups.map(g => {
      const subTxt = Array.isArray(g.options) && g.options.length ? ' (' + g.options.map(o => o.name).join(', ') + ')' : '';
      return '<option value="' + g.group_id + '"' + (ed && ed.pairing_group_id === g.group_id ? ' selected' : '') + '>' + g.group_name + subTxt + '</option>';
    }).join("");
    const pairBlock = hasPair ? '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;"><label class="fld-lbl" style="margin:0;">Subgroup / Add-On Options</label><span onclick="setCatSub(\'PAIR\')" style="font-size:11px;color:#38bdf8;cursor:pointer;font-weight:600;">+ Manage Subgroups</span></div><select id="itemPairGrp">' + grpOpts + '</select>' : '';
    const imgHtml = hasImg ? '<input id="itemPhotoFile" type="file" accept="image/*" style="display:none;" onchange="previewSelectedFile(this)" /><input id="itemImgUrl" type="hidden" value="' + (ed && ed.image_url ? ed.image_url : '') + '" /><div onclick="document.getElementById(\'itemPhotoFile\').click()" class="upload-box"><div style="display:flex;align-items:center;gap:10px;"><span style="font-size:20px;">📷</span><div><div id="photoPickLabel" style="font-size:13px;font-weight:700;color:#f8fafc;">' + (ed && ed.image_url ? "Change Item Photo" : "Upload Item Photo") + '</div><div style="font-size:11px;color:#94a3b8;">Tap to choose from gallery or camera</div></div></div><span class="btn-sm" style="pointer-events:none;">Browse</span></div>' : '';
    const stkHtml = hasStock ? '<label class="fld-lbl">Available Stock Quantity</label><input id="itemStockQty" type="number" min="0" value="' + (ed && ed.stock_qty !== null ? ed.stock_qty : 20) + '" />' : '';
    f.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Item Name</label><input id="itemName" value="' + (ed ? ed.item_name : '') + '" placeholder="e.g. Nyama Choma" /><label class="fld-lbl">Category</label><select id="itemCatSelect" onchange="toggleNewCatInput(this.value)">' + catOpts + '</select><div id="newCatBox" class="hidden"><input id="itemNewCat" placeholder="Enter New Category Name" /></div><label class="fld-lbl">Price</label><div class="price-wrap"><span class="price-prefix">KES</span><input id="itemPrice" type="number" value="' + (ed ? ed.price_kes : '') + '" placeholder="500" /></div>' + stkHtml + pairBlock + imgHtml + '<button onclick="saveItem()" id="saveItemBtn" class="btn-primary">' + (ed ? "Update Item" : "Save to " + catNoun) + '</button>' + (ed ? '<button onclick="cancelEdit()" class="btn-exit" style="width:100%;margin-top:8px;">Cancel Edit</button>' : ''));
    root.appendChild(f); return;
  }

  if (catSubTab === "PAIR" && hasPair) {
    const pc = elCard("🍟 Subgroups & Add-On Options (" + cachedGroups.length + ")");
    pc.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Subgroup Name</label><input id="grpName" placeholder="e.g. Choose Side / Accompaniment" /><label class="fld-lbl">Selection Rule</label><select id="grpReq"><option value="false">Optional (0 or 1)</option><option value="true">Required (Must pick 1)</option></select><button onclick="addPairingGroup()" class="btn-primary">Create Subgroup</button>');
    cachedGroups.forEach(g => {
      const box = document.createElement("div"); box.style.cssText = "margin-top:14px;padding-top:12px;border-top:1px solid #1f293d;";
      const opts = Array.isArray(g.options) ? g.options : new Array();
      box.innerHTML = '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;"><b>' + g.group_name + ' <small style="color:#94a3b8;">(' + (g.is_required ? "Required" : "Optional") + ')</small></b><button onclick="deleteGroup(\'' + g.group_id + '\')" class="btn-exit">Delete</button></div><div style="display:flex;gap:8px;margin-bottom:8px;"><input id="optN_' + g.group_id + '" placeholder="Sub-item (e.g. Ugali / Chips)" style="flex:1;margin:0;" /><input id="optP_' + g.group_id + '" type="number" placeholder="+KES" style="width:28%;margin:0;" /><button onclick="addGroupOption(\'' + g.group_id + '\')" class="btn-sm">+</button></div>';
      opts.forEach((o, i) => box.insertAdjacentHTML("beforeend", '<div style="display:flex;justify-content:space-between;font-size:12px;color:#cbd5e1;padding:4px 0;"><span>• ' + o.name + ' (+KES ' + o.price_kes + ')</span><span onclick="removeGroupOption(\'' + g.group_id + '\',' + i + ')" style="color:#fca5a5;cursor:pointer;">✕</span></div>'));
      pc.appendChild(box);
    });
    root.appendChild(pc); return;
  }

  const listCard = elCard("📋 Current " + catNoun + " (" + cachedItems.length + ")");
  if (!cachedItems.length) listCard.insertAdjacentHTML("beforeend", '<p style="color:#64748b;font-size:13px;">No items yet. Tap <b>➕ Add Item</b> above.</p>');
  cachedItems.forEach(item => {
    const avail = item.is_available !== false, encN = encodeURIComponent(item.item_name), encU = encodeURIComponent(item.image_url || "");
    const grp = cachedGroups.find(g => g.group_id === item.pairing_group_id);
    const grpTag = grp ? '<div style="font-size:11px;color:#38bdf8;margin-top:3px;">🍟 ' + grp.group_name + (Array.isArray(grp.options) && grp.options.length ? ' (' + grp.options.map(o => o.name).join(', ') + ')' : '') + '</div>' : '';
    const hasPromo = Number(item.promo_price_kes || 0) > 0 && (!item.promo_expires_at || new Date(item.promo_expires_at) > new Date());
    const promoTag = hasPromo ? ' <span class="badge" style="background:rgba(245,158,11,0.16);color:#fbbf24;border-color:rgba(245,158,11,0.4);">🔥 KES ' + item.promo_price_kes + '</span>' : '';
    const photoBtn = hasImg && item.image_url ? '<span data-t="' + encN + '" data-u="' + encU + '" onclick="openPhotoModal(decodeURIComponent(this.dataset.t),decodeURIComponent(this.dataset.u))" style="color:#38bdf8;cursor:pointer;text-decoration:underline;margin-left:6px;">🖼️ View</span>' : '';
    const stkTag = hasStock ? ' • 📦 <b>' + (item.stock_qty ?? 0) + '</b> left' : '';
    listCard.appendChild(elRow('<div style="flex:1;min-width:0;"><b>' + item.item_name + '</b>' + promoTag + '<div style="font-size:12px;color:#94a3b8;margin-top:3px;">' + (item.category || 'General') + ' • <span style="color:#10b981;font-weight:700;">KES ' + item.price_kes + '</span>' + stkTag + photoBtn + '</div>' + grpTag + '</div>', '<div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;"><button onclick="setItemPromo(\'' + item.item_id + '\',' + item.price_kes + ')" class="btn-sm" style="height:34px;">🔥 Offer</button><button onclick="startEditItem(\'' + item.item_id + '\')" class="btn-sm" style="height:34px;">✏️</button><button onclick="toggleItemAvail(\'' + item.item_id + '\',' + (!avail) + ')" class="btn-sm" style="height:34px;background:' + (avail ? "#065f46" : "#7f1d1d") + ';color:#fff;border:none;">' + (avail ? "In" : "Out") + '</button><button data-n="' + encN + '" onclick="deleteItem(\'' + item.item_id + '\',decodeURIComponent(this.dataset.n))" class="btn-exit" style="height:34px;padding:0 10px;">🗑️</button></div>'));
  });
  root.appendChild(listCard);
}
