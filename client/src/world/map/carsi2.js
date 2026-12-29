// Yeni çarşılar: Göl Yolu ve Liman Yolu'ndaki dükkanların kaldırımı, lambası ve bankı. Dükkanların kendisi shops.js ve town.js'te.
import { PAT } from '../materials.js';

const tas = { c: '#ab9d86', pat: PAT.paving, rough: 0.88 };
// [ad, x0, x1, yolun kaldırım kenarı, yönler, dükkan arası boşluklar]
const SOKAK = [['golCarsi', -141, -99, 4, [-1, 1], [-113, -127]], ['limanCarsi', 183, 213, 7, [1], [198]]];
export const YENI_CARSI = SOKAK.map(([name, x0, x1, kenar, yon, ara]) => ({
  name, box: [x0, yon[0] < 0 ? -27 : kenar, x1, 27],
  floor(G) { for (const s of yon) G.floor('kaldirim', x0, s * kenar, x1, s * 26.6, tas); },
  build(R) { for (const s of yon) for (const x of ara) { R.ctx.lamp('streetLamp', x, s * 9.4, s > 0 ? Math.PI : 0); R.inst('trashBin', x + 1.1, s * 10.4, 0, { hit: 0.27 }); } },
}));
