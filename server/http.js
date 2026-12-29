// Statik dosyalar ve /api/info. Yalnız client/public ve client/dist servis edilir.
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.txt': 'text/plain; charset=utf-8',
};
const HASHED = /^(chunk|asset)-.*[A-Z0-9]{8}\.\w+$/;
const PAGES = { '/': 'index.html', '/admin': 'admin.html', '/admin/': 'admin.html' };

function csp(host) {
  const ws = /^[\w.\-:[\]]+$/.test(host || '') ? ` ws://${host} wss://${host}` : '';
  return `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self' blob: data:${ws}; worker-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
}
function accepts(header, enc) {
  for (const part of String(header || '').split(',')) { const [name, ...params] = part.trim().toLowerCase().split(/\s*;\s*/); if (name === enc) return !params.some((p) => /^q=0(\.0*)?$/.test(p)); }
  return false;
}
const plain = (res, code, body, extra) => { res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...extra }); res.end(body); };

async function sendFile(req, res, base, rel, headers) {
  const file = path.resolve(base, rel);
  if (file !== base && !file.startsWith(base + path.sep)) return plain(res, 403, 'Yasak');
  const type = MIME[path.extname(file).toLowerCase()], info = type && await stat(file).catch(() => null);
  if (!info?.isFile()) return plain(res, 404, 'Bulunamadı');
  let from = file, size = info.size, encoding = '';
  for (const [enc, ext] of [['br', '.br'], ['gzip', '.gz']]) {
    if (!accepts(req.headers['accept-encoding'], enc)) continue;
    const s = await stat(file + ext).catch(() => null);
    if (s?.isFile() && s.mtimeMs >= info.mtimeMs - 1000) { from = file + ext; size = s.size; encoding = enc; break; }
  }
  const etag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}${encoding && '-' + encoding}"`;
  const h = { ETag: etag, Vary: 'Accept-Encoding', 'Cache-Control': HASHED.test(path.basename(file)) ? 'public, max-age=31536000, immutable' : 'no-cache', ...headers };
  if ((req.headers['if-none-match'] || '').split(/\s*,\s*/).some((t) => t.replace(/^W\//, '') === etag)) { res.writeHead(304, h); return res.end(); }
  res.writeHead(200, { ...h, 'Content-Type': type, 'Content-Length': size, ...(encoding && { 'Content-Encoding': encoding }) });
  if (req.method === 'HEAD') return res.end();
  pipeline(createReadStream(from), res, () => {});
}

export function createHandler({ root, info }) {
  const pub = path.join(root, 'client', 'public'), dist = path.join(root, 'client', 'dist');
  return (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.method !== 'GET' && req.method !== 'HEAD') return plain(res, 405, 'Yalnız GET', { Allow: 'GET, HEAD' });
    let url; try { url = decodeURIComponent(req.url.split(/[?#]/)[0]); } catch { return plain(res, 400, 'Geçersiz adres'); }
    if (/[\0\\]/.test(url)) return plain(res, 400, 'Geçersiz adres');
    const fail = () => { if (!res.headersSent) plain(res, 500, 'Sunucu hatası'); else res.destroy(); };
    if (Object.hasOwn(PAGES, url)) return void sendFile(req, res, pub, PAGES[url], { 'Content-Security-Policy': csp(req.headers.host), 'X-Frame-Options': 'DENY' }).catch(fail);
    if (url === '/api/info') { res.writeHead(200, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' }); return res.end(JSON.stringify(info())); }
    if (url.startsWith('/dist/')) return void sendFile(req, res, dist, url.slice(6), {}).catch(fail);
    if (url === '/favicon.ico') { res.writeHead(204, { 'Cache-Control': 'max-age=86400' }); return res.end(); }
    return void sendFile(req, res, pub, url.slice(1), {}).catch(fail);
  };
}
