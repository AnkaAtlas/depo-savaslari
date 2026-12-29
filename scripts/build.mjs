// İstemciyi paketler: client/src -> client/dist (+ gzip/brotli ön sıkıştırma)
import { readdir, writeFile, stat, rm, mkdir } from 'node:fs/promises';
import { brotliCompress, gzip, constants as z } from 'node:zlib';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'client', 'dist');
const dev = process.argv.includes('--dev');

async function newest(dir) { let t = 0; for (const e of await readdir(dir, { withFileTypes: true, recursive: true })) if (e.isFile()) t = Math.max(t, (await stat(path.join(e.parentPath, e.name))).mtimeMs); return t; }
const gerekirse = process.argv.includes('--if-needed'); let eski = false;
if (gerekirse) {
  try {
    const built = (await stat(path.join(dist, 'main.js'))).mtimeMs; eski = true;
    const src = Math.max(await newest(path.join(root, 'client', 'src')), await newest(path.join(root, 'shared')), (await stat(fileURLToPath(import.meta.url))).mtimeMs);
    if (built > src) { console.log('Paket güncel.'); process.exit(0); }
  } catch { /* henüz paket yok */ }
}
const t0 = Date.now();
// Bellekte derlenir, sonra yazılır: hata olursa çalışan eski paket yerinde kalır
const { outputFiles } = await import('esbuild').then(({ build }) => build({
  write: false,
  absWorkingDir: root,
  entryPoints: { main: 'client/src/main.js', admin: 'client/src/admin-main.js' },
  bundle: true, format: 'esm', splitting: true, outdir: 'client/dist', chunkNames: 'chunk-[hash]', assetNames: 'asset-[name]-[hash]',
  minify: !dev, sourcemap: dev, target: 'es2022', legalComments: 'none', logLevel: 'warning',
  loader: { '.woff2': 'file', '.woff': 'file', '.png': 'file', '.webp': 'file', '.svg': 'text', '.glsl': 'text' },
})).catch((e) => {
  // Paketlenemedi ama çalışan bir paket var: oyun açılmamak yerine onunla açılsın
  if (!gerekirse || !eski) throw e; console.warn(`Uyarı: yeni paket hazırlanamadı, önceki paketle açılıyor. (${e.message.split('\n')[0]})`); process.exit(0);
});
const files = new Map(outputFiles.map((o) => [path.basename(o.path), o.contents]));
// Aynı anda sıkıştırılır; 9. düzey 11'den çok daha hızlı, dosya birkaç KB büyük
if (!dev) await Promise.all([...files].filter(([f]) => /\.(js|css)$/.test(f)).flatMap(([f, b]) => [promisify(gzip)(b, { level: 6 }).then((o) => files.set(f + '.gz', o)), promisify(brotliCompress)(b, { params: { [z.BROTLI_PARAM_QUALITY]: 9, [z.BROTLI_PARAM_SIZE_HINT]: b.length } }).then((o) => files.set(f + '.br', o))]));
await mkdir(dist, { recursive: true });
// Önce parçalar, en son giriş dosyaları: açılan sayfa eksik parçaya denk gelmesin
const entry = (f) => /^(main|admin)\./.test(f) ? 1 : 0;
for (const f of [...files.keys()].sort((a, b) => entry(a) - entry(b))) await writeFile(path.join(dist, f), files.get(f));
for (const f of await readdir(dist)) if (!files.has(f)) await rm(path.join(dist, f), { force: true });
console.log(`Paket hazır (${Date.now() - t0} ms)`);
