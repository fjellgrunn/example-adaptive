// This example knows the one shape it is willing to publish. Validate the
// entire event, including nested arrays, before constructing the public copy.
// Unknown fields must never reach an assertion diff, stdout or --record.
import { isDeepStrictEqual } from 'node:util';

export function publicShape(event, request) {
  const reject = () => {
    throw new Error('Observation outside the approved synthetic schema');
  };
  if (!event || !Number.isSafeInteger(request) || request < 1) reject();
  const { latencyMs, bytes } = event;
  if (
    !Number.isFinite(latencyMs) ||
    latencyMs < 0 ||
    !Number.isSafeInteger(bytes) ||
    bytes < 0 ||
    bytes > 1_048_576
  )
    reject();
  const allowed = {
    model: 'finish',
    operation: 'all',
    predicates: [
      { field: 'elapsed', operator: 'gte' },
      { field: 'teamId', operator: 'eq' },
    ],
    projection: ['createdAt', 'elapsed', 'id', 'label', 'teamId', 'updatedAt'],
    order: [{ field: 'elapsed', direction: 'ASC' }],
    parents: ['team'],
    pagination: { limited: true, offset: false },
    bytes,
    cardinality: 2,
    total: 4,
  };
  if (!isDeepStrictEqual(event, { ...allowed, request, sequence: 1, latencyMs })) reject();
  return allowed;
}

// A failed purge is a diagnostic boundary too. Never include an event,
// snapshot or value from an unexpected field in the error.
export function verifyEmpty(snapshot, stopped = false) {
  if (
    !Array.isArray(snapshot?.events) ||
    snapshot.events.length !== 0 ||
    (stopped && snapshot.enabled !== false)
  ) {
    throw new Error('Expected an empty observer');
  }
}
