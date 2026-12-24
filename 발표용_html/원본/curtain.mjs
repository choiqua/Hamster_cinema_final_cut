// 앞서 만든 ../../8일차_[06]_시작과끝_시안.html(저장소에서 지움. 다시 쓰려면 커밋 3f9fe20에서 되살린다)의 커튼(WebGL)을 그림 두 장으로 뽑는다: img/curtain.webp, img/valance.webp
// 발표에는 WebGL을 쓰지 않으므로 그림만 가져온다. node 원본/curtain.mjs
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch } from '../tests/edge.mjs';

const source = readFileSync(new URL('../../8일차_[06]_시작과끝_시안.html', import.meta.url), 'utf8');
const swap = (from, to) => { if (source.split(from).length !== 2) throw new Error(`없음: ${from}`); return source.replace(from, to); };
const folder = mkdtempSync(join(tmpdir(), 'curtain-')), edge = await launch(), { main } = edge;
for (const [name, html, height] of [
  ['curtain', swap('float vb=.118', 'float vb=-9.+.118'), 1080],
  ['valance', swap('else if(a>.99){ col*=1.-.55*exp(-(y-vb)*26.); }', 'else { a=0.; }'), 190],
]) {
  const file = join(folder, `${name}.html`);
  writeFileSync(file, html);
  await main.open(pathToFileURL(file).href);
  const data = await main.eval(`(() => { Cinema.at('wait', 0);
    const c = Object.assign(document.createElement('canvas'), { width: 1920, height: ${height} });
    c.getContext('2d').drawImage(document.querySelector('#curtain'), 0, 0);
    return c.toDataURL('image/webp', .9); })()`);
  writeFileSync(new URL(`../img/${name}.webp`, import.meta.url), Buffer.from(data.split(',')[1], 'base64'));
}
await edge.close();
rmSync(folder, { recursive: true });
