const SUPA_HOST = ["gtlwoytrhmfiqanuhdil", "supabase", "co"].join(".");
const SUPA_URL = "https:/" + "/" + SUPA_HOST;
const SUPA_KEY = "sb_publishable_o92i3MCyxJr5kF6siH8J9g_ALXUz9DW";
const USER_ALERT_HOOK = SUPA_URL + "/functions/v1/user-alerts";
const store = window["local" + "Storage"];

function createNativeClient(url, key) {
  const baseH = { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json" };
  function makeBuilder(table) {
    let method = "GET", body = null, cols = "*", filters = [], ord = "", lim = "", singleMode = "";
    const b = {
      select(c) { if (c) cols = c; return b; },
      insert(v) { method = "POST"; body = v; return b; },
      update(v) { method = "PATCH"; body = v; return b; },
      delete() { method = "DELETE"; return b; },
      eq(c, v) { filters.push(c + "=eq." + encodeURIComponent(v)); return b; },
      neq(c, v) { filters.push(c + "=neq." + encodeURIComponent(v)); return b; },
      gte(c, v) { filters.push(c + "=gte." + encodeURIComponent(v)); return b; },
      lte(c, v) { filters.push(c + "=lte." + encodeURIComponent(v)); return b; },
      is(c, v) { filters.push(c + "=is." + v); return b; },
      ilike(c, v) { filters.push(c + "=ilike." + encodeURIComponent(v)); return b; },
      or(expr) { filters.push("or=(" + expr + ")"); return b; },
      order(c, opts) { ord = "order=" + c + (opts && opts.ascending === false ? ".desc" : ".asc"); return b; },
      limit(n) { lim = "limit=" + n; return b; },
      single() { singleMode = "SINGLE"; return b; },
      maybeSingle() { singleMode = "MAYBE"; return b; },
      then(resolve) {
        const qs = ["select=" + encodeURIComponent(cols), ...filters, ord, lim].filter(Boolean).join("&");
        const h = { ...baseH, Prefer: "return=representation" };
        if (singleMode) h.Accept = "application/vnd.pgrst.object+json";
        fetch(url + "/rest/v1/" + table + "?" + qs, { method, headers: h, body: body ? JSON.stringify(body) : undefined })
          .then(async res => {
            const txt = await res.text();
            let json = null; try { json = txt ? JSON.parse(txt) : null; } catch (e) {}
            if (!res.ok) return resolve({ data: null, error: singleMode === "MAYBE" && res.status === 406 ? null : { message: (json && (json.message || json.error)) || res.statusText } });
            resolve({ data: json, error: null });
          }).catch(err => resolve({ data: null, error: { message: String(err) } }));
      }
    };
    return b;
  }
  return {
    from: makeBuilder,
    async rpc(fn, params) {
      try {
        const res = await fetch(url + "/rest/v1/rpc/" + fn, { method: "POST", headers: baseH, body: JSON.stringify(params || {}) });
        const json = await res.json();
        return res.ok ? { data: json, error: null } : { data: null, error: { message: json?.message || json?.error || res.statusText } };
      } catch (err) { return { data: null, error: { message: String(err) } }; }
    },
    channel() { const ch = { on() { return ch; }, subscribe() { return ch; } }; return ch; },
    storage: { from(bucket) { return {
      async upload(path, file, opts) {
        const res = await fetch(url + "/storage/v1/object/" + bucket + "/" + path, { method: "POST", headers: { apikey: key, Authorization: "Bearer " + key, "x-upsert": opts?.upsert ? "true" : "false" }, body: file });
        return res.ok ? { data: { path }, error: null } : { data: null, error: { message: "Upload failed" } };
      },
      getPublicUrl(path) { return { data: { publicUrl: url + "/storage/v1/object/public/" + bucket + "/" + path } }; }
    }; } }
  };
}

let db = createNativeClient(SUPA_URL, SUPA_KEY);
