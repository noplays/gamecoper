import { writeFileSync } from 'node:fs';
import { at, products, digest, renderPage, validateCatalog } from './catalog.mjs';

validateCatalog({ rebuild: true });
for (const g of products.games) {
  g.sha256 = digest(g.launch);
  g.coverSha256 = digest(g.cover);
  if (g.artwork) g.artworkSha256 = digest(g.artwork);
}
writeFileSync(at('products.json'), JSON.stringify(products, null, 2) + '\n');
writeFileSync(at('web/index.html'), renderPage());
console.log('已按当前工作树重建目录和哈希。请先审核差异，再运行 npm test。');
