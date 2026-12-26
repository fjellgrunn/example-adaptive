import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildBoard } from '../web/builds.mjs';
import { queryBench } from '../web/queries.mjs';
import { seasonArchive } from '../web/archive.mjs';
import { controls } from '../web/shared.mjs';
import { replay } from '../programs/builds.mjs';
import { cases, decide, compact } from '../programs/plan.mjs';
import observation from '../fixtures/observation.json' with { type: 'json' };
import archive from '../fixtures/archive.json' with { type: 'json' };

test('All 52 combinations have readable results, unique controls and active choices', async () => {
  const plans = await Promise.all(cases.map(async (name) => compact(await decide(name))));
  const tools = controls();
  const board = buildBoard(
    ['ids', 'count'].map((detail) => replay({ detail })),
    tools,
  );
  const query = queryBench({ observation, plans }, tools);
  const season = seasonArchive(archive, tools);
  let count = 0;
  function verify(app, state) {
    const { html, announcement, details } = app.render(state);
    assert(announcement.length > 10);
    assert(!html.includes('undefined'));
    const ids = Array.from(html.matchAll(/ id="([^"]+)"/g), (m) => m[1]);
    assert.equal(new Set(ids).size, ids.length);
    for (const [key, value] of Object.entries(state)) {
      assert(
        html.includes(
          `id="${key}-${value}" data-key="${key}" data-value="${value}" aria-pressed="true"`,
        ),
      );
    }
    count++;
    return { html, details };
  }
  for (const mode of [0, 1]) {
    for (let step = 0; step < 7; step++) {
      for (const memo of [0, 1]) {
        const { details, html } = verify(board, { step, detail: mode, memo });
        assert.equal('ids' in details.answer, !mode);
        if (mode) assert.doesNotMatch(html, /Failed #|test [012]/i);
      }
      const { details, html } = verify(season, { step, player: mode });
      assert.equal(details.read.bytes, archive.players[mode].steps[step].bytes);
      assert(html.includes(archive.players[mode].name));
    }
    for (let step = 0; step < cases.length; step++) {
      assert.deepEqual(
        verify(query, { step, view: mode }).details,
        mode ? observation : plans[step],
      );
    }
  }
  assert.equal(count, 52);
  assert.equal(tools.escape('<a href="a&b">'), '&lt;a href=&quot;a&amp;b&quot;&gt;');
});
test('The checked pages are self-contained and keep fixture-only values out of the bundle', async () => {
  for (const id of ['builds', 'queries', 'archive']) {
    const html = await readFile(new URL('../apps/' + id + '/index.html', import.meta.url), 'utf8');
    assert.match(html, /<noscript>/);
    assert.match(html, /SIL OPEN FONT LICENSE/i);
    assert.doesNotMatch(
      html,
      /<script [^>]*src=|<link [^>]*stylesheet|fetch\(|XMLHttpRequest|private-finisher|Archived training notes\.|postgres:\/\//,
    );
    for (const link of ['builds', 'queries', 'archive'])
      assert(html.includes('../' + link + '/index.html'));
  }
});
