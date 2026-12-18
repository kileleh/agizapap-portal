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

    const pairEl = document.getElementById("itemPairGrp");
    const stkEl = document.getElementById("itemStockQty");
    const payload = {
      business_id: biz.business_id,
      item_name: name,
      category: cat,
      price_kes: price,
      image_url: imgUrl || null,
      pairing_group_id: pairEl && pairEl.value ? pairEl.value : null
    };
    if (stkEl) payload.stock_qty = Math.max(0, Number(stkEl.value) || 0);

    const { error } = editItemId
      ? await db.from("catalog_items").update(payload).eq("item_id", editItemId)
      : await db.from("catalog_items").insert({ ...payload, is_available: true });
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

async function addPairingGroup() {
  const name = document.getElementById("grpName").value.trim();
  const req = document.getElementById("grpReq").value === "true";
  if (!name) return toast("Enter subgroup name", true);
  const { error } = await db.from("pairing_groups").insert({ business_id: biz.business_id, group_name: name, is_required: req, options: new Array() });
  if (error) return toast(error.message, true);
  toast("✅ Subgroup created!"); renderCatalogTab();
}

async function deleteGroup(id) {
  if (!window.confirm("Delete this subgroup?")) return;
  await db.from("catalog_items").update({ pairing_group_id: null }).eq("pairing_group_id", id);
  await db.from("pairing_groups").delete().eq("group_id", id);
  toast("Subgroup deleted"); renderCatalogTab();
}

async function addCatalogItemAsOption(gid) {
  const itemId = document.getElementById("addOptItem_" + gid).value;
  if (!itemId) return toast("Select an existing menu item", true);
  const item = cachedItems.find(x => x.item_id === itemId); if (!item) return;
  const rawPrice = document.getElementById("addOptPrice_" + gid).value.trim();
  const price = rawPrice === "" ? Number(item.price_kes || 0) : Math.max(0, Number(rawPrice) || 0);
  const g = cachedGroups.find(x => x.group_id === gid); if (!g) return;
  const opts = Array.isArray(g.options) ? g.options.slice() : new Array();
  if (opts.some(o => o.item_id === item.item_id)) return toast("⚠️ Item already in this subgroup", true);
  opts.push({ item_id: item.item_id, name: item.item_name, price_kes: price });
  await db.from("pairing_groups").update({ options: opts }).eq("group_id", gid);
  toast("✅ " + item.item_name + " added as add-on!"); renderCatalogTab();
}

async function removeGroupOption(gid, idx) {
  const g = cachedGroups.find(x => x.group_id === gid); if (!g) return;
  const opts = (Array.isArray(g.options) ? g.options : new Array()).filter((_, i) => i !== idx);
  await db.from("pairing_groups").update({ options: opts }).eq("group_id", gid);
  toast("Add-on removed"); renderCatalogTab();
}

async function assignGroupToTarget(gid) {
  const val = document.getElementById("linkTarget_" + gid).value;
  if (!val) return toast("Select a main meal or category", true);
  if (val.startsWith("CAT:")) {
    const cat = val.slice(4);
    await db.from("catalog_items").update({ pairing_group_id: gid }).eq("business_id", biz.business_id).eq("category", cat);
    toast("✅ Linked to all items in " + cat + "!");
  } else if (val.startsWith("ITEM:")) {
    const itemId = val.slice(5);
    await db.from("catalog_items").update({ pairing_group_id: gid }).eq("item_id", itemId);
    toast("✅ Linked to main meal!");
  }
  renderCatalogTab();
}

async function unlinkItemFromGroup(itemId) {
  await db.from("catalog_items").update({ pairing_group_id: null }).eq("item_id", itemId);
  toast("Unlinked from meal"); renderCatalogTab();
}
