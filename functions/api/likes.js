// Cloudflare Pages Function: /api/likes
// GET  -> { count }
// POST { action: "like" } -> { count, id, token }
// POST { action: "name", id, token, name } -> { count, name }
//
// 需要在 Pages 项目里绑定 D1 数据库，变量名 LIKES_DB。
// 表结构首次请求时自动创建，无需手动执行 SQL。

const MAX_NAME_LENGTH = 24;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });

let schemaReady = false;

async function ensureSchema(db) {
  if (schemaReady) return;
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS likes (" +
        "id TEXT PRIMARY KEY, " +
        "token TEXT NOT NULL, " +
        "name TEXT, " +
        "created_at TEXT NOT NULL" +
        ")",
    )
    .run();
  schemaReady = true;
}

function cleanName(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

async function countLikes(db) {
  const row = await db.prepare("SELECT COUNT(*) AS count FROM likes").first();
  return Number(row?.count ?? 0);
}

export async function onRequestGet(context) {
  const db = context.env.LIKES_DB;
  if (!db) return json({ error: "not_configured" }, 503);
  try {
    await ensureSchema(db);
    return json({ count: await countLikes(db) });
  } catch {
    return json({ error: "db_error" }, 500);
  }
}

export async function onRequestPost(context) {
  const db = context.env.LIKES_DB;
  if (!db) return json({ error: "not_configured" }, 503);
  const length = Number(context.request.headers.get("content-length") || 0);
  if (length > 2048) return json({ error: "too_large" }, 413);

  let body = null;
  try {
    body = await context.request.json();
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  if (!body || typeof body !== "object") return json({ error: "bad_request" }, 400);

  try {
    await ensureSchema(db);

    if (body.action === "like") {
      const id = crypto.randomUUID();
      const token = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      await db
        .prepare("INSERT INTO likes (id, token, name, created_at) VALUES (?, ?, NULL, ?)")
        .bind(id, token, createdAt)
        .run();
      return json({ count: await countLikes(db), id, token });
    }

    if (body.action === "name") {
      const id = typeof body.id === "string" ? body.id : "";
      const token = typeof body.token === "string" ? body.token : "";
      const name = cleanName(body.name);
      if (!id || !token) return json({ error: "bad_request" }, 400);
      if (!name) return json({ error: "empty_name" }, 400);
      const result = await db
        .prepare("UPDATE likes SET name = ? WHERE id = ? AND token = ?")
        .bind(name, id, token)
        .run();
      if (!result.meta?.changes) return json({ error: "not_found" }, 404);
      return json({ count: await countLikes(db), name });
    }

    return json({ error: "bad_request" }, 400);
  } catch {
    return json({ error: "db_error" }, 500);
  }
}
