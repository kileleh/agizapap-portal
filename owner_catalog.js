let cachedItems = new Array(), catSubTab = "ITEMS", editItemId = null, menuQuery = "", menuCatFilter = "ALL";

function setCatSub(tab) { catSubTab = tab; renderCatalogTab(true); }
function setMenuCat(cat) { menuCatFilter = cat; renderCatalogTab(true); }
function onMenuSearch(val) { menuQuery = val.toLowerCase().trim(); renderCatalogTab(true); }
function openPhotoModal(title, url) { document.getElementById("imgModalTitle").textContent = title; document.getElementById("imgModalPreview").src = url; document.getElementById("imgModal").classList.remove("hidden"); }
function closePhotoModal() { document.getElementById("imgModal").classList.add("hidden"); }
function toggleNewCatInput(val) { const box = document.getElementById("newCatBox"); if (box) box.classList.toggle("hidden", val !== "__NEW__"); }

async function renderOwner() {
  if (typeof renderCatalogTab === "function") await renderCatalogTab();
  if (typeof renderSpotsTab === "function") await renderSpotsTab();
  if (typeof renderSettingsTab === "function") await renderSettingsTab();
}

async function renderCatalogTab(skipFetch) {
  const root = document.getElementById("tabCatalog"); root.innerHTML = "";
  const catNoun = lbl("catalog_noun", "Menu"), hasImg = biz.enable_item_images !== false, hasStock = biz.track_inventory_qty === true;
  if (!skipFetch) {
    const iRes = await db.from("catalog_items").select("*").eq("business_id", biz.business_id).order("category");
    if (iRes.error) toast("⚠️ Catalog load error: " + iRes.error.message, true);
    cachedItems = iRes.data || new Array();
  }

  const linkedCount = cachedItems.filter(x => Array.isArray(x.related_item_ids) && x.related_item_ids.length > 0).length;
  const nav = document.createElement("div"); nav.className = "sub-nav";
  nav.innerHTML = '<button onclick="setCatSub(\'ITEMS\')" class="tab-btn ' + (catSubTab === "ITEMS" ? "active" : "") + '">📋 ' + catNoun + ' (' + cachedItems.length + ')</button><button onclick="setCatSub(\'ADD\')" class="tab-btn ' + (catSubTab === "ADD" ? "active" : "") + '">' + (editItemId ? "✏️ Edit Item" : "➕ Add Item") + '</button><button onclick="setCatSub(\'PAIR\')" class="tab-btn ' + (catSubTab === "PAIR" ? "active" : "") + '">🍟 Add-Ons (' + linkedCount + ')</button>';
  root.appendChild(nav);

  if (catSubTab === "ADD") {
    const ed = editItemId ? cachedItems.find(x => x.item_id === editItemId) : null;
    const f = elCard(ed ? "✏️ Edit " + ed.item_name : "➕ Add " + catNoun + " Item");
    const cats = Array.from(new Set(cachedItems.map(x => (x.category || "").trim()).filter(Boolean)));
    const curCat = ed && ed.category ? ed.category : (cats.at(0) || "General");
    const catOpts = (cats.length ? cats : new Array("General")).map(c => '<option value="' + c + '"' + (c === curCat ? ' selected' : '') + '>' + c + '</option>').join("") + '<option value="__NEW__">➕ Create New Category...</option>';
    const imgHtml = hasImg ? '<input id="itemPhotoFile" type="file" accept="image/*" style="display:none;" onchange="previewSelectedFile(this)" /><input id="itemImgUrl" type="hidden" value="' + (ed && ed.image_url ? ed.image_url : '') + '" /><div onclick="document.getElementById(\'itemPhotoFile\').click()" class="upload-box"><div style="display:flex;align-items:center;gap:10px;"><span style="font-size:20px;">📷</span><div><div id="photoPickLabel" style="font-size:13px;font-weight:700;color:#f8fafc;">' + (ed && ed.image_url ? "Change Item Photo" : "Upload Item Photo") + '</div><div style="font-size:11px;color:#94a3b8;">Tap to choose from gallery or camera</div></div></div><span class="btn-sm" style="pointer-events:none;">Browse</span></div>' : '';
    const stkHtml = hasStock ? '<label class="fld-lbl">Available Stock Quantity</label><input id="itemStockQty" type="number" min="0" value="' + (ed && ed.stock_qty !== null ? ed.stock_qty : 20) + '" />' : '';
    f.insertAdjacentHTML("beforeend", '<label class="fld-lbl">Item Name</label><input id="itemName" value="' + (ed ? ed.item_name : '') + '" placeholder="e.g. Nyama Choma" /><label class="fld-lbl">Short Description (Optional)</label><input id="itemDesc" value="' + (ed && ed.description ? ed.description : '') + '" placeholder="e.g. Served with kachumbari & ugali" /><label class="fld-lbl">Category</label><select id="itemCatSelect" onchange="toggleNewCatInput(this.value)">' + catOpts + '</select><div id="newCatBox" class="hidden"><input id="itemNewCat" placeholder="Enter New Category Name" /></div><label class="fld-lbl">Price</label><div class="price-wrap"><span class="price-prefix">KES</span><input id="itemPrice" type="number" value="' + (ed ? ed.price_kes : '') + '" placeholder="500" /></div>' + stkHtml + imgHtml + '<button onclick="saveItem()" id="saveItemBtn" class="btn-primary">' + (ed ? "Update Item" : "Save to " + catNoun) + '</button>' + (ed ? '<button onclick="cancelEdit()" class="btn-exit" style="width:100%;margin-top:8px;">Cancel Edit</button>' : ''));
    root.appendChild(f); return;
  }

  if (catSubTab === "PAIR" && typeof renderCatalogPairTab === "function") { renderCatalogPairTab(root); return; }

  const host = document.createElement("div"); host.id = "catalogListHost"; host.style.gridColumn = "1 / -1";
  root.appendChild(host);
  if (typeof renderCatalogItemsList === "function") { renderCatalogItemsList(host); return; }
  const c = elCard("Current " + catNoun + " (" + cachedItems.length + ")");
  cachedItems.forEach(it => c.appendChild(elRow('<div><b>' + it.item_name + '</b><div style="font-size:12px;color:#94a3b8;">' + (it.category || "General") + ' • KES ' + it.price_kes + '</div></div>', '<button onclick="startEditItem(\'' + it.item_id + '\')" class="btn-sm">Edit</button>')));
  host.appendChild(c);
}
