// Query bench. Only the first eight requests are observations.
// The timing model below is explicit teaching data, never an application speed claim.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { Optimizer } from '@fjell/optimizer';
import { expectedPage } from './race.mjs';
import sample from '../fixtures/observation.json' with { type: 'json' };

export const cases = ['one', 'short', 'repeat', 'wrong', 'slow'];
export function train(shape = sample.shape, n = 8) {
  return Array.from({ length: n }, (_, i) => ({
    ...shape,
    request: i + 1,
    sequence: 1,
    latencyMs: 12,
  }));
}

export async function decide(scenario = 'repeat', events = train(), scope = Symbol()) {
  assert(cases.includes(scenario), 'Choose one of ' + cases.join(', '));
  const catalog = {
    model: 'finish',
    fields: ['id', 'teamId', 'elapsed', 'label', 'createdAt', 'updatedAt'],
    unique: ['id'],
  };
  const policy = {
    minReads: 4,
    minHoldout: 8,
    minBenefit: 0.2,
    hysteresis: 0.1,
    cooldown: 2,
    retireAfter: 2,
    maxTailRatio: 1.4,
    maxTailMs: 25,
    maxLockMs: 250,
    maxLagMs: 0,
    maxBytes: 1048576,
    maxTrials: 2,
    horizon: scenario === 'short' ? 4 : 1000,
    storageMsPerMiB: 1,
    egressMsPerMiB: 0,
  };
  const planner = new Optimizer({ scope, catalog, policy, mode: 'dry-run' });
  const window = scenario === 'one' ? events.slice(0, 1) : events;
  // Independent ordered records for eight new owners, separate from training.
  const copies = Array.from({ length: 8 }, (_, i) => ({
    team: i + 8,
    results: expectedPage(i + 8),
  }));
  const lab = {
    scope,
    isolated: true,
    readOnly: true,
    supports: ['narrow', 'covering'],
    async run(plan, compare) {
      const cover = plan.kind === 'covering';
      for (const { team, results } of copies) {
        const binding = JSON.stringify([
          'fixture',
          'first-two',
          'team',
          team,
          'elapsed-asc',
          'policy-1',
        ]);
        const original = {
          scope,
          binding,
          revision: { version: 1, total: 4 },
          cursor: null,
          records: results,
        };
        const candidate = { ...original, records: structuredClone(results) };
        if (scenario === 'wrong' && team === 10) candidate.records.reverse();
        const ms = scenario === 'slow' && team === 15 ? 41 : cover ? 5 : 3;
        compare({
          request: team + 1,
          original: { ms: 12, answer: original },
          candidate: { ms, answer: candidate },
        });
      }
      return {
        estimateMs: 4,
        buildMs: cover ? 120 : 60,
        storageBytes: cover ? 524288 : 131072,
        lockMs: 1,
        lagMs: 0,
        writeMs: 0,
        invalidationMs: 0,
        egressBytes: 0,
      };
    },
  };
  const trace = await planner.step(scope, 1, window, lab);
  assert.equal(planner.state().generation, 0);
  return { scenario, policy, trace, proposal: planner.proposal() };
}
export function compact(result) {
  const { scenario, policy, trace, proposal } = result;
  return {
    scenario,
    reads: trace.reads,
    horizon: policy.horizon,
    action: trace.action,
    reason: trace.reason,
    generation: trace.generation,
    trials: trace.trials
      .filter((t) => ['narrow', 'covering'].includes(t.kind))
      .map(({ kind, status, measurement: m }) => ({
        kind,
        status,
        ...(m
          ? {
              pairs: m.count,
              original: m.original.mean,
              candidate: m.candidate.mean,
              tail: m.candidate.p99,
              build: m.buildMs,
            }
          : {}),
      })),
    proposal: proposal ?? null,
  };
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [scenario = 'all', ...extras] = process.argv.slice(2);
  assert(extras.length === 0, 'Supply a single scenario');
  console.log('Simulated holdout times · no index changes');
  for (const name of scenario === 'all' ? cases : [scenario]) {
    const { trace, proposal } = await decide(name);
    console.log(
      [
        name,
        trace.action,
        proposal?.kind ?? trace.reason,
        trace.trials.map((t) => t.kind + ' ' + t.status).join(', '),
        'generation ' + trace.generation,
      ]
        .filter(Boolean)
        .join(' · '),
    );
  }
}
