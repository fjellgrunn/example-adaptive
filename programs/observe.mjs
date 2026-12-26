// Race results. Record the query shape and compare every authorized page.
import assert from 'node:assert/strict';
import { createRegistry } from '@fjell/lib';
import {
  createCoordinate,
  createOptions,
  createQueryObserver,
  createSequelizeLibrary,
} from '@fjell/lib-sequelize';
import { DataTypes, Sequelize } from 'sequelize';
import { publicShape } from './observation.mjs';
import { race, expectedPage } from './race.mjs';
import { capture, database } from './lab.mjs';

const { database: name, user, password, host, port } = database();
const db = new Sequelize(name, user, password, {
  dialect: 'postgres',
  host,
  port,
  logging: false,
  pool: { min: 0, max: 2 },
});
try {
  const model = db.define('finish', {
    id: { type: DataTypes.INTEGER, primaryKey: true },
    teamId: { type: DataTypes.INTEGER, allowNull: false },
    elapsed: DataTypes.INTEGER,
    label: DataTypes.STRING,
  });
  const { operations } = createSequelizeLibrary(
    createRegistry(),
    createCoordinate(['finish', 'team']),
    [model],
    createOptions(),
  );
  await model.sync();
  const stamp = new Date('2026-04-01T00:00:00Z');
  await model.bulkCreate(race.map((row) => ({ ...row, createdAt: stamp, updatedAt: stamp })));
  // Only synthetic, preauthorized teams are in this fixture. In a service, check
  // the caller's grant before issuing the operation, independently of observation.
  const scope = Symbol();
  const observer = createQueryObserver({ scope, models: [model], capacity: 8 });
  const read = (teamId) =>
    operations.all(
      {
        compoundCondition: {
          compoundType: 'AND',
          conditions: [{ column: 'elapsed', operator: '>=', value: 300 }],
        },
        orderBy: [{ field: 'elapsed', direction: 'asc' }],
      },
      [{ kt: 'team', lk: teamId }],
      { limit: 2, offset: 0 },
    );
  const normalize = (result) => JSON.parse(JSON.stringify(result));
  let events;
  try {
    const plain = await read(0);
    const masked = await observer.run(Symbol(), () => read(0));
    assert.deepEqual(normalize(masked), normalize(plain));
    assert.equal(observer.snapshot().events.length, 0);
    for (let team = 0; team < 8; team++) {
      const expected = await read(team);
      const actual = await observer.run(scope, () => read(team));
      assert.deepEqual(normalize(actual), normalize(expected));
      assert.equal(actual.metadata.total, 4);
      assert.deepEqual(
        actual.items.map((item) => ({ id: item.key.pk, elapsed: item.elapsed })),
        expectedPage(team),
      );
    }
    events = observer.snapshot().events;
    assert.equal(events.length, 8);
  } finally {
    observer.stop();
  }
  assert.equal(observer.snapshot().enabled, false);
  assert.deepEqual(observer.snapshot().events, []);
  const shapes = events.map((event, i) => publicShape(event, i + 1));
  const shape = shapes[0];
  for (const other of shapes) assert.deepEqual(other, shape);
  const { decide } = await import('./plan.mjs');
  const { trace, proposal } = await decide('repeat', events, scope);
  assert.equal(trace.action, 'recommend');
  assert.equal(proposal?.kind, 'narrow');
  assert.equal(trace.generation, 0);
  // Both normal and recording runs validate the entire observation first.
  await capture('observation', { reads: events.length, shape });
  console.log(
    events.length +
      ' observed reads · ordered pages match · ' +
      shape.cardinality +
      ' of ' +
      shape.total +
      ' results per page',
  );
  console.log('Other scope · no events. After stop · no retained events.');
  console.log(JSON.stringify(shape, null, 2));
  console.log(
    'Observed inputs + simulated holdouts · ' +
      trace.action +
      ' ' +
      proposal.kind +
      ' · generation ' +
      trace.generation,
  );
} finally {
  await db.close();
}
