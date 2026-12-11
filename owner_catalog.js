let catSubTab = "ADD";
let cachedItems = new Array();

async function renderOwner() {
  await renderCatalogTab();
  await renderSpotsTab();
  if (typeof renderSettingsTab === "function") renderSettingsTab();
}

function setCatSub(sub) { catSubTab = sub; renderCatalogTab(); }
function openPhotoModal(name, url) {
  document.getElementById("imgModalTitle").textContent = name;
  document.getElementById("imgModalPreview").src = url;
  document.getElementById("imgModal").classList.remove("hidden");
}
function closePhotoModal() {
  document.getElementById("imgModal").classList.add("hidden");
  document.getElementById("imgModalPreview").src = "";
}

async function renderCatalogTab() {
  const el = document.getElementById("tabCatalog");
  const catNoun = lbl("catalog_noun", "Catalog");
  const { data } = await db.from("catalog_items").select("*").eq("business_id", biz.business_id).order("created_at", { ascending: false });
  cachedItems = data || new Array();
  const list = cachedItems;
  const cats = Array.from(new Set(list.map(i => (i.category || "").trim()).filter(Boolean)));
  if (!cats.length) cats.push("General");

  const subNav = `<div class="sub-nav">
    <button onclick="setCatSub('ADD')" class="tab-btn ${catSubTab === "ADD" ? "active" : ""}">➕ Add Item</button>
    <button onclick="setCatSub('ITEMS')" class="tab-btn ${catSubTab === "ITEMS" ? "active" : ""}">📋 Items (${list.length})</button>
    <button onclick="setCatSub('CATS')" class="tab-btn ${catSubTab === "CATS" ? "active" : ""}">🗂️ Categories (${cats.length})</button>
  </div>`;

  let bodyHtml = "";
  if (catSubTab === "ADD") {
    const opts = cats.map(c => `<option value="${c}">${c}</option>`).join("") + `<option value="NEW_CAT">+ New Category...</option>`;
    bodyHtml = `<div class="order-card">
      <h3 style="font-size:17px;font-weight:700;margin-bottom:14px;">➕ Add New ${catNoun} Item</h3>
      <label class="fld-lbl">Item Name</label><input id="newItemName" type="text" placeholder="e.g., Classic Beef Burger" />
      <label class="fld-lbl">Category</label><select id="newItemCatSelect" onchange="togNewCat()">${opts}</select>
      <input id="newItemCatCustom" class="hidden" type="text" placeholder="New Category Name" />
      <label class="fld-lbl">Price</label><div class="price-wrap"><span class="price-prefix">KES</span><input id="newItemPrice" type="number" placeholder="0" /></div>
      <label class="fld-lbl">Item Type</label><select id="newItemRole"><option value="MAIN">Main Item</option><option value="ADDON">Add-On / Side</option></select>
      <label class="fld-lbl">Item Photo</label>
      <label for="newItemFile" class="upload-box"><div><div id="uploadTitle" style="font-size:13px;font-weight:600;">Upload Photo</div><div style="font-size:11px;color:#94a3b8;">PNG, JPG or WEBP</div></div><span style="font-size:18px;">📸</span></label>
      <input id="newItemFile" type="file" accept="image/*" class="hidden" onchange="document.getElementById('uploadTitle').textContent = this.files.item(0) ? this.files.item(0).name : 'Upload Photo'" />
      <button onclick="saveItem()" id="saveItemBtn" class="btn-primary">Save to ${catNoun}</button>
    </div>`;
  } else if (catSubTab === "CATS") {
    const catHtml = cats.map(c => {
      const cnt = list.filter(i => (i.category || "General") === c).length;
      const enc = encodeURIComponent(c);
      const del = c !== "General" ? `<button data-c="${enc}" onclick="delCat(decodeURIComponent(this.dataset.c))" class="btn-exit">Delete</button>` : "";
      return `<div style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-top:1px solid #1f293d;"><span><b>📂 ${c}</b> <small style="color:#94a3b8;">(${cnt})</small></span><div style="display:flex;gap:6px;"><button data-c="${enc}" onclick="renCat(decodeURIComponent(this.dataset.c))" class="btn-sm">Rename</button>${del}</div></div>`;
    }).join("");
    bodyHtml = `<div class="order-card"><h3 style="font-size:16px;font-weight:700;margin-bottom:8px;">🗂️ Manage Categories (${cats.length})</h3>${catHtml}</div>`;
  } else {
    bodyHtml = list.map(it => {
      const bg = it.is_available !== false ? "#065f46" : "#7f1d1d";
      const encN = encodeURIComponent(it.item_name), encU = it.image_url ? encodeURIComponent(it.image_url) : "";
      const thumb = it.image_url ? `<img src="${it.image_url}" data-n="${encN}" data-u="${encU}" onclick="openPhotoModal(decodeURIComponent(this.dataset.n),decodeURIComponent(this.dataset.u))" style="width:48px;height:48px;border-radius:10px;object-fit:cover;border:1px solid #28354d;cursor:pointer;" />` : `<div style="width:48px;height:48px;border-radius:10px;background:#182136;display:flex;align-items:center;justify-content:center;font-size:18px;">🍽️</div>`;
      const pBtn = it.image_url ? `<button data-n="${encN}" data-u="${encU}" onclick="openPhotoModal(decodeURIComponent(this.dataset.n),decodeURIComponent(this.dataset.u))" class="btn-sm" style="padding:4px 8px;font-size:11px;margin-top:4px;">🖼️ Preview</button>` : "";
      return `<div class="order-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;"><div style="display:flex;align-items:center;gap:10px;flex:1;">${thumb}<div><b>${it.item_name}</b><div style="font-size:12px;color:#38bdf8;">${it.category || "General"} • KES ${it.price_kes}</div>${pBtn}</div></div><div style="display:flex;flex-direction:column;gap:6px;"><button onclick="togItem('${it.item_id}',${it.is_available === false})" class="btn-sm" style="background:${bg};color:#fff;border:none;">${it.is_available !== false ? "Active" : "Hidden"}</button><button data-n="${encN}" onclick="delItem('${it.item_id}',decodeURIComponent(this.dataset.n))" class="btn-exit">Delete</button></div></div>`;
    }).join("");
  }
  el.innerHTML = subNav + bodyHtml;
}

