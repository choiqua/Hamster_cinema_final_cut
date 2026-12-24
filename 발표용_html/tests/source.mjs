// 원고.md와 SPEC.md에서 비교할 값을 읽는다
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
export const manuscript = read('원본/원고.md');

/** `16쪽`이나 `부록 4`의 글 */
export function page(name) {
  const [, body] = manuscript.split(new RegExp(`^## ${name}$`, 'm'));
  if (!body) throw new Error(`원고에 없음: ${name}`);
  return body.split(/^## /m)[0];
}
/** 표의 줄을 칸으로 나눈 것 */
export const rows = name => page(name).split('\n').filter(l => l.includes(' | '))
  .map(l => l.replace(/^- /, '').split(' | ').map(c => c.trim()));

/** SPEC 3절 표에 적힌 장면 번호와 이름 */
export const specScenes = [...read('SPEC.md').split('## 3. 장면')[1].split('## 4. 기능')[0]
  .matchAll(/^\| (\d-\d) (.+?)(?: \([\d, ]+\))? \|/gm)].map(([, id, name]) => ({ id, name }));
