// The site as GitHub Pages serves it, for the tests: node tests/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.wav': 'audio/wav' };

// extra: other folders to serve, { '/name/': folder }
export function serve(port = 0, extra = {}) {
  return new Promise((ok) => {
    const s = createServer(async (q, r) => {
      let path = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (path.endsWith('/')) path += 'index.html';
      const other = Object.keys(extra).find((k) => path.startsWith(k)), file = other ? join(extra[other], normalize(path.slice(other.length))) : join(ROOT, normalize(path));
      try { const b = await readFile(file); r.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end('404'); }
    });
    s.listen(port, '127.0.0.1', () => ok({ url: `http://localhost:${s.address().port}/`, close: () => s.close() }));
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) serve(+process.argv[2] || 8080).then((s) => console.log(s.url));