function togNewCat() { document.getElementById("newItemCatCustom").classList.toggle("hidden", document.getElementById("newItemCatSelect").value !== "NEW_CAT"); }
async function renCat(oldN) { const n = prompt("Rename '" + oldN + "' to:", oldN); if (!n || !n.trim()) return; const clean = n.trim(); if (cachedItems.some(i => (i.category || "").trim().toLowerCase() === clean.toLowerCase() && (i.category || "").trim() !== oldN)) return toast("⚠️ Category already exists!", true); await db.from("catalog_items").update({ category: clean }).eq("business_id", biz.business_id).eq("category", oldN); toast("Renamed!"); renderCatalogTab(); }
async function delCat(c) { if (!window.confirm("⚠️ Delete category '" + c + "'? Items move to General.")) return; await db.from("catalog_items").update({ category: "General" }).eq("business_id", biz.business_id).eq("category", c); toast("Removed"); renderCatalogTab(); }
async function delItem(id, name) { if (!window.confirm("⚠️ Permanently delete '" + name + "'?")) return; await db.from("catalog_items").delete().eq("item_id", id); toast("Deleted"); renderCatalogTab(); }
async function togItem(id, v) { await db.from("catalog_items").update({ is_available: v }).eq("item_id", id); renderCatalogTab(); }

async function saveItem() {
  const name = document.getElementById("newItemName").value.trim(), sel = document.getElementById("newItemCatSelect").value, customCat = document.getElementById("newItemCatCustom").value.trim();
  const cat = sel === "NEW_CAT" ? (customCat || "General") : sel, price = Number(document.getElementById("newItemPrice").value) || 0, fileEl = document.getElementById("newItemFile");
  if (!name || price <= 0) return toast("Enter name and price", true);
  if (cachedItems.some(i => (i.item_name || "").trim().toLowerCase() === name.toLowerCase())) return toast("⚠️ '" + name + "' already exists!", true);
  if (sel === "NEW_CAT" && customCat && cachedItems.some(i => (i.category || "").trim().toLowerCase() === customCat.toLowerCase())) return toast("⚠️ Category already exists!", true);
  let url = null;
  if (fileEl.files && fileEl.files.item(0)) {
    const path = biz.business_id + "/" + Date.now() + ".jpg";
    const up = await db.storage.from("catalog-images").upload(path, fileEl.files.item(0), { upsert: true });
    if (up.error) return toast(up.error.message, true);
    url = db.storage.from("catalog-images").getPublicUrl(path).data.publicUrl;
  }
  const { error } = await db.from("catalog_items").insert({ business_id: biz.business_id, item_name: name, category: cat, price_kes: price, item_role: document.getElementById("newItemRole").value, image_url: url, show_image: Boolean(url), is_available: true });
  if (error) return toast(error.message, true);
  toast("Saved!"); catSubTab = "ITEMS"; renderCatalogTab();
}
