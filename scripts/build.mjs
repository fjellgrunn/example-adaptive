import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { buildBoard } from '../web/builds.mjs';
import { queryBench } from '../web/queries.mjs';
import { seasonArchive } from '../web/archive.mjs';
import { controls, connect } from '../web/shared.mjs';
import { replay } from '../programs/builds.mjs';
import { decide, compact, cases } from '../programs/plan.mjs';
import observation from '../fixtures/observation.json' with { type: 'json' };
import archive from '../fixtures/archive.json' with { type: 'json' };

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const check = process.argv[2] === '--check';
const repo = 'https://github.com/fjellgrunn/example-adaptive';
const guides = 'https://getfjell.com/example-adaptive.html';
const { escape } = controls();
const snapshots = ['ids', 'count'].map((detail) => {
  const plain = replay({ detail }),
    memo = replay({ detail, memo: true });
  assert.deepEqual(plain, memo);
  return plain;
});
const plans = await Promise.all(cases.map(async (name) => compact(await decide(name))));
const pages = [
  {
    id: 'builds',
    guide: 'builds',
    name: 'Build board',
    title: 'Build 84',
    topic: 'Read provider',
    question:
      'Check the failure count and IDs at the requested revision of each platform. Compare missing, updated and conflicting reports.',
    commands: 'npm run builds\nnpm run builds -- --count\nnpm run builds -- --memo',
    help: 'Move from step 3 to 5. Linux test 1 disappears before test 0 arrives. The count stays at two. Compare both memo settings.',
    detail: 'Provider answer',
    factory: buildBoard,
    data: snapshots,
  },
  {
    id: 'queries',
    guide: 'plan',
    name: 'Query bench',
    title: 'Query bench',
    topic: 'Observer + optimizer',
    question:
      'Inspect an observed PostgreSQL query. Compare the simulated cost of a scan and an index, then test result order and latency limits.',
    commands:
      'npm run plan\nnpm run plan -- wrong\n# Start local Docker Engine 28+ for the PostgreSQL capture\nnpm run observe',
    help: 'Switch to Read shape for the captured PostgreSQL query. Compare Short horizon with Repeat reads. Try Wrong order to see why matching rows alone are insufficient.',
    detail: 'Decision or observation',
    factory: queryBench,
    data: { plans, observation },
  },
  {
    id: 'archive',
    guide: 'archive',
    name: 'Season archive',
    title: 'Season archive',
    topic: 'Placement',
    question:
      'Read selected fields or a complete record from object storage. Compare bytes fetched, test a cache hit and restore the PostgreSQL read route.',
    commands: '# Start local Docker Engine 28+ for PostgreSQL and SeaweedFS\nnpm run archive',
    help: 'Try Read again, then Full record. Switch players to see how the size of the notes changes a full read. Try Outage and Roll back to check the revision.',
    detail: 'Read and transfer costs',
    factory: seasonArchive,
    data: archive,
  },
];
const mark = (await read('assets/fjell.svg')).replace('<svg ', '<svg aria-hidden="true" ');
const styles = await read('web/style.css');
const license = await Promise.all(
  ['OFL.txt', 'Fraunces-OFL.txt'].map((name) => read('assets/fonts/' + name)),
);
const fonts = await Promise.all(
  [
    ['dm-sans', 'DM Sans'],
    ['fraunces', 'Fraunces'],
  ].map(async ([file, name]) => {
    const bytes = await readFile(new URL('assets/fonts/' + file + '.woff2', root));
    return `@font-face{font-family:'${name}';font-weight:400 700;font-display:swap;src:url(data:font/woff2;base64,${bytes.toString('base64')}) format('woff2')}`;
  }),
);
for (const [index, page] of pages.entries()) {
  const { id, guide, title, topic, question, commands, help, detail, factory, data } = page;
  const app = factory(data, controls());
  const initial = app.render(app.initial);
  const nav = pages
    .map(
      (item) =>
        `<a href="../${item.id}/index.html" ${id === item.id ? 'aria-current="page"' : ''}>${item.name}</a>`,
    )
    .join('');
  const json = JSON.stringify(data).replaceAll('<', '\\u003c');
  const script = `'use strict';(${connect.toString()})((${factory.toString()})(${json},(${controls.toString()})()));`;
  assert(!/<\/script/i.test(script));
  const output = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${escape(question)}">
<meta name="referrer" content="no-referrer">
<title>${escape(title)} · Fjell database examples</title>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(mark)}">
<style>${fonts.join('\n')}\n${styles}</style>
</head>
<body>
<header><div class="wrap">
 <div class="wordmark">${mark} Fjell</div>
 <nav aria-label="Sample apps">${nav}</nav>
 <a class="source" href="${repo}/tree/docs-2026-12-27">Source <span class="out" aria-hidden="true">→</span></a>
</div></header>
<main id="main">
 <div class="intro">
  <div><p class="overline">Example 0${index + 1} / ${topic}</p>
  <h1>${title}</h1><p class="lead">${escape(question)}</p></div>
  <a class="launch" href="${guides}#${guide}">Open QuickStart <span class="out" aria-hidden="true">→</span></a>
 </div>
 <noscript><p>Static example. Enable JavaScript to select another step, or use the commands below to run the full lab.</p><style>.timeline,.turn,.choice{display:none}</style></noscript>
 <div id="stage">${initial.html}</div>
 <div id="live" class="sr" role="status"></div>
 <details><summary>${detail} · JSON</summary><pre id="json">${escape(JSON.stringify(initial.details, null, 2))}</pre></details>
 <details><summary>Run this example locally</summary>
  <p>${escape(help)}</p>
  <p>Use Git, Node.js 22.14+ or 24 and npm 10 or 11. The database exercises also require Bash, curl and local Docker Engine 28+.</p>
  <pre>git clone --branch docs-2026-12-27 --depth 1 ${repo}.git
cd example-adaptive
npm ci --ignore-scripts
${escape(commands)}</pre>
  <p><a href="${repo}/tree/docs-2026-12-27/docs">All four guides on GitHub</a>${id === 'queries' ? ` · <a href="${guides}#observe">Observe a read</a>` : ''}</p>
 </details>
</main>
<footer><span>Fjell · Recorded example · Synthetic data · Runs offline</span><a href="${repo}/releases/tag/docs-2026-12-27">Download all apps <span class="out" aria-hidden="true">→</span></a></footer>
<script type="text/plain" id="font-licenses">${license.join('\n')}</script>
<script>${script}</script>
</body>
</html>
`;
  const file = new URL('apps/' + id + '/index.html', root);
  if (check) {
    const saved = await readFile(file, 'utf8');
    assert(saved === output, 'Run npm run build to refresh ' + id);
  } else {
    await mkdir(new URL('./', file), { recursive: true });
    await writeFile(file, output);
  }
  console.log((check ? 'Verified ' : 'Built ') + id + ' · ' + Buffer.byteLength(output) + ' B');
}
