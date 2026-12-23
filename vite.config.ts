import fs from "node:fs";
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

export default defineConfig({
  plugins: [preact(), copyMusicPlugin()],
  base: "./",
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        mockup: "mockup.html",
      },
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
