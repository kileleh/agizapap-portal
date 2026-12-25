async function markCounterPaid(orderId) {
  const o = orders.find(x => x.order_id === orderId);
  if (!o) return;
  const { error } = await db.from("orders").update({
    order_status: "PAID",
    payment_method: o.payment_method || "CASH",
    paid_at: new Date().toISOString()
  }).eq("order_id", orderId);
  if (error) return toast(error.message, true);

  if (biz.track_inventory_qty === true && Array.isArray(o.items_json)) {
    for (const it of o.items_json) {
      const { data: row } = await db.from("catalog_items").select("stock_qty").eq("item_id", it.item_id).single();
      if (row) await db.from("catalog_items").update({ stock_qty: Math.max(0, Number(row.stock_qty || 0) - Number(it.qty || 1)) }).eq("item_id", it.item_id);
    }
  }

  if (biz.enable_loyalty === true) {
    const perPt = Math.max(1, Number(biz.loyalty_kes_per_point || 100));
    const pts = Math.floor(Number(o.total_kes || 0) / perPt);
    const targetBizId = biz.share_loyalty_branches && biz.parent_business_id ? biz.parent_business_id : biz.business_id;
    if (pts > 0) {
      const { data: cust } = await db.from("customers").select("customer_id,loyalty_points").eq("business_id", targetBizId).eq("phone", o.customer_phone).maybeSingle();
      if (cust) await db.from("customers").update({ loyalty_points: Number(cust.loyalty_points || 0) + pts, updated_at: new Date().toISOString() }).eq("customer_id", cust.customer_id);
      else await db.from("customers").insert({ business_id: targetBizId, phone: o.customer_phone, full_name: o.customer_name || null, loyalty_points: pts });
    }
  }

  if (typeof fireUserAlert === "function") await fireUserAlert("ORDER_PAID", orderId);
  filter = "ACTIVE";
  ["ACTIVE", "UNPAID", "DELIVERED"].forEach(x => document.getElementById("flt" + x)?.classList.toggle("active", x === "ACTIVE"));
  toast("✅ Payment confirmed — moved to Active!");
  await loadOrders(false);
}
