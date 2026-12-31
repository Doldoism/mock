import fs from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { defineConfig } from "vitest/config";
import preact from "@preact/preset-vite";

// 小样里的音乐播放器直接读取 /music 目录；构建时同步复制到 dist/music。
function copyMusicPlugin() {
  return {
    name: "copy-music",
    closeBundle() {
      const src = path.resolve("music");
      const dest = path.resolve("dist/music");
      if (fs.existsSync(src)) fs.cpSync(src, dest, { recursive: true });
    },
  };
}

// 仅本地 Vite 开发用的点赞接口内存模拟；线上由 functions/api/likes.js + D1 处理。
function devLikesPlugin() {
  const rows = new Map<string, { token: string; name: string | null }>();
  const cleanName = (value: unknown) =>
    typeof value === "string"
      ? value
          .replace(/[\u0000-\u001f\u007f]/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 24)
      : "";
  return {
    name: "dev-likes",
    configureServer(server) {
      server.middlewares.use("/api/likes", (req, res) => {
        const send = (status: number, payload: unknown) => {
          res.statusCode = status;
          res.setHeader("content-type", "application/json; charset=utf-8");
          res.setHeader("cache-control", "no-store");
          res.end(JSON.stringify(payload));
        };
        if (req.method === "GET") return send(200, { count: rows.size });
        if (req.method !== "POST") return send(405, { error: "method_not_allowed" });
        let raw = "";
        req.on("data", (chunk) => {
          raw += chunk;
          if (raw.length > 2048) req.destroy();
        });
        req.on("end", () => {
          let body: Record<string, unknown>;
          try {
            body = JSON.parse(raw || "{}");
          } catch {
            return send(400, { error: "bad_request" });
          }
          if (body.action === "like") {
            const id = randomUUID();
            const token = randomUUID();
            rows.set(id, { token, name: null });
            return send(200, { count: rows.size, id, token });
          }
          if (body.action === "name") {
            const row = typeof body.id === "string" ? rows.get(body.id) : undefined;
            const name = cleanName(body.name);
            if (!row || row.token !== body.token) return send(404, { error: "not_found" });
            if (!name) return send(400, { error: "empty_name" });
            row.name = name;
            return send(200, { count: rows.size, name });
          }
          return send(400, { error: "bad_request" });
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [preact(), copyMusicPlugin(), devLikesPlugin()],
  base: "/",
  server: {
    // 音乐资源在播放器里可能被占用（Windows EBUSY），不需要 Vite 监听
    watch: { ignored: ["**/music/**"] },
  },
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
