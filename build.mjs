// 构建脚本：把 src/ 下的模板、样式、脚本合并成单文件 index.html（双击即可运行，零依赖）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const OUT = path.join(ROOT, 'index.html');

const tpl = fs.readFileSync(path.join(SRC, 'index.template.html'), 'utf8');
const css = fs.readFileSync(path.join(SRC, 'style.css'), 'utf8');
const jsDir = path.join(SRC, 'js');
const files = fs.readdirSync(jsDir).filter(f => f.endsWith('.js')).sort();
let js = '';
for (const f of files) {
  js += '\n/* ===== ' + f + ' ===== */\n' + fs.readFileSync(path.join(jsDir, f), 'utf8') + '\n';
}
js = "(function(){\n'use strict';\n" + js + '\n})();';

// 把体积较小的本地音乐内嵌进 HTML（只发一个 HTML 到手机 / iPad 也有声音）；超过 4MB 的不内嵌
const EMBED = [['local_ding', '叮叮当.mp3'], ['local_vibe', '圣诞氛围.mp3'], ['local_merry', '圣诞快乐.mp3']];
const audio = {};
for (const [id, f] of EMBED) {
  const p = path.join(ROOT, f);
  if (!fs.existsSync(p)) continue;
  const buf = fs.readFileSync(p);
  if (buf.length > 4 * 1024 * 1024) { console.log('skip embed (too large): ' + f); continue; }
  audio[id] = 'data:audio/mpeg;base64,' + buf.toString('base64');
}
const audioJs = 'window.EMBED_AUDIO=' + JSON.stringify(audio) + ';';

const html = tpl.replace('/*__CSS__*/', () => css).replace('/*__AUDIO__*/', () => audioJs).replace('/*__JS__*/', () => js);
fs.writeFileSync(OUT, html, 'utf8');
const kb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log('built ' + OUT + '  (' + kb + ' KB, ' + files.length + ' js modules)');
