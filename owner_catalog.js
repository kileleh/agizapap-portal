async function renderOwner() {
  await renderCatalogTab();
  await renderSpotsTab();
  if (typeof renderSettingsTab === "function") renderSettingsTab();
}

async function renderCatalogTab() {
  const el = document.getElementById("tabCatalog");
  const catNoun = lbl("catalog_noun", "Catalog");
  const { data } = await db.from("catalog_items").select("*").eq("business_id", biz.business_id).order("created_at", { ascending: false });
  const list = data || [];
  const cats = Array.from(new Set(list.map(i => (i.category || "").trim()).filter(Boolean)));
  if (!cats.length) cats.push("General");

  const opts = cats.map(c => `<option value="${c}">${c}</option>`).join("") + `<option value="NEW_CAT">+ New Category...</option>`;
  const catHtml = cats.map(c => {
    const enc = encodeURIComponent(c);
    const del = c !== "General" ? `<button data-c="${enc}" onclick="delCat(decodeURIComponent(this.dataset.c))" class="btn-exit">Delete</button>` : "";
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-top:1px solid #1e293b;"><b>${c}</b><div style="display:flex;gap:6px;"><button data-c="${enc}" onclick="renCat(decodeURIComponent(this.dataset.c))" class="btn-sm">Rename</button>${del}</div></div>`;
  }).join("");

  const itemHtml = list.map(it => {
    const bg = it.is_available !== false ? "#065f46" : "#7f1d1d";
    return `<div class="order-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;"><div><b>${it.item_name}</b><div style="font-size:11px;color:#38bdf8;">${it.category || "General"} • KES ${it.price_kes}</div></div><div style="display:flex;gap:6px;"><button onclick="togItem('${it.item_id}',${it.is_available === false})" class="btn-sm" style="background:${bg};color:#fff;">${it.is_available !== false ? "Active" : "Hidden"}</button><button onclick="delItem('${it.item_id}')" class="btn-exit">Delete</button></div></div>`;
  }).join("");

  el.innerHTML = `<div class="order-card"><h3 style="margin-bottom:8px;">Add ${catNoun} Item</h3><input id="newItemName" placeholder="Item Name" /><select id="newItemCatSelect" onchange="togNewCat()">${opts}</select><input id="newItemCatCustom" class="hidden" placeholder="New Category Name" /><input id="newItemPrice" type="number" placeholder="Price (KES)" /><select id="newItemRole"><option value="MAIN">Main Item</option><option value="ADDON">Add-On</option></select><input id="newItemFile" type="file" accept="image/*" /><button onclick="saveItem()" id="saveItemBtn" class="btn-primary">Save Item</button></div><div class="order-card"><h3 style="margin-bottom:6px;">Manage Categories (${cats.length})</h3>${catHtml}</div>${itemHtml}`;
}

function togNewCat() { document.getElementById("newItemCatCustom").classList.toggle("hidden", document.getElementById("newItemCatSelect").value !== "NEW_CAT"); }
async function renCat(o) { const n = prompt("Rename category to:", o); if (n && n.trim()) { await db.from("catalog_items").update({ category: n.trim() }).eq("business_id", biz.business_id).eq("category", o); toast("Renamed"); renderCatalogTab(); } }
async function delCat(c) { if (confirm("Move items to General?")) { await db.from("catalog_items").update({ category: "General" }).eq("business_id", biz.business_id).eq("category", c); toast("Removed"); renderCatalogTab(); } }
async function delItem(id) { if (confirm("Delete item?")) { await db.from("catalog_items").delete().eq("item_id", id); toast("Deleted"); renderCatalogTab(); } }
async function togItem(id, v) { await db.from("catalog_items").update({ is_available: v }).eq("item_id", id); renderCatalogTab(); }

async function saveItem() {
  const name = document.getElementById("newItemName").value.trim();
  const sel = document.getElementById("newItemCatSelect").value;
  const cat = sel === "NEW_CAT" ? (document.getElementById("newItemCatCustom").value.trim() || "General") : sel;
  const price = Number(document.getElementById("newItemPrice").value) || 0;
  const fileEl = document.getElementById("newItemFile");
  if (!name || price <= 0) return toast("Enter name and price", true);
  let url = null;
  if (fileEl.files && fileEl.files.item(0)) {
    const path = biz.business_id + "/" + Date.now() + ".jpg";
    const up = await db.storage.from("catalog-images").upload(path, fileEl.files.item(0), { upsert: true });
    if (up.error) return toast(up.error.message, true);
    url = db.storage.from("catalog-images").getPublicUrl(path).data.publicUrl;
  }
  const { error } = await db.from("catalog_items").insert({ business_id: biz.business_id, item_name: name, category: cat, price_kes: price, item_role: document.getElementById("newItemRole").value, image_url: url, show_image: Boolean(url), is_available: true });
  if (error) return toast(error.message, true);
  toast("Saved!"); renderCatalogTab();
}
