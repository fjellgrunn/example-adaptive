// Read a season across a move. Keep SQL fallback for the entire demonstration.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { CreateBucketCommand, PutBucketVersioningCommand, S3Client } from '@aws-sdk/client-s3';
import { install, PostgresPlacement, S3Objects } from '@fjell/placement';
import { Pool } from 'pg';
import { capture, database, localAddress } from './lab.mjs';
import profile from '../fixtures/season.json' with { type: 'json' };
import items from '../fixtures/items.json' with { type: 'json' };

const pool = new Pool({ ...database(), max: 4 });
const client = new S3Client({
  region: 'us-east-1',
  endpoint: 'http://127.0.0.1:' + localAddress(process.env.LAB_OBJECTS),
  forcePathStyle: true,
  maxAttempts: 1,
  credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
});
const Bucket = 'fjell-lab-' + randomUUID();
const season = structuredClone(items);
season[3].notes = 'Archived training notes. '.repeat(3000);
try {
  await client.send(new CreateBucketCommand({ Bucket }));
  await client.send(
    new PutBucketVersioningCommand({ Bucket, VersioningConfiguration: { Status: 'Enabled' } }),
  );
  await install(pool);
  const adapter = new S3Objects(client, Bucket);
  let offline = false;
  const traffic = { upload: 0, verification: 0, range: 0 };
  // Count the bytes actually returned by each object read. Cache entries
  // and SQL fallback can hold bytes without fetching any from the bucket.
  const objects = {
    async create(id, body) {
      traffic.upload += body.length;
      return adapter.create(id, body);
    },
    async read(id, pin, size, span) {
      if (offline) throw new Error('Simulated outage');
      const data = await adapter.read(id, pin, size, span);
      if (span) traffic.range += data.length;
      else traffic.verification += data.length;
      return data;
    },
  };
  const events = [];
  const db = new PostgresPlacement(pool, objects, profile, {
    scope: randomUUID(),
    warm: true,
    onEvent: (event) => events.push(event),
  });
  const initial = await db.create(season);
  const { revision } = initial;
  assert.equal(revision, 1);
  const players = [];
  const phases = [initial.phase];
  const registrations = season.filter((row) => row.key.kt === 'registration');
  for (const item of registrations) {
    // Fictional names come separately from the authorized player directory.
    const name = season.find(
      (row) => row.key.kt === 'player' && row.key.pk === item.refs.player.key.pk,
    ).name;
    const baseline = await db.view(item.key, 'roster', revision);
    assert.deepEqual(baseline.value.fields, { shirt: item.shirt, position: item.position });
    players.push({
      name,
      key: item.key,
      fields: baseline.value.fields,
      steps: [{ mode: 'before', kind: events.at(-1).kind, bytes: 0 }],
    });
  }
  let ticket = await db.begin(initial, { retentionSeconds: 3600 });
  phases.push(ticket.phase);
  for (const phase of ['copied', 'verified', 'cold']) {
    ticket = await db.step(ticket);
    assert.equal(ticket.phase, phase);
    assert.equal(ticket.revision, revision);
    phases.push(phase);
  }
  assert.equal(traffic.verification, 2 * traffic.upload);
  await assert.rejects(db.view(registrations[0].key, 'roster', 0), { code: 'CONFLICT' });
  async function read(i, mode, expected) {
    const item = registrations[i];
    const player = players[i];
    const before = traffic.range;
    const logLength = events.length;
    const result =
      mode === 'full'
        ? await db.get(item.key, revision)
        : await db.view(item.key, 'roster', revision);
    assert.equal(result.revision, revision);
    if (mode === 'full') assert.deepEqual(result.value, item);
    else {
      assert.deepEqual(result.value.fields, player.fields);
      assert.deepEqual(result.value.key, player.key);
      assert(!JSON.stringify(result.value).includes('notes'));
    }
    assert.equal(events.length, logLength + 1);
    const { kind, bytes: segment } = events.at(-1);
    assert.equal(kind, expected);
    const bytes = traffic.range - before;
    assert.equal(bytes, kind === 'range' ? segment : 0);
    player.steps.push({ mode, kind, bytes });
  }
  for (let i = 0; i < players.length; i++) {
    await read(i, 'roster', 'range');
    await read(i, 'warm', 'hit');
    await read(i, 'full', 'range');
    await db.evict();
    await read(i, 'evicted', 'range');
    await db.evict();
    offline = true;
    try {
      await read(i, 'outage', 'fallback');
    } finally {
      offline = false;
    }
  }
  // No remote store is needed to roll back while this SQL copy is retained.
  offline = true;
  const restored = await db.rollback(ticket);
  assert.equal(restored.phase, 'sql');
  assert.equal(restored.revision, revision);
  phases.push(restored.phase);
  await assert.rejects(db.rollback(ticket), { code: 'CONFLICT' });
  for (let i = 0; i < players.length; i++) await read(i, 'restored', 'sql');
  const report = { revision, phases, players, traffic };
  await capture('archive', report);
  console.log(phases.join(' → ') + ' · revision ' + revision);
  for (const player of players)
    console.log(
      player.name + ' · ' + player.steps.map((s) => s.mode + ' ' + s.bytes + ' B').join(' · '),
    );
  console.log(
    'Object payload bytes per read. Transfer upload ' +
      traffic.upload +
      ' B · verification ' +
      traffic.verification +
      ' B.',
  );
  console.log('Outage fallback and offline rollback verified. Stale ticket rejected.');
} finally {
  client.destroy();
  await pool.end();
}
