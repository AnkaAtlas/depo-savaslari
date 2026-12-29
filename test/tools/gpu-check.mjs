import { launch } from './browser.mjs';
const b = await launch(); const p = await b.newPage();
console.log(await p.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return g ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) + ' multi_draw=' + !!g.getExtension('WEBGL_multi_draw') : 'webgl yok'; }));
await b.close();
