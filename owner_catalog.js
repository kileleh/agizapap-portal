async function renderOwner() {
  await renderCatalogTab();
  await renderSpotsTab();
  if (typeof renderSettingsTab === "function") renderSettingsTab();
}

async function renderCatalogTab() {
  const el = document.getElementById("tabCatalog");
  const catNoun = lbl("catalog_noun", "Catalog");
  const showPairing = biz.enable_item_pairing !== false;
  const showStock = biz.track_inventory_qty === true;
  const showImgs = biz.enable_item_images !== false;

  const { data: items, error } = await db
    .from("catalog_items")
    .select("*")
    .eq("business_id", biz.business_id)
    .order("created_at", { ascending: false });

  if (error) {
    el.innerHTML = '<div class="order-card" style="color:#fb7185;">Error loading catalog: ' + error.message + '</div>';
    return;
  }

  const list = items || [];
  const catSet = new Set();
  list.forEach(function(i) {
    const c = (i.category || "").trim();
    if (c) catSet.add(c);
  });
  if (catSet.size === 0) catSet.add("General");
  const existingCats = Array.from(catSet);

  const catOptionsHtml = existingCats.map(function(c) {
    return '<option value="' + c.replace(/"/g, "&quot;") + '">' + c + '</option>';
  }).join("") + '<option value="__NEW__">➕ Create New Category...</option>';

  const manageCatsHtml = existingCats.map(function(c) {
    const count = list.filter(function(i) { return (i.category || "General") === c; }).length;
    const enc = encodeURIComponent(c);
    const delBtn = c !== "General"
      ? '<button data-cat="' + enc + '" onclick="deleteCategory(decodeURIComponent(this.dataset.cat))" class="btn-exit">🗑️</button>'
      : '';
    return '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-top:1px solid #1e293b;gap:8px;">' +
      '<span style="font-size:13px;font-weight:700;">📂 ' + c + ' <span style="font-size:11px;color:#94a3b8;font-weight:400;">(' + count + ')</span></span>' +
      '<div style="display:flex;gap:6px;">' +
        '<button data-cat="' + enc + '" onclick="renameCategory(decodeURIComponent(this.dataset.cat))" class="btn-sm">✏️ Rename</button>' +
        delBtn +
      '</div></div>';
  }).join("");

  const itemsHtml = list.map(function(it) {
    const activeBg = it.is_available !== false ? "#065f46" : "#7f1d1d";
    const activeTxt = it.is_available !== false ? "✅ Active" : "⛔ Hidden";
    const picBtn = showImgs
      ? '<button onclick="toggleItemField(\'' + it.item_id + '\',\'show_image\',' + (it.show_image === false) + ')" class="btn-sm">' + (it.show_image !== false ? "🖼️ Pic ON" : "🚫 Pic OFF") + '</button>'
      : '';
    const photoLink = it.image_url
      ? '<a href="' + it.image_url + '" target="_blank" style="font-size:11px;color:#34d399;">🖼️ View Photo</a>'
      : '';
    return '<div class="order-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">' +
      '<div style="flex:1;">' +
        '<div style="font-weight:800;font-size:14px;">' + it.item_name + ' <span style="font-size:10px;color:#34d399;">[' + (it.item_role || "MAIN") + ']</span></div>' +
        '<div style="font-size:11px;color:#38bdf8;font-weight:600;">📂 ' + (it.category || "General") + '</div>' +
        '<div style="font-size:12px;color:#94a3b8;">KES ' + it.price_kes + (it.packaging_fee_kes > 0 ? " (+KES " + it.packaging_fee_kes + " pack)" : "") + (showStock ? " • Stock: " + (it.stock_qty || 0) : "") + '</div>' +
        photoLink +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;">' +
        '<button onclick="toggleItemField(\'' + it.item_id + '\',\'is_available\',' + (it.is_available === false) + ')" class="btn-sm" style="background:' + activeBg + ';color:#fff;">' + activeTxt + '</button>' +
        picBtn +
        '<button onclick="deleteCatalogItem(\'' + it.item_id + '\')" class="btn-exit">🗑️ Delete</button>' +
      '</div></div>';
  }).join("");

  el.innerHTML =
    '<div class="order-card">' +
      '<h3 style="font-size:15px;font-weight:800;margin-bottom:10px;">➕ Add New ' + catNoun + ' Item</h3>' +
      '<input id="newItemName" placeholder="Item / Service Name (e.g. Milk - A glass)" />' +
      '<label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:5px;">📂 Category / Section:</label>' +
      '<select id="newItemCatSelect" onchange="toggleNewCatInput()">' + catOptionsHtml + '</select>' +
      '<input id="newItemCatCustom" class="hidden" placeholder="Enter new category name (e.g. Beverages)" />' +
      '<div style="display:flex;gap:8px;">' +
        '<input id="newItemPrice" type="number" placeholder="Price (KES)" style="flex:1;" />' +
        '<input id="newItemPack" type="number" placeholder="Pack Fee (0)" style="flex:1;" />' +
      '</div>' +
      '<input id="newItemDesc" placeholder="Short description (optional)" />' +
      (showPairing ? '<select id="newItemRole"><option value="MAIN">Main Item / Service</option><option value="ADDON">Add-On / Accompaniment</option></select>' : '') +
      (showStock ? '<input id="newItemStock" type="number" placeholder="Available Stock Qty" />' : '') +
      (showImgs ? '<label style="display:block;font-size:11px;color:#94a3b8;margin-bottom:6px;">📸 Photo (auto-compressed):</label><input id="newItemFile" type="file" accept="image/*" style="padding:9px;font-size:12px;" />' : '') +
      '<button onclick="createCatalogItem()" id="saveItemBtn" class="btn-primary">Save to ' + catNoun + '</button>' +
    '</div>' +
    '<div class="order-card">' +
      '<h3 style="font-size:14px;font-weight:800;margin-bottom:6px;">🗂️ Manage Categories (' + existingCats.length + ')</h3>' +
      '<p style="font-size:11px;color:#94a3b8;margin-bottom:8px;">Rename typos or delete unneeded categories:</p>' +
      manageCatsHtml +
    '</div>' +
    '<div style="font-size:12px;color:#94a3b8;margin:12px 0 8px;font-weight:700;">Current ' + catNoun + ' (' + list.length + ')</div>' +
    '<div>' + itemsHtml + '</div>';
}

function toggleNewCatInput() {
  const sel = document.getElementById("newItemCatSelect").value;
  document.getElementById("newItemCatCustom").classList.toggle("hidden", sel !== "__NEW__");
}

async function renameCategory(oldName) {
  const newName = prompt("Rename category '" + oldName + "' to:", oldName);
  if (!newName || !newName.trim() || newName.trim() === oldName) return;
  const { error } = await db.from("catalog_items").update({ category: newName.trim() }).eq("business_id", biz.business_id).eq("category", oldName);
  if (error) return toast(error.message, true);
  toast("Renamed to " + newName.trim());
  await renderCatalogTab();
}

async function deleteCategory(catName) {
  if (!confirm("Remove category '" + catName + "'? Items will move to 'General'.")) return;
  const { error } = await db.from("catalog_items").update({ category: "General" }).eq("business_id", biz.business_id).eq("category", catName);
  if (error) return toast(error.message, true);
  toast("Category removed");
  await renderCatalogTab();
}

async function deleteCatalogItem(itemId) {
  if (!confirm("Permanently delete this item?")) return;
  const { error } = await db.from("catalog_items").delete().eq("item_id", itemId);
  if (error) return toast(error.message, true);
  toast("Item deleted");
  await renderCatalogTab();
}

function compressImage(file, maxWidth, quality) {
  return new Promise(function(resolve) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob(function(blob) { resolve(blob || file); }, "image/jpeg", quality);
      };
      img.onerror = function() { resolve(file); };
      img.src = e.target.result;
    };
    reader.onerror = function() { resolve(file); };
    reader.readAsDataURL(file);
  });
}

