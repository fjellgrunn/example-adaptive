import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { publicShape, verifyEmpty } from '../programs/observation.mjs';
import { train } from '../programs/plan.mjs';
import observed from '../fixtures/observation.json' with { type: 'json' };

test('Only the approved schema is publishable, including nested fields', () => {
  const [event] = train();
  const safe = publicShape(event, 1);
  assert.deepEqual(safe, observed.shape);
  assert.notEqual(safe.predicates[0], event.predicates[0]);
  assert(!('request' in safe || 'latencyMs' in safe || 'sequence' in safe));
  const marker = 'never-publish-this-value';
  for (const inject of [
    (e) => {
      e.unexpected = marker;
    },
    (e) => {
      e.predicates[0].value = marker;
    },
    (e) => {
      e.order[0].direction = marker;
    },
    (e) => {
      e.pagination.offset = marker;
    },
    (e) => {
      e.projection.push(marker);
    },
    (e) => {
      e.parents[0] = marker;
    },
    (e) => {
      e.latencyMs = marker;
    },
    (e) => {
      e.latencyMs = -1;
    },
    (e) => {
      e.bytes = marker;
    },
    (e) => {
      e.bytes = -1;
    },
    (e) => {
      e.bytes = 1048577;
    },
    (e) => {
      e.request = 2;
    },
  ]) {
    const changed = structuredClone(event);
    inject(changed);
    assert.throws(
      () => publicShape(changed, 1),
      (error) => {
        assert(!String(error).includes(marker));
        return error.message === 'Observation outside the approved synthetic schema';
      },
    );
  }
  assert.throws(() => publicShape(null, 1));
  assert.throws(() => publicShape(event, 0));
});

test('Reject remote contexts and pre-28 or unrecognized Docker engines before running containers', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'fjell-socket-test-'));
  try {
    // Local stub. The test must never require real Docker or invoke docker run.
    await writeFile(
      join(dir, 'docker'),
      `#!/bin/sh
case "$1" in
  version) echo "$TEST_VERSION";;
  context) echo "$TEST_CONTEXT";;
  *) echo "unexpected container command" >&2;exit 91;;
esac
`,
      { mode: 0o700 },
    );
    for (const [context, version, why] of [
      ['ssh://example.invalid', '29.0.1', /local Docker socket/],
      ['unix:///var/run/docker.sock', '27.5.1', /28 or newer/],
      ['unix:///var/run/docker.sock', 'unknown', /28 or newer/],
    ]) {
      const result = spawnSync('bash', ['scripts/lab.sh', 'observe'], {
        cwd: new URL('../', import.meta.url),
        encoding: 'utf8',
        env: { PATH: dir + ':/usr/bin:/bin', TEST_CONTEXT: context, TEST_VERSION: version },
      });
      assert.equal(result.status, 1);
      assert.match(result.stderr, why);
      assert.doesNotMatch(result.stderr, /unexpected container command/);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('A failed purge reports neither retained events nor unknown values', () => {
  const marker = 'unexpected-test-payload-8315';
  verifyEmpty({ events: [], enabled: true });
  verifyEmpty({ events: [], enabled: false }, true);
  for (const snapshot of [
    { events: [{ newField: marker }], enabled: false },
    { events: [], enabled: true },
    { events: marker, enabled: false },
    { events: [], enabled: marker },
    null,
  ]) {
    assert.throws(
      () => verifyEmpty(snapshot, true),
      (error) => {
        assert.equal(error.message, 'Expected an empty observer');
        assert(!inspect(error, { depth: null }).includes(marker));
        return true;
      },
    );
  }
});
