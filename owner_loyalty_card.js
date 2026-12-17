function renderLoyaltyRulesCard(root) {
  if (biz.enable_loyalty !== true) return;
  const loy = elCard("🎁 Loyalty Point Rules");
  loy.insertAdjacentHTML("beforeend", '<div style="display:flex;gap:8px;"><div style="flex:1;"><label class="fld-lbl">KES per 1 Pt</label><input id="loyKesPerPt" type="number" value="' + (biz.loyalty_kes_per_point || 100) + '" /></div><div style="flex:1;"><label class="fld-lbl">1 Pt = KES</label><input id="loyPtVal" type="number" value="' + (biz.loyalty_point_value_kes || 1) + '" /></div><div style="flex:1;"><label class="fld-lbl">Min Redeem</label><input id="loyMinRed" type="number" value="' + (biz.loyalty_min_redeem || 50) + '" /></div></div><button onclick="saveLoyaltyRates()" class="btn-primary">Save Loyalty Rules</button>');
  root.appendChild(loy);
}