async function createCatalogItem() {
  const name = document.getElementById("newItemName").value.trim();
  const selCat = document.getElementById("newItemCatSelect").value;
  const customCat = document.getElementById("newItemCatCustom").value.trim();
  const category = selCat === "__NEW__" ? (customCat || "General") : selCat;
  const price = Number(document.getElementById("newItemPrice").value) || 0;
  const pack = Number(document.getElementById("newItemPack").value) || 0;
  const desc = document.getElementById("newItemDesc").value.trim();
  const roleEl = document.getElementById("newItemRole");
  const stockEl = document.getElementById("newItemStock");
  const fileEl = document.getElementById("newItemFile");

  if (!name || price <= 0) return toast("Enter item name and price", true);
  const btn = document.getElementById("saveItemBtn");
  btn.textContent = "Optimizing & Saving...";

  let imageUrl = null;
  if (fileEl && fileEl.files && fileEl.files[0]) {
    const compressedBlob = await compressImage(fileEl.files[0], 800, 0.75);
    const path = biz.business_id + "/" + Date.now() + ".jpg";
    const up = await db.storage.from("catalog-images").upload(path, compressedBlob, { contentType: "image/jpeg", upsert: true });
    if (up.error) { btn.textContent = "Save"; return toast("Upload error: " + up.error.message, true); }
    imageUrl = db.storage.from("catalog-images").getPublicUrl(path).data.publicUrl;
  }

  const { error } = await db.from("catalog_items").insert({
    business_id: biz.business_id,
    item_name: name,
    category: category,
    price_kes: price,
    packaging_fee_kes: pack,
    description: desc || null,
    item_role: roleEl ? roleEl.value : "MAIN",
    stock_qty: stockEl ? (Number(stockEl.value) || 0) : 100,
    image_url: imageUrl,
    show_image: Boolean(imageUrl),
    is_available: true
  });

  btn.textContent = "Save";
