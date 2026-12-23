function previewSelectedFile(inp) {
  const f = inp.files && inp.files.item(0);
  const lbl = document.getElementById("photoPickLabel");
  if (f && lbl) lbl.textContent = "Selected: " + f.name;
}

function startEditItem(id) { editItemId = id; setCatSub("ADD"); }
function cancelEdit() { editItemId = null; setCatSub("ITEMS"); }

async function uploadCatalogImage(file) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
  const path = biz.business_id + "/" + Date.now() + "." + ext;
  const { error } = await db.storage.from("catalog-images").upload(path, file, { upsert: true });
  if (error) throw new Error(error.message);
  return db.storage.from("catalog-images").getPublicUrl(path).data.publicUrl;
}

async function saveItem() {
  const name = document.getElementById("itemName").value.trim();
  const desc = document.getElementById("itemDesc") ? document.getElementById("itemDesc").value.trim() : "";
  const selCat = document.getElementById("itemCatSelect").value;
  const newCat = document.getElementById("itemNewCat") ? document.getElementById("itemNewCat").value.trim() : "";
  const cat = selCat === "__NEW__" ? (newCat || "General") : (selCat || "General");
  const price = Number(document.getElementById("itemPrice").value) || 0;
  if (!name || price <= 0) return toast("Enter item name and valid price", true);
  if (selCat === "__NEW__" && !newCat) return toast("Enter the new category name", true);
  if (!editItemId && cachedItems.some(x => (x.item_name || "").trim().toLowerCase() === name.toLowerCase())) {
    return toast("⚠️ '" + name + "' already exists in your menu!", true);
  }

  const btn = document.getElementById("saveItemBtn");
  if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try {
    let imgUrl = document.getElementById("itemImgUrl") ? document.getElementById("itemImgUrl").value.trim() : "";
    const fileInp = document.getElementById("itemPhotoFile");
    if (fileInp && fileInp.files && fileInp.files.item(0)) imgUrl = await uploadCatalogImage(fileInp.files.item(0));

    const stkEl = document.getElementById("itemStockQty");
    const payload = {
      business_id: biz.business_id,
      item_name: name,
      description: desc || null,
      category: cat,
      price_kes: price,
      image_url: imgUrl || null
    };
    if (stkEl) payload.stock_qty = Math.max(0, Number(stkEl.value) || 0);

    const { error } = editItemId
      ? await db.from("catalog_items").update(payload).eq("item_id", editItemId)
      : await db.from("catalog_items").insert({ ...payload, is_available: true, related_item_ids: new Array() });
    if (error) return toast(error.message, true);

    toast(editItemId ? "✅ Item updated!" : "✅ Item added!");
    editItemId = null; catSubTab = "ITEMS"; await renderCatalogTab();
  } catch (e) { toast("⚠️ " + e.message, true); }
  finally { if (btn) { btn.disabled = false; btn.textContent = "Save"; } }
}

async function toggleItemAvail(id, avail) {
  await db.from("catalog_items").update({ is_available: avail }).eq("item_id", id);
  toast(avail ? "Marked In Stock" : "Marked Out of Stock"); renderCatalogTab();
}

async function deleteItem(id, name) {
  if (!window.confirm("Delete '" + name + "'?")) return;
  await db.from("catalog_items").delete().eq("item_id", id);
  toast("Deleted"); renderCatalogTab();
}

async function linkRelatedAddon() {
  const target = document.getElementById("pairMainTarget").value;
  const addonId = document.getElementById("pairAddonItem").value;
  if (!target || !addonId) return toast("Select both a main item/category and an add-on item", true);
  const mains = target.startsWith("CAT:")
    ? cachedItems.filter(x => (x.category || "General") === target.slice(4) && x.item_id !== addonId)
    : cachedItems.filter(x => x.item_id === target.slice(5) && x.item_id !== addonId);
  if (!mains.length) return toast("⚠️ Choose a different main item than the add-on", true);
  for (const m of mains) {
    const cur = Array.isArray(m.related_item_ids) ? m.related_item_ids.slice() : new Array();
    if (!cur.includes(addonId)) {
      cur.push(addonId);
      await db.from("catalog_items").update({ related_item_ids: cur }).eq("item_id", m.item_id);
    }
  }
  toast("✅ Add-on linked!"); renderCatalogTab();
}

async function unlinkRelatedAddon(mainId, addonId) {
  const m = cachedItems.find(x => x.item_id === mainId); if (!m) return;
  const next = (Array.isArray(m.related_item_ids) ? m.related_item_ids : new Array()).filter(id => id !== addonId);
  await db.from("catalog_items").update({ related_item_ids: next }).eq("item_id", mainId);
  toast("Add-on removed"); renderCatalogTab();
}
