// Optional convenience for browsers that restrict local files.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const files = new Map(
  await Promise.all(
    ['builds', 'queries', 'archive'].map(async (name) => [
      '/' + name + '/index.html',
      await readFile(new URL('../apps/' + name + '/index.html', import.meta.url)),
    ]),
  ),
);
const server = createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method))
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
  if (req.url === '/') return res.writeHead(302, { Location: '/builds/index.html' }).end();
  const body = files.get(req.url);
  if (!body) return res.writeHead(404).end('Unknown app');
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(body);
});
server.listen(4173, '127.0.0.1', () => console.log('Fjell field labs · http://127.0.0.1:4173/'));
