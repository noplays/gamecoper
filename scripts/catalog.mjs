import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const at = file => resolve(root, file);
export const read = file => readFileSync(at(file), 'utf8');
export const digest = file => createHash('sha256').update(readFileSync(at(file))).digest('hex');
export const products = JSON.parse(read('products.json'));
export function listFiles(dir) {
  assert(lstatSync(at(dir)).isDirectory(), '预期本地目录：' + dir);
  return readdirSync(at(dir)).sort().flatMap(name => {
    const file = dir + '/' + name;
    const stat = lstatSync(at(file));
    assert(!stat.isSymbolicLink(), '发布树不能包含链接：' + file);
    if (stat.isDirectory()) return listFiles(file);
    assert(stat.isFile(), '非常规文件：' + file);
    return [file];
  });
}

export function validateCatalog({ rebuild = false } = {}) {
  const seen = new Set(), names = new Set(), suites = new Set();
  assert.equal(products.version, JSON.parse(read('package.json')).version);
  assert.match(products.version, /^\d+\.\d+\.\d+$/);
  assert(products.games.length, '缺少游戏');
  for (const g of products.games) {
    assert.match(g.id, /^[a-z][a-z0-9-]+$/);
    assert(!seen.has(g.id) && !names.has(g.title), '游戏 ID 或标题重复：' + g.id);
    seen.add(g.id);
    names.add(g.title);
    for (const field of ['title', 'genre', 'scope', 'description', 'controls']) {
      assert(typeof g[field] === 'string' && g[field].trim(), g.id + ': ' + field);
    }
    assert.equal(g.launch, 'web/games/' + g.id + '.html');
    assert(['svg', 'webp'].some(ext => g.cover === 'web/covers/' + g.id + '.' + ext), g.cover);
    if (g.cover.endsWith('.webp')) assert.equal(g.artwork, 'artwork/' + g.id + '.svg');
    else assert(!g.artwork, 'SVG 封面本身就是源稿');
    assert(Array.isArray(g.tests) && g.tests.includes('tests/' + g.id + '.cjs'));
    for (const suite of g.tests) {
      assert.match(suite, /^tests\/[a-z][a-z0-9-]*\.cjs$/);
      assert(!suites.has(suite), '重复测试：' + suite);
      suites.add(suite);
    }
  }
  assert.deepEqual(listFiles('tests'), [...suites].sort(), '测试列表不完整');
  const webFiles = listFiles('web');
  if (rebuild && !webFiles.includes('web/index.html')) webFiles.push('web/index.html');
  assert.deepEqual(webFiles.sort(),
    ['web/index.html', 'web/gallery.css', ...products.games.flatMap(g => [g.launch, g.cover])].sort(),
    '核对 web 目录，禁止夹带未列出的文件');
  assert.deepEqual(listFiles('artwork'), products.games.map(g => g.artwork).filter(Boolean).sort());
}
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const two = i => String(i).padStart(2, '0');

export function renderPage() {
  const cards = products.games.map((g, i) => `
    <a class="card" href="${g.launch.slice(4)}" aria-labelledby="name-${g.id}" aria-describedby="info-${g.id}">
      <img src="${g.cover.slice(4)}" width="480" height="900" alt="">
      <div class="content">
        <span class="tag"><i>${two(i+1)}</i> / ${escape(g.genre)}</span>
        <h2 id="name-${g.id}">${escape(g.title)}</h2>
        <p id="info-${g.id}">${escape(g.description)}</p>
        <div class="bottom"><span>${escape(g.scope)}</span><b aria-hidden="true">↗</b></div>
      </div>
    </a>`).join('\n');
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#071623">
  <title>雾港游戏社 · 游戏大厅</title>
  <link rel="stylesheet" href="gallery.css">
</head>
<body>
  <header>
    <div class="brand">
      <svg viewBox="0 0 68 72" width="68" height="72" aria-hidden="true">
        <path fill="#ffcd7e" d="M34 0 39 11 34 16 29 11ZM24 22 34 14 44 22ZM26 25H42V34H26ZM24 36H44V39H24Z"/>
        <path fill="#72ddcb" d="M6 25 23 28 23 31 6 35ZM62 25 45 28 45 31 62 35ZM27 41H41L43 52 35 54 26 52Z"/>
        <path d="M2 48Q18 49 28 55T66 51M8 58Q23 58 31 63T60 60" fill="none" stroke="#ffcd7e" stroke-width="3"/>
      </svg>
      <div><small>FOG HARBOR ARCADE</small><h1>雾港游戏社</h1></div>
    </div>
    <p class="hint">选一张海报进入游戏<br><span>用浏览器的返回键回到大厅</span></p>
  </header>
  <main aria-label="游戏目录">${cards}
  </main>
  <footer><span>VOL. ${products.version}　/　${two(products.games.length)} 款游戏</span><span>进度保存在当前浏览器，不跨设备同步。</span></footer>
</body>
</html>
`;
}
