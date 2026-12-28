/* 静态交叉引用检查 v2：定义 = 对象字面量键 + 任意 `alias.key =` 赋值 */
"use strict";
const fs = require("fs");
const path = require("path");
const dir = path.join(__dirname, "js");
const files = {};
for (const f of fs.readdirSync(dir)) files[f.replace(/\.js$/, "")] = fs.readFileSync(path.join(dir, f), "utf8");

/* 定义文件里 `const X = { ... }` 字面量的顶层键 */
function literalKeys(file, alias) {
  const src = files[file] || "";
  const start = src.indexOf("const " + alias + " = {");
  if (start < 0) return new Set();
  const end = src.indexOf("\n  };", start);
  const region = src.slice(start, end < 0 ? src.length : end);
  const keys = new Set();
  const re = /^\s{4}([A-Za-z_]\w*)\s*[(:]/gm;
  let m; while ((m = re.exec(region))) keys.add(m[1]);
  return keys;
}

// alias -> {defFile, literal:bool}
const ALIASES = {
  M:      { defFile: "materials" },  // M.xxx = 赋值风格（含 this.mats.xxx）
  U:      { defFile: "util", literal: true },
  G:      { defFile: "gear", literal: false },
  T:      { defFile: "textures", literal: false },
  Skin:   { defFile: "skin", literal: true },
  Spine:  { defFile: "spine", literal: true },
};

const keys = {};
for (const [alias, cfg] of Object.entries(ALIASES)) {
  const set = new Set();
  // 1) 全库扫描 `alias.key =`（赋值定义，含 this.mats.key / Spine._noise 懒挂载）
  const reAssign = new RegExp("(?:\\b" + alias + "\\.|\\bthis\\." + (alias === "M" ? "mats." : "") + ")".replace(/\./g, "\\.") + "([A-Za-z_]\\w*)\\s*=", "g");
  // 简化：分别扫 alias. 和 this.mats.
  const reA = new RegExp("\\b" + alias + "\\.([A-Za-z_]\\w*)\\s*=", "g");
  for (const src of Object.values(files)) { let m; while ((m = reA.exec(src))) set.add(m[1]); }
  if (alias === "M") {
    const reM = /\bthis\.mats\.([A-Za-z_]\w*)\s*=/g;
    let m; while ((m = reM.exec(files["materials"]))) set.add(m[1]);
  }
  // 2) 定义文件的对象字面量顶层键
  if (cfg.literal) for (const k of literalKeys(cfg.defFile, alias)) set.add(k);
  keys[alias] = set;
}

let bad = 0;
for (const fname of Object.keys(files)) {
  if (fname === "materials") continue;
  files[fname].split("\n").forEach((line, i) => {
    const trim = line.trim();
    if (trim.startsWith("*") || trim.startsWith("//")) return;
    for (const [alias, set] of Object.entries(keys)) {
      const re = new RegExp("\\b" + alias + "\\.([A-Za-z_]\\w*)", "g");
      let m;
      while ((m = re.exec(line))) {
        if (!set.has(m[1])) { console.log(`UNDEF  ${fname}.js:${i + 1}  ${alias}.${m[1]}`); bad++; }
      }
    }
  });
}
console.log(bad === 0
  ? "XREF OK — " + Object.entries(keys).map(([a, s]) => a + ":" + s.size).join(" ")
  : `XREF FAIL — ${bad} undefined refs`);
process.exit(bad === 0 ? 0 : 1);