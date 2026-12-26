import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { replay } from '../programs/builds.mjs';
import { decide, compact, cases, train } from '../programs/plan.mjs';
import { race, expectedPage } from '../programs/race.mjs';
import { database, localAddress } from '../programs/lab.mjs';
import archive from '../fixtures/archive.json' with { type: 'json' };
import observed from '../fixtures/observation.json' with { type: 'json' };
import fixture from '../fixtures/build-84.json' with { type: 'json' };

const run = (name, ...args) =>
  execFileSync(process.execPath, ['programs/' + name + '.mjs', ...args], {
    encoding: 'utf8',
    stdio: 'pipe',
    cwd: new URL('../', import.meta.url),
  });
test('The installed consumer and the fixture use the same published contract', async () => {
  const canonical = await readFile(
    new URL('../node_modules/@fjell/read-provider/fixtures/build-84.json', import.meta.url),
    'utf8',
  );
  assert.deepEqual(fixture, JSON.parse(canonical));
  assert.deepEqual(
    replay().map((s) => s.answer),
    fixture.steps.map((step) => step.expected),
  );
});
test('Counts can be confirmed before identities. Corrections withdraw a single identity.', () => {
  for (const detail of ['count', 'ids']) {
    const rows = replay({ detail });
    assert.deepEqual(replay({ detail, memo: true }), rows);
    assert.equal(rows[0].answer.observedCount, 3);
    assert.deepEqual(
      rows.map((row) => row.answer.confirmedCount),
      [null, 2, 2, 2, 2, null, null],
    );
    assert.deepEqual(
      rows.map((row) => row.answer.confirmedTotal),
      [null, 9, 9, 9, 9, null, null],
    );
    if (detail === 'count') {
      assert(rows.every((row) => !('ids' in row.answer)));
      assert.deepEqual(rows[1].answer.gaps, []);
    } else {
      assert.deepEqual(rows[1].answer.gaps, [['mac', 'insufficient-detail']]);
      assert.deepEqual(rows[2].answer.ids, [
        ['linux', 1],
        ['mac', 2],
      ]);
      assert.deepEqual(rows[3].answer.ids, [['mac', 2]]);
      assert.deepEqual(rows[4].answer.ids, [
        ['linux', 0],
        ['mac', 2],
      ]);
    }
    assert.deepEqual(rows[5].answer.gaps, [['linux', 'unavailable-history']]);
    assert.deepEqual(rows[6].answer.gaps, [['linux', 'disputed']]);
  }
});
test('A Linux delivery cannot speak for macOS even with memoization', () => {
  const deliveries = structuredClone(fixture.steps);
  deliveries[0].send[0].shard = 'mac';
  assert.throws(() => replay({ deliveries, memo: true }), /Access denied/);
  assert.throws(() => replay({ detail: 'all' }));
});
test('The CLI exposes the checked answers and ends with revocation', () => {
  assert.deepEqual(JSON.parse(run('builds', '--memo', '--json')), replay());
  assert.match(run('builds'), /linux #0, mac #2[^\0]*Grant revoked · access denied/);
  assert.doesNotMatch(run('builds', '--count'), /#0|insufficient-detail/);
  assert.throws(() => run('builds', '--unknown'), /Use --count/);
});
test('The two fastest finishers differ from the natural insertion order', () => {
  for (let i = 0; i < 16; i++) {
    const page = expectedPage(i);
    assert.deepEqual(
      page.map((x) => x.id),
      [32 + i, 16 + i],
    );
    assert.deepEqual(
      page.map((x) => x.elapsed),
      [330 + i, 370 + i],
    );
    const team = race.filter((r) => r.teamId === i);
    assert.equal(new Set(team.map((r) => r.elapsed)).size, 5);
    assert.equal(team.filter((r) => r.elapsed >= 300).length, 4);
    const unfiltered = team.sort((a, b) => a.elapsed - b.elapsed).slice(0, 2);
    assert(unfiltered[0].elapsed < 300);
    assert.notDeepEqual(
      unfiltered.map((r) => r.id),
      page.map((r) => r.id),
    );
  }
  assert.doesNotMatch(JSON.stringify(observed), /2026-|private-finisher|value"|postgres:/);
  assert.deepEqual(observed.shape.order, [{ field: 'elapsed', direction: 'ASC' }]);
  assert.deepEqual(observed.shape.parents, ['team']);
  assert.equal(train().length, observed.reads);
});
test('One read cannot justify a trial. Four future reads cannot pay for this build.', async () => {
  const one = compact(await decide('one'));
  assert.equal(one.reads, 1);
  assert.equal(one.reason, 'insufficient-support');
  assert.deepEqual(one.trials, []);
  const short = compact(await decide('short'));
  assert.equal(short.horizon, 4);
  assert.equal(short.reason, 'no-safe-gain');
  assert(short.trials.every((t) => t.status === 'benefit' && t.build > short.horizon * t.original));
  assert.equal(short.proposal, null);
});
test('A dry run proposes an index without applying it', async () => {
  const report = compact(await decide());
  assert.equal(report.generation, 0);
  assert.equal(report.action, 'recommend');
  assert.equal(report.proposal.kind, 'narrow');
  assert.deepEqual(report.proposal.keys, [
    { field: 'teamId', direction: 'ASC' },
    { field: 'elapsed', direction: 'ASC' },
  ]);
  assert.deepEqual(
    report.trials.map((t) => [t.kind, t.pairs, t.candidate]),
    [
      ['narrow', 8, 3],
      ['covering', 8, 5],
    ],
  );
  assert.equal((await decide('repeat', train(undefined, 2))).trace.reason, 'insufficient-support');
});
test('Wrong ordering aborts comparison. A better mean cannot hide a bad tail.', async () => {
  const wrong = compact(await decide('wrong'));
  assert.equal(wrong.action, 'abort');
  assert.equal(wrong.reason, 'parity');
  assert.equal(wrong.proposal, null);
  assert.deepEqual(wrong.trials, [{ kind: 'narrow', status: 'parity' }]);
  const slow = compact(await decide('slow'));
  assert.equal(slow.action, 'abstain');
  assert.equal(slow.proposal, null);
  assert(
    slow.trials.every(
      (t) => t.tail === 41 && t.status === 'regression' && t.candidate < t.original,
    ),
  );
  for (const name of cases) assert.equal((await decide(name)).trace.generation, 0);
  assert.match(run('plan'), /repeat · recommend · narrow/);
  assert.match(run('plan', 'wrong'), /abort · parity/);
  assert.throws(() => run('plan', 'unknown'), /Choose one of/);
  assert.throws(() => run('plan', 'one', 'extra'), /Supply a single scenario/);
});
test('The archive capture preserves keys and measures individual object payloads', async () => {
  assert.equal(archive.revision, 1);
  assert.deepEqual(archive.phases, ['sql', 'copying', 'copied', 'verified', 'cold', 'sql']);
  assert.equal(archive.traffic.verification, 2 * archive.traffic.upload);
  let total = 0;
  for (const [i, { key, steps, fields }] of archive.players.entries()) {
    assert.equal(key.pk, i);
    assert.deepEqual(key.loc, [
      { kt: 'season', lk: '2026' },
      { kt: 'team', lk: 'harbor' },
    ]);
    assert.deepEqual(Object.keys(fields).sort(), ['position', 'shirt']);
    assert.deepEqual(
      steps.map((s) => s.kind),
      ['sql', 'range', 'hit', 'range', 'range', 'fallback', 'sql'],
    );
    assert.deepEqual(
      steps.map((s) => s.bytes),
      i ? [0, 181, 0, 465, 181, 0, 0] : [0, 182, 0, 75441, 182, 0, 0],
    );
    total += steps.reduce((n, s) => n + s.bytes, 0);
  }
  assert.equal(total, archive.traffic.range);
  assert.doesNotMatch(JSON.stringify(archive), /training notes|http:|postgres:/);
});
test('The lab rejects nonlocal targets and never needs a developer connection string', () => {
  for (const input of [
    null,
    '127.0.0.1:80',
    '127.0.0.1:65536',
    'example.org:8080',
    '127.0.0.1:8123/?',
    '0.0.0.0:8000',
    'localhost:8080',
    'https://127.0.0.1:443',
  ]) {
    assert.throws(() => localAddress(input));
  }
  assert.equal(localAddress('127.0.0.1:33110'), 33110);
  const old = { LAB_NAME: process.env.LAB_NAME, LAB_DATABASE: process.env.LAB_DATABASE };
  try {
    delete process.env.LAB_NAME;
    assert.throws(() => database(), /Use npm run lab/);
    process.env.LAB_NAME = 'fjell_' + 'a'.repeat(24);
    process.env.LAB_DATABASE = '127.0.0.1:34567';
    assert.equal(database().port, 34567);
    assert.equal(database().host, '127.0.0.1');
  } finally {
    for (const key of ['LAB_NAME', 'LAB_DATABASE']) {
      if (old[key] === undefined) delete process.env[key];
      else process.env[key] = old[key];
    }
  }
});
