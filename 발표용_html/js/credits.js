// 엔딩크레딧의 항목. 이름이 빈 줄은 빼고, 줄이 하나도 없는 항목은 통째로 뺀다
globalThis.creditSections = ({ credits, owners, team }) => {
  const people = [
    ...team,
    ...[1, 2, 3, 4].map(part => ({ role: `${part < 4 ? `${part}관` : '마무리'} 발표`, name: owners[part] })),
  ].filter(p => p.name?.trim()).map(p => `${p.role} ${p.name}`.trim());
  return [['만든 사람들', people], ...credits].filter(([, lines]) => lines.length);
};
