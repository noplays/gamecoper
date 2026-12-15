import { createServer } from 'node:http';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { readFileSync } from 'node:fs';
import { at, products, validateCatalog } from './catalog.mjs';

const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml', '.webp':'image/webp' };
const pages = ['web/index.html', 'web/gallery.css', ...products.games.flatMap(g => [g.launch, g.cover])];
const routes = new Map(pages.map(p => ['/' + p.slice(4), p]));
routes.set('/', 'web/index.html');

export function handle(req, res) {
  const send = (status, text, type = 'text/plain; charset=utf-8') => {
    res.writeHead(status, {
      'Content-Type':type,
      'Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff',
      'Cross-Origin-Resource-Policy':'same-origin'
    });
    res.end(req.method === 'HEAD' ? undefined : text);
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, 'Method not allowed');
  const file = routes.get(req.url.split('?')[0]);
  if (!file) return send(404, 'Not found');
  let bytes;
  try { bytes = readFileSync(at(file)); }
  catch { return send(404, 'Not found'); }
  send(200, bytes, mime[extname(file)]);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  validateCatalog();
  const port = Number(process.argv[2] ?? '4173');
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('端口范围：1024–65535');
  createServer(handle).listen(port, '127.0.0.1', () => {
    console.log('雾港游戏社 → http://127.0.0.1:' + port + '/  (Ctrl+C 停止)');
  });
}
