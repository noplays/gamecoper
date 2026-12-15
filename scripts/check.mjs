import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { readFileSync } from 'node:fs';
import { Script } from 'node:vm';
import { at, digest, listFiles, products, read, renderPage, validateCatalog } from './catalog.mjs';
import { handle } from './serve.mjs';

validateCatalog();
const files = listFiles('web');
const src = read('web/index.html');
assert.equal(src, renderPage(), '大厅与目录不同步，请核对产品资料后运行 npm run sync');
let scripts = 0, links = 0;
for (const g of products.games) {
  assert.equal(digest(g.launch), g.sha256, g.title + ' 源码版本不符');
  assert.equal(digest(g.cover), g.coverSha256, g.title + ' 封面版本不符');
  if (g.artwork) assert.equal(digest(g.artwork), g.artworkSha256, g.title + ' 矢量原稿不符');
  const page = read(g.launch);
  assert(page.match(/<title>([^<]*)<\/title>/i)?.[1].includes(g.title), '标题不符：' + g.launch);
  assert(page.includes('name="viewport"'), '缺少视口元数据：' + g.launch);
  assert(page.includes('<script'), '缺少可执行脚本：' + g.launch);
  for (const test of g.tests) {
    const code = read(test);
    assert(code.includes('../' + g.launch), '脚本没有指向当前游戏：' + test);
    new Script(code, { filename: test });
  }
}
function checkLink(from, path) {
  if (path.startsWith('#')) return;
  assert(/^[a-z0-9_./-]+$/i.test(path) && !path.startsWith('/'), '需要相对路径：' + path);
  const target = posix.join(posix.dirname(from), path);
  assert(files.includes(target), from + ' → 找不到文件 ' + path);
  links++;
}
for (const file of [...files, ...listFiles('artwork')]) {
  if (file.endsWith('.webp')) {
    const header = readFileSync(at(file)).subarray(0, 12).toString('latin1');
    assert(header.startsWith('RIFF') && header.endsWith('WEBP'), '非法封面：' + file);
    continue;
  }
  const text = read(file);
  const stripped = text.replaceAll('http://www.w3.org/2000/svg', '');
  assert(!/https?:\/\/|\bfetch\s*\(|XMLHttpRequest|WebSocket\s*\(|sendBeacon\s*\(|@import\b|<iframe\b/i.test(stripped),
    '离线检查发现联网引用：' + file);
  if (file.endsWith('.svg')) assert(!/<script\b|\son\w+=|<!ENTITY/i.test(text), '动态 SVG：' + file);
  for (const m of text.matchAll(/<(?:a|img|link|script|audio|video|source|use|image)\b[^>]*?\b(?:href|src)\s*=\s*(["'])([^"']+)\1/gi)) checkLink(file, m[2]);
  for (const m of text.matchAll(/\burl\(\s*["']?([^"')\s]+)["']?\s*\)/gi)) checkLink(file, m[1]);
  for (const m of text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    new Script(m[1], { filename: file }); scripts++;
  }
}
function probe(url, method = 'GET') {
  const result = {};
  handle({ url, method }, {
    writeHead(status, headers) { Object.assign(result, { status, headers }); },
    end(body) { result.body = body; }
  });
  return result;
}
for (const file of files) {
  const response = probe('/' + file.slice(4));
  assert.equal(response.status, 200, file);
  assert.deepEqual(response.body, readFileSync(at(file)), '路由返回内容不符：' + file);
}
assert.equal(probe('/?start=1').body.toString(), src);
assert.equal(probe('/', 'HEAD').body, undefined);
assert.equal(probe('/', 'POST').status, 405);
for (const path of ['/products.json','/../README.md','/%2e%2e/package.json','/.git/config','/tests/press.cjs','/nope']) {
  assert.equal(probe(path).status, 404, path);
}
console.log('PASS · ' + products.games.length + ' 款游戏 · ' + scripts + ' 个内联脚本 · ' + links +
  ' 条本地链接 · ' + files.length + ' 个静态文件及路由');
