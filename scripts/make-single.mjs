// 把 vite 构建产物内联成单个 HTML：双击即可离线打开（file:// 下外部 module 脚本会被 CORS 拦截）
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');
const htmlPath = join(dist, 'index.html');
let html = readFileSync(htmlPath, 'utf8');

// 内联 <script type="module" src="...">
html = html.replace(
  /<script[^>]*type="module"[^>]*src="([^"]+)"[^>]*><\/script>/g,
  (m, src) => {
    const file = join(dist, src.replace(/^\.\//, '').replace(/^\//, ''));
    let js = readFileSync(file, 'utf8');
    // 防御：字符串字面量里若出现 </script 会提前闭合标签；转义斜杠语义不变
    js = js.replace(/<\/script/gi, '<\\/script');
    return `<script type="module">\n${js}\n</script>`;
  },
);

// 内联外链样式表（当前构建为内联 style，此处兜底）
html = html.replace(
  /<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,
  (m, href) => `<style>\n${readFileSync(join(dist, href.replace(/^\.\//, '').replace(/^\//, '')), 'utf8')}\n</style>`,
);

if (/<script[^>]*\ssrc=/.test(html)) throw new Error('仍有未内联的外链脚本');

const out = join(root, '铁匠街.html');
writeFileSync(out, html, 'utf8'); // 无 BOM UTF-8
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(0);
console.log(`单文件已生成: ${out} (${kb} KB)`);

// GitHub Pages 入口：同一份单文件产物复制到 docs/index.html（Pages 源设为 main 分支 /docs）
const docsDir = join(root, 'docs');
mkdirSync(docsDir, { recursive: true });
const pagesOut = join(docsDir, 'index.html');
writeFileSync(pagesOut, html, 'utf8');
console.log(`GitHub Pages 入口已生成: ${pagesOut}`);
