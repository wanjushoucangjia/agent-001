// SPDX-License-Identifier: MIT
const { readFileSync, mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { gzipSync } = require("node:zlib");

function read(name) {
  return readFileSync(join(__dirname, name), "utf8").replace(/^\uFEFF/, "");
}

const template = read("ui.html");
const game = read("game.js");
const engine = read("vendor/three.min.js");
const notices = [read("LICENSE"), read("vendor/three.LICENSE")].join("\n\n");
if (!template.includes("PAYLOAD") || !template.includes("/*LICENSE*/")) {
  throw new Error("ui.html 缺少脚本或许可占位符");
}

// 只移除 r160 文件开头的弃用提示，保留引擎版权头和 UMD 包装。
const header = engine.indexOf("/**");
if (header < 0) throw new Error("未识别 Three.js 文件头");
const script = "void " + engine.slice(header) + ";\n" + game;
new Function(script); // 打包前检查语法，不执行浏览器代码。
const payload = gzipSync(script, { level: 9 }).toString("base64");
const html = template
  .replace("/*LICENSE*/", () => "\n" + notices + "\n")
  .replace("PAYLOAD", () => payload);

const dir = join(__dirname, "dist");
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, "index.html"), html);
console.log("dist/index.html", Buffer.byteLength(html), "bytes");
