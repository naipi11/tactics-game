// serve.ts — a pocket static server for local play.
//
//   node serve.ts            # http://localhost:8080
//   PORT=9000 node serve.ts  # somewhere else
//
// It serves the game/ directory and nothing beyond it: paths are
// normalised and anything that climbs out of game/ is refused.

import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), 'game');
const port = Number(process.env.PORT || 8080);

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = createServer((request, response) => {
  const url = new URL(request.url || '/', 'http://localhost');
  const wanted = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
  const filePath = normalize(join(root, wanted));
  if (!filePath.startsWith(root)) {
    response.writeHead(403, { 'Content-Type': 'text/plain' });
    response.end('That tile is off the island.');
    return;
  }
  try {
    if (!statSync(filePath).isFile()) throw new Error('not a file');
    response.writeHead(200, {
      'Content-Type': CONTENT_TYPES[extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    response.end(readFileSync(filePath));
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain' });
    response.end('Nothing stands on that tile.');
  }
});

server.listen(port, () => {
  console.log(`Emberfall Tactics at http://localhost:${port}/  (Ctrl+C to let the island fall)`);
});
