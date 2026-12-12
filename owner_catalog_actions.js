function togNewCat() {
  document.getElementById("newItemCatCustom").classList.toggle("hidden", document.getElementById("newItemCatSelect").value !== "NEW_CAT");
}

async function renCat(oldN) {
  if (catBusy) return;
  const n = prompt("Rename '" + oldN + "' to:", oldN);
  if (!n || !n.trim()) return;
  const clean = n.trim();
  if (cachedItems.some(i => (i.category || "").trim().toLowerCase() === clean.toLowerCase() && (i.category || "").trim() !== oldN)) return toast("⚠️ Category already exists!", true);
  catBusy = true;
  try { await db.from("catalog_items").update({ category: clean }).eq("business_id", biz.business_id).eq("category", oldN); toast("Renamed!"); await renderCatalogTab(); } finally { catBusy = false; }
}

async function delCat(c) {
  if (catBusy || !window.confirm("⚠️ Delete category '" + c + "'? Items move to General.")) return;
  catBusy = true;
  try { await db.from("catalog_items").update({ category: "General" }).eq("business_id", biz.business_id).eq("category", c); toast("Removed"); await renderCatalogTab(); } finally { catBusy = false; }
}

async function delItem(id, name) {
  if (catBusy || !window.confirm("⚠️ Permanently delete '" + name + "'?")) return;
  catBusy = true;
  try { await db.from("catalog_items").delete().eq("item_id", id); toast("Deleted"); await renderCatalogTab(); } finally { catBusy = false; }
}

async function togItem(id, v) {
  if (catBusy) return toast("⏳ Saving previous change...", true);
  catBusy = true;
  const b = document.getElementById("itog_" + id);
  if (b) { b.disabled = true; b.textContent = "..."; }
  try { await db.from("catalog_items").update({ is_available: v }).eq("item_id", id); await renderCatalogTab(); } finally { catBusy = false; }
}

async function saveItem() {
  if (catBusy) return;
  const name = document.getElementById("newItemName").value.trim(), sel = document.getElementById("newItemCatSelect").value, customCat = document.getElementById("newItemCatCustom").value.trim();
  const cat = sel === "NEW_CAT" ? (customCat || "General") : sel, price = Number(document.getElementById("newItemPrice").value) || 0;
  const roleEl = document.getElementById("newItemRole"), stockEl = document.getElementById("newItemStock"), fileEl = document.getElementById("newItemFile");
  if (!name || price <= 0) return toast("Enter name and price", true);
  if (cachedItems.some(i => (i.item_name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ '" + name + "' already exists!", true);
  if (sel === "NEW_CAT" && customCat && cachedItems.some(i => (i.category || "").trim().toLowerCase() === customCat.toLowerCase())) return toast("⚠️ Category already exists!", true);
  catBusy = true;
  const btn = document.getElementById("saveItemBtn");
  if (btn) { btn.disabled = true; btn.textContent = "Saving..."; }
  try {
    let url = null;
    if (fileEl && fileEl.files && fileEl.files.item(0)) {
      const path = biz.business_id + "/" + Date.now() + ".jpg";
      const up = await db.storage.from("catalog-images").upload(path, fileEl.files.item(0), { upsert: true });
      if (up.error) return toast(up.error.message, true);
      url = db.storage.from("catalog-images").getPublicUrl(path).data.publicUrl;
    }
    const { error } = await db.from("catalog_items").insert({ business_id: biz.business_id, item_name: name, category: cat, price_kes: price, item_role: roleEl ? roleEl.value : "MAIN", stock_qty: stockEl ? (Number(stockEl.value) || 0) : 100, image_url: url, show_image: Boolean(url), is_available: true });
    if (error) return toast(error.message, true);
    toast("Saved!"); catSubTab = "ITEMS"; await renderCatalogTab();
  } finally { catBusy = false; if (btn) { btn.disabled = false; btn.textContent = "Save"; } }
}
