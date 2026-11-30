import { getStore } from "@netlify/blobs";

export const config = { path: "/api/reviews" };

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export default async (req) => {
  const store = getStore("reviews");

  if (req.method === "GET") {
    const { blobs } = await store.list();
    const items = await Promise.all(blobs.map((b) => store.get(b.key, { type: "json" })));
    const out = items.filter(Boolean).sort((a, b) => b.ts - a.ts).slice(0, 200);
    return json(out);
  }

  if (req.method === "POST") {
    let d;
    try { d = await req.json(); } catch { return json({ error: "bad json" }, 400); }
    if (d.site) return json({ ok: true }); // honeypot: боты
    const name = String(d.name || "").trim().slice(0, 40);
    const text = String(d.text || "").trim().slice(0, 500);
    const rating = Math.min(5, Math.max(1, parseInt(d.rating, 10) || 5));
    if (!name || !text) return json({ error: "empty" }, 400);
    const ts = Date.now();
    const id = `${ts}-${crypto.randomUUID().slice(0, 8)}`;
    await store.setJSON(id, { id, name, text, rating, ts });
    return json({ ok: true }, 201);
  }

  // Удаление отзыва: DELETE /api/reviews?id=... с заголовком x-admin-token
  if (req.method === "DELETE") {
    const token = process.env.ADMIN_TOKEN;
    if (!token || req.headers.get("x-admin-token") !== token) return json({ error: "forbidden" }, 403);
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return json({ error: "no id" }, 400);
    await store.delete(id);
    return json({ ok: true });
  }

  return json({ error: "method not allowed" }, 405);
};
