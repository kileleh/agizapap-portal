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

  const { data: items, error } = await db.from("catalog_items").select("*").eq("business_id", biz.business_id).order("created_at", { ascending: false });
  if (error) { el.innerHTML = '<div class="order-card">' + error.message + '</div>'; return; }

  const list = items || [];
  const cats = Array.from(new Set(list.map(i => (i.category || "").trim()).filter(Boolean)));
  if (!cats.length) cats.push("General");

  const opts = cats.map(c => `<option value="${c}">${c}</option>`).join("") + '<option value="__NEW__">➕ Create New Category...</option>';

  const catRows = cats.map(c => {
    const cnt = list.filter(i => (i.category || "General") === c).length;
    const enc = encodeURIComponent(c);
    const del = c !== "General" ? `<button data-c="${enc}" onclick="delCat(decodeURIComponent(this.dataset.c))" class="btn-exit">🗑️</button>` : "";
    return `<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-top:1px solid #1e293b;">
      <span style="font-size:13px;font-weight:700;">📂 ${c} (${cnt})</span>
      <div style="display:flex;gap:6px;"><button data-c="${enc}" onclick="renCat(decodeURIComponent(this.dataset.c))" class="btn-sm">✏️ Rename</button>${del}</div>
    </div>`;
  }).join("");

  const itemRows = list.map(it => {
    const bg = it.is_available !== false ? "#065f46" : "#7f1d1d";
    const pic = showImgs ? `<button onclick="togItem('${it.item_id}','show_image',${it.show_image === false})" class="btn-sm">${it.show_image !== false ? "🖼️ Pic ON" : "🚫 Pic OFF"}</button>` : "";
    const lnk = it.image_url ? `<a href="${it.image_url}" target="_blank" style="font-size:11px;color:#34d399;">🖼️ View Photo</a>` : "";
    return `<div class="order-card" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
      <div style="flex:1;">
        <div style="font-weight:800;font-size:14px;">${it.item_name} <span style="font-size:10px;color:#34d399;">[${it.item_role || "MAIN"}]</span></div>
        <div style="font-size:11px;color:#38bdf8;">📂 ${it.category || "General"}</div>
        <div style="font-size:12px;color:#94a3b8;">KES ${it.price_kes} ${showStock ? "• Stock: " + (it.stock_qty || 0) : ""}</div>
        ${lnk}
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        <button onclick="togItem('${it.item_id}','is_available',${it.is_available === false})" class="btn-sm" style="background:${bg};color:#fff;">${it.is_available !== false ? "✅ Active" : "⛔ Hidden"}</button>
        ${pic}
        <button onclick="delItem('${it.item_id}')" class="btn-exit">🗑️ Delete</button>
      </div>
    </div>`;
  }).join("");

  el.innerHTML = `<div class="order-card">
    <h3 style="font-size:15px;font-weight:800;margin-bottom:10px;">➕ Add New ${catNoun} Item</h3>
    <input id="newItemName" placeholder="Item / Service Name" />
    <select id="newItemCatSelect" onchange="togNewCat()">${opts}</select>
    <input id="newItemCatCustom" class="hidden" placeholder="New category name" />
    <div style="display:flex;gap:8px;"><input id="newItemPrice" type="number" placeholder="Price (KES)" style="flex:1;" /><input id="newItemPack" type="number" placeholder="Pack Fee (0)" style="flex:1;" /></div>
    <input id="newItemDesc" placeholder="Short description (optional)" />
    ${showPairing ? '<select id="newItemRole"><option value="MAIN">Main Item</option><option value="ADDON">Add-On</option></select>' : ''}
    ${showStock ? '<input id="newItemStock" type="number" placeholder="Stock Qty" />' : ''}
    ${showImgs ? '<input id="newItemFile" type="file" accept="image/*" style="padding:9px;font-size:12px;" />' : ''}
    <button onclick="saveItem()" id="saveItemBtn" class="btn-primary">Save to ${catNoun}</button>
  </div>
  <div class="order-card"><h3 style="font-size:14px;font-weight:800;margin-bottom:6px;">🗂️ Manage Categories (${cats.length})</h3>${catRows}</div>
  <div style="font-size:12px;color:#94a3b8;margin:10px 0;font-weight:700;">Current ${catNoun} (${list.length})</div>${itemRows}`;
}

function togNewCat() {
  document.getElementById("newItemCatCustom").classList.toggle("hidden", document.getElementById("newItemCatSelect").value !== "__NEW__");
}

async function renCat(oldN) {
  const n = prompt("Rename '" + oldN + "' to:", oldN);
  if (!n || !n.trim() || n.trim() === oldN) return;
  await db.from("catalog_items").update({ category: n.trim() }).eq("business_id", biz.business_id).eq("category", oldN);
  toast("Renamed!"); renderCatalogTab();
}

async function delCat(c) {
  if (!confirm("Move '" + c + "' items to General?")) return;
  await db.from("catalog_items").update({ category: "General" }).eq("business_id", biz.business_id).eq("category", c);
  toast("Removed!"); renderCatalogTab();
}

async function delItem(id) {
  if (!confirm("Delete this item?")) return;
  await db.from("catalog_items").delete().eq("item_id", id);
  toast("Deleted!"); renderCatalogTab();
}

async function togItem(id, f, v) {
  await db.from("catalog_items").update({ [f]: v }).eq("item_id", id);
  toast("Updated!"); renderCatalogTab();
}

function shrinkImg(file) {
  return new Promise(res => {
    const r = new FileReader();
    r.onload = e => {
      const img = new Image();
      img.onload = () => {
        const sc = Math.min(1, 800 / img.width);
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => res(b || file), "image/jpeg", 0.75);
      };
      img.onerror = () => res(file); img.src = e.target.result;
    };
    r.onerror = () => res(file); r.readAsDataURL(file);
  });
}

async function saveItem() {
  const name = document.getElementById("newItemName").value.trim();
  const sel = document.getElementById("newItemCatSelect").value;
  const cat = sel === "__NEW__" ? (document.getElementById("newItemCatCustom").value.trim() || "General") : sel;
  const price = Number(document.getElementById("newItemPrice").value) || 0;
  const pack = Number(document.getElementById("newItemPack").value) || 0;
  const desc = document.getElementById("newItemDesc").value.trim();
  const roleEl = document.getElementById("newItemRole");
  const stockEl = document.getElementById("newItemStock");
  const fileEl = document.getElementById("newItemFile");

  if (!name || price <= 0) return toast("Enter name and price", true);
  const btn = document.getElementById("saveItemBtn");
  btn.textContent = "Saving...";

  let url = null;
  if (fileEl && fileEl.files && fileEl.files[0]) {
    const blob = await shrinkImg(fileEl.files[0]);
    const path = biz.business_id + "/" + Date.now() + ".jpg";
    const up = await db.storage.from("catalog-images").upload(path, blob, { contentType: "image/jpeg", upsert: true });
    if (up.error) { btn.textContent = "Save"; return toast(up.error.message, true); }
    url = db.storage.from("catalog-images").getPublicUrl(path).data.publicUrl;
  }

  const { error } = await db.from("catalog_items").insert({
    business_id: biz.business_id, item_name: name, category: cat, price_kes: price,
    packaging_fee_kes: pack, description: desc || null, item_role: roleEl ? roleEl.value : "MAIN",
    stock_qty: stockEl ? (Number(stockEl.value) || 0) : 100, image_url: url, show_image: Boolean(url), is_available: true
  });
  btn.textContent = "Save";
  if (error) return toast(error.message, true);
  toast("Saved under " + cat + "!"); renderCatalogTab();
}
