// Build board. Replay authenticated local messages at exact per-owner revisions.
import { strict as assert } from 'node:assert';
import { pathToFileURL } from 'node:url';
import { createProvider } from '@fjell/read-provider';
import fixture from '../fixtures/build-84.json' with { type: 'json' };

export const owners = fixture.owners;
// A trusted transport supplies the issuer for each delivery, separately
// from a message's shard claim. Here we script those channels explicitly.
const channels = [
  ['linux', 'mac'],
  ['linux', 'mac', 'win'],
  ['mac'],
  ['linux'],
  ['linux', 'linux', 'mac'],
  [],
  ['linux', 'linux'],
];
export function replay({ memo = false, detail = 'ids', deliveries = fixture.steps } = {}) {
  const { view, scope, steps } = fixture;
  assert.equal(deliveries.length, steps.length);
  assert(['ids', 'count'].includes(detail));
  // The fixture is the only trusted source. A service gets these identities from its
  // authenticated transport, never from a request body or a user-controlled URL.
  const grant = { active: true, owners: new Set(owners) };
  const board = createProvider({ scope, owners, authorize: () => grant.active, optimize: memo });
  const latest = new Map();
  try {
    const results = steps.map(({ name, required, expected }, step) => {
      const { send } = deliveries[step];
      assert.equal(send.length, channels[step].length);
      for (const [index, row] of send.entries()) {
        const issuer = channels[step][index];
        assert(grant.owners.has(issuer));
        board.accept(issuer, [row]);
        latest.set(issuer, Math.max(row.rev, latest.get(issuer) ?? 0));
      }
      const read = () => board.read(view, scope, required, detail);
      const { answer } = read();
      assert.deepEqual(read().answer, answer);
      if (detail === 'ids') assert.deepEqual(answer, expected);
      else {
        assert(!Object.hasOwn(answer, 'ids'));
        const { ids, gaps, ...counts } = expected;
        assert.deepEqual(answer, {
          ...counts,
          gaps: gaps.filter(([, gap]) => gap !== 'insufficient-detail'),
        });
      }
      return {
        step: step + 1,
        name,
        required,
        latest: Object.fromEntries(latest),
        messages: send.length,
        answer,
      };
    });
    // Revocation must veto even a repeated, already-memoized read.
    grant.active = false;
    assert.throws(
      () => board.read(view, scope, steps.at(-1).required, detail),
      /^Error: Access denied$/,
    );
    return results;
  } finally {
    board.close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const args = process.argv.slice(2);
  if (!args.every((a) => ['--memo', '--count', '--json'].includes(a)))
    throw new Error('Use --count, --memo or --json');
  const rows = replay({
    memo: args.includes('--memo'),
    detail: args.includes('--count') ? 'count' : 'ids',
  });
  if (args.includes('--json')) console.log(JSON.stringify(rows, null, 2));
  else {
    console.log('Build 84 · exact owner revisions');
    for (const row of rows) {
      const a = row.answer;
      const total =
        a.confirmedCount === null
          ? 'unconfirmed'
          : `${a.confirmedCount} / ${a.confirmedTotal} confirmed`;
      const ids = a.ids?.map(([owner, id]) => owner + ' #' + id).join(', ') || '';
      const gaps = a.gaps.map(([owner, gap]) => owner + ' ' + gap).join(', ');
      console.log(
        [row.step + '. ' + row.name, a.observedCount + ' observed', total, ids, gaps]
          .filter(Boolean)
          .join(' · '),
      );
    }
    console.log('Grant revoked · access denied');
  }
}
