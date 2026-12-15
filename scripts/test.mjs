import './check.mjs';
import { spawnSync } from 'node:child_process';
import { at, products, root } from './catalog.mjs';

const full = process.argv.includes('--all');
let count = 0;
for (const g of products.games) {
  for (const suite of g.tests) {
    const started = Date.now();
    const result = spawnSync(process.execPath, [at(suite)], {
      cwd: root, encoding: 'utf8', timeout: 180_000,
      env: { ...process.env, ALL_FIVE: full ? '1' : '0' }
    });
    if (result.error || result.status !== 0) {
      console.error('FAIL · ' + suite, result.error || result.signal || '',
        result.stdout, result.stderr);
      process.exit(1);
    }
    if (full && g.id === 'press' && !result.stdout.includes('2598960 different five-card selections')) {
      throw Error('黑潮印务：没有找到五张牌全枚举结果');
    }
    console.log('PASS · ' + g.title + ' · ' + suite + ' · ' + ((Date.now() - started)/1000).toFixed(1) + ' s');
    count++;
  }
}
console.log('通过 ' + count + ' 套离线回归。' + (full ? '含 2,598,960 组五张牌枚举。' : '') +
  '浏览器实玩与实体机验收须另记。');
