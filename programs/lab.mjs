import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';

export function localAddress(addr) {
  assert.match(addr ?? '', /^127\.0\.0\.1:[1-9]\d{0,4}$/, 'Use npm run lab');
  const port = Number(addr.split(':')[1]);
  assert(port >= 1024 && port <= 65535);
  return port;
}
export function database() {
  const name = process.env.LAB_NAME;
  assert.match(name ?? '', /^fjell_[a-f0-9]{24}$/, 'Use npm run lab');
  return {
    host: '127.0.0.1',
    port: localAddress(process.env.LAB_DATABASE),
    database: name,
    user: 'postgres',
    password: name,
    ssl: false,
  };
}
export async function capture(name, report) {
  const file = new URL('../fixtures/' + name + '.json', import.meta.url);
  if (process.argv[2] === '--record') await writeFile(file, JSON.stringify(report, null, 2) + '\n');
  else
    assert.deepEqual(
      report,
      JSON.parse(await readFile(file, 'utf8')),
      'Unexpected result for ' + name + '. Investigate before updating fixtures.',
    );
}
