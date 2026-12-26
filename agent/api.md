# Commands and source

| Command | Entry point | Output |
| --- | --- | --- |
| `npm run builds -- --memo --json` | [builds.mjs](../programs/builds.mjs) | Seven exact revision requests and checked answers |
| `npm run observe` | [observe.mjs](../programs/observe.mjs) | Eight scoped PostgreSQL observations and a shape |
| `npm run plan -- wrong` | [plan.mjs](../programs/plan.mjs) | Parity abort, generation zero |
| `npm run archive` | [archive.mjs](../programs/archive.mjs) | SQL, versioned objects, rollback and bytes per read |
| `npm run build` | [build.mjs](../scripts/build.mjs) | Three offline pages under `apps/` |

Commands are run from the repository root after `npm ci --ignore-scripts`. The supported public interface here is the set of example commands. Use the linked upstream libraries for production integrations.
