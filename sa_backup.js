async function exportFullBackup() {
  toast("⏳ Saving backup to GitHub & device...");
  const fnRes = await fetch("https://" + "gtlwoytrhmfiqanuhdil" + ".supabase.co/functions/v1/nightly-backup", { method: "POST", mode: "no-cors" }).catch(() => null);
  const [b, c, s, z, o, p] = await Promise.all([
    db.from("businesses").select("*"), db.from("catalog_items").select("*"),
    db.from("business_spots").select("*"), db.from("saved_landmarks").select("*"),
    db.from("orders").select("*"), db.from("subscription_packages").select("*")
  ]);
  const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
  const dump = { exported_at: new Date().toISOString(), businesses: b.data || [], catalog_items: c.data || [], business_spots: s.data || [], saved_landmarks: z.data || [], orders: o.data || [], subscription_packages: p.data || [] };
  const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = "agizapap_backup_" + stamp + ".json";
  a.click();
  toast(fnRes ? "✅ Backup saved to GitHub & device!" : "✅ Saved to device!");
}

async function restoreFullBackup(inp) {
  const file = inp.files && inp.files.item(0);
  if (!file || !window.confirm("⚠️ Restore data from '" + file.name + "'? Existing records will be updated/merged.")) return;
  try {
    toast("⏳ Restoring backup...");
    const dump = JSON.parse(await file.text());
    if (Array.isArray(dump.subscription_packages) && dump.subscription_packages.length) await db.from("subscription_packages").upsert(dump.subscription_packages);
    if (Array.isArray(dump.businesses) && dump.businesses.length) await db.from("businesses").upsert(dump.businesses);
    if (Array.isArray(dump.staff_users) && dump.staff_users.length) await db.rpc("restore_staff_backup", { p_actor_id: user.staff_id, p_rows: dump.staff_users });
    if (Array.isArray(dump.catalog_items) && dump.catalog_items.length) await db.from("catalog_items").upsert(dump.catalog_items);
    if (Array.isArray(dump.business_spots) && dump.business_spots.length) await db.from("business_spots").upsert(dump.business_spots);
    if (Array.isArray(dump.saved_landmarks) && dump.saved_landmarks.length) await db.from("saved_landmarks").upsert(dump.saved_landmarks);
    if (Array.isArray(dump.orders) && dump.orders.length) await db.from("orders").upsert(dump.orders);
    toast("✅ Backup restored successfully!");
    await renderSuperAdmin();
  } catch (e) { toast("⚠️ Restore failed: " + e.message, true); }
  finally { inp.value = ""; }
}
