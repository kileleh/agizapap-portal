let orderQuery = "";

async function collectCounterPay(orderId) {
  const o = orders.find(x => x.order_id === orderId);
  if (!o) return;
  const items = Array.isArray(o.items_json) ? o.items_json : JSON.parse(o.items_json || "[]");
  const summary = items.map(i => (i.qty || 1) + "x " + i.item_name).join(", ");
  if (!window.confirm("Confirm PAID AT COUNTER?\n\nOrder " + o.order_number + " (+" + o.customer_phone + ")\nItems: " + summary + "\nTotal: KES " + Number(o.total_kes).toLocaleString())) return;
  const { data, error } = await db.rpc("mark_counter_order_paid", { p_order_id: orderId, p_staff_id: user.staff_id });
  if (error || !data?.ok) return toast("⚠️ " + (error?.message || data?.error || "Failed"), true);
  toast("✅ Order " + o.order_number + " paid at counter!");
  if (typeof fireUserAlert === "function") fireUserAlert("COUNTER_PAID", orderId);
  await loadOrders();
}

async function undoCounterPay(orderId, orderNum) {
  if (!window.confirm("Undo counter payment for Order " + orderNum + "? This moves it back to Open Bills, restores stock, and refunds the credit.")) return;
  const { data, error } = await db.rpc("undo_counter_order_paid", { p_order_id: orderId, p_staff_id: user.staff_id });
  if (error || !data?.ok) return toast("⚠️ " + (error?.message || data?.error || "Cannot undo"), true);
  toast("↩️ Order " + orderNum + " reverted to Open Bills");
  await loadOrders();
}
