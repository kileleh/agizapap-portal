let menuQuery = "", menuCatFilter = "ALL";

const svgIco = (d, sz) => '<svg width="' + (sz || 14) + '" height="' + (sz || 14) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;">' + d + '</svg>';
const ICO = {
  list: svgIco('<path d="m3 17 2 2 4-4"/><path d="m3 7 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>', 18),
  search: svgIco('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>', 16),
  layers: svgIco('<path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/>', 13),
  check: svgIco('<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>', 13),
  xCircle: svgIco('<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>', 13),
  img: svgIco('<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>', 14),
  flame: svgIco('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>', 14),
  edit: svgIco('<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>', 14),
  trash: svgIco('<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>', 14)
};

function setMenuCat(cat) { menuCatFilter = cat; renderCatalogItemsList(); }
function onMenuSearch(val) { menuQuery = val.toLowerCase().trim(); renderCatalogItemsList(); }

function renderCatalogItemsList(root) {
  const host = root || document.getElementById("catalogListHost");
  if (!host) return;
  const catNoun = lbl("catalog_noun", "Menu"), hasImg = biz.enable_item_images !== false, hasStock = biz.track_inventory_qty === true;
  const cats = Array.from(new Set(cachedItems.map(x => (x.category || "General").trim()).filter(Boolean)));
  if (menuCatFilter !== "ALL" && !cats.includes(menuCatFilter)) menuCatFilter = "ALL";

  const filtered = cachedItems.filter(it => {
    const catOk = menuCatFilter === "ALL" || (it.category || "General").trim() === menuCatFilter;
    const qOk = !menuQuery || ((it.item_name || "") + " " + (it.category || "")).toLowerCase().includes(menuQuery);
    return catOk && qOk;
  });

  const pillsHtml = ["ALL", ...cats].map(c => {
    const active = c === menuCatFilter;
    const st = active ? "background:#10b981;color:#fff;border:1px solid #10b981;font-weight:600;" : "background:#182136;color:#94a3b8;border:1px solid #28354d;font-weight:500;";
    return '<button data-c="' + encodeURIComponent(c) + '" onclick="setMenuCat(decodeURIComponent(this.dataset.c))" style="' + st + 'height:32px;padding:0 14px;border-radius:999px;font-size:12px;white-space:nowrap;cursor:pointer;">' + (c === "ALL" ? "All" : c) + '</button>';
  }).join("");

  const cardsHtml = filtered.length ? filtered.map(item => {
    const avail = item.is_available !== false, encN = encodeURIComponent(item.item_name), encU = encodeURIComponent(item.image_url || "");
    const relIds = Array.isArray(item.related_item_ids) ? item.related_item_ids : new Array();
    const relNames = relIds.map(id => cachedItems.find(x => x.item_id === id)).filter(Boolean).map(x => x.item_name);
    const relHtml = relNames.length ? '<div style="display:flex;align-items:center;gap:5px;font-size:0.78rem;color:#94a3b8;margin-top:6px;">' + ICO.layers + '<span>Add-ons: ' + relNames.join(" • ") + '</span></div>' : "";
    const hasPromo = Number(item.promo_price_kes || 0) > 0 && (!item.promo_expires_at || new Date(item.promo_expires_at) > new Date());
    const priceHtml = hasPromo
      ? '<div style="text-align:right;"><span style="color:#fbbf24;font-weight:700;font-size:0.95rem;">KES ' + Number(item.promo_price_kes).toLocaleString() + '</span> <small style="color:#64748b;text-decoration:line-through;">KES ' + Number(item.price_kes).toLocaleString() + '</small></div>'
      : '<span style="color:#10b981;font-weight:700;font-size:0.95rem;">KES ' + Number(item.price_kes).toLocaleString() + '</span>';
    const stkStyle = avail ? "background:rgba(16,185,129,0.14);border:1px solid rgba(16,185,129,0.35);color:#10b981;" : "background:rgba(239,68,68,0.14);border:1px solid rgba(239,68,68,0.35);color:#fca5a5;";
    const stkPill = '<button onclick="toggleItemAvail(\'' + item.item_id + '\',' + (!avail) + ')" style="' + stkStyle + 'height:28px;padding:0 10px;border-radius:999px;font-size:11px;font-weight:600;display:inline-flex;align-items:center;gap:4px;cursor:pointer;">' + (avail ? ICO.check + '<span>In Stock</span>' : ICO.xCircle + '<span>Out of Stock</span>') + '</button>';
    const qtyTag = hasStock ? '<div style="font-size:11px;color:#94a3b8;margin-top:4px;">Stock: <b>' + (item.stock_qty ?? 0) + '</b> left</div>' : "";
    const photoBtn = hasImg && item.image_url ? '<button data-t="' + encN + '" data-u="' + encU + '" onclick="openPhotoModal(decodeURIComponent(this.dataset.t),decodeURIComponent(this.dataset.u))" style="height:34px;padding:0 10px;border-radius:8px;background:#182136;border:1px solid #28354d;color:#e2e8f0;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:6px;cursor:pointer;">' + ICO.img + '<span>View Photo</span></button>' : '<div></div>';
    return '<div style="background:#131a2a;border:1px solid #1f293d;border-radius:14px;padding:14px;margin-bottom:12px;"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;"><div style="min-width:0;flex:1;"><div style="font-size:1.02rem;font-weight:700;color:#f8fafc;line-height:1.3;">' + item.item_name + '</div><div style="margin-top:5px;"><span style="display:inline-block;background:#182136;color:#94a3b8;font-size:0.74rem;padding:2px 8px;border-radius:6px;">' + (item.category || "General") + '</span></div>' + relHtml + qtyTag + '</div><div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">' + priceHtml + stkPill + '</div></div><div style="display:flex;justify-content:space-between;align-items:center;margin-top:12px;padding-top:10px;border-top:1px solid rgba(31,41,61,0.7);">' + photoBtn + '<div style="display:flex;align-items:center;gap:8px;"><button onclick="setItemPromo(\'' + item.item_id + '\',' + item.price_kes + ')" style="height:34px;padding:0 10px;border-radius:8px;background:rgba(245,158,11,0.12);border:1px solid rgba(245,158,11,0.35);color:#fbbf24;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;cursor:pointer;">' + ICO.flame + '<span>Offer</span></button><button onclick="startEditItem(\'' + item.item_id + '\')" style="height:34px;padding:0 10px;border-radius:8px;background:#182136;border:1px solid #28354d;color:#f8fafc;font-size:12px;font-weight:600;display:inline-flex;align-items:center;gap:5px;cursor:pointer;">' + ICO.edit + '<span>Edit</span></button><button data-n="' + encN + '" onclick="deleteItem(\'' + item.item_id + '\',decodeURIComponent(this.dataset.n))" title="Delete" style="width:34px;height:34px;border-radius:8px;background:rgba(239,68,68,0.12);border:1px solid rgba(239,68,68,0.35);color:#fca5a5;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;">' + ICO.trash + '</button></div></div></div>';
  }).join("") : '<div style="text-align:center;padding:32px;color:#64748b;font-size:13px;">No matching items found.</div>';

  host.innerHTML = '<div style="display:flex;align-items:center;gap:8px;margin:4px 0 12px 0;color:#f8fafc;">' + ICO.list + '<h3 style="font-size:17px;font-weight:700;">Current ' + catNoun + ' (' + filtered.length + ')</h3></div><div style="position:relative;margin-bottom:12px;"><span style="position:absolute;left:12px;top:50%;transform:translateY(-50%);color:#64748b;display:flex;">' + ICO.search + '</span><input id="menuSearchBox" type="search" value="' + menuQuery.replace(/"/g, '&quot;') + '" oninput="onMenuSearch(this.value)" placeholder="Search menu items..." style="height:42px;width:100%;margin:0;padding:0 12px 0 38px;border-radius:10px;background:#0e1422;border:1px solid #28354d;font-size:13px;color:#f8fafc;" /></div><div style="display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding-bottom:12px;">' + pillsHtml + '</div>' + cardsHtml;
  const inp = document.getElementById("menuSearchBox");
  if (inp && document.activeElement !== inp && menuQuery) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
}
