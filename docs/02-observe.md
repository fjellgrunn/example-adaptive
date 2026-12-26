# 2 · Observe a PostgreSQL read

**About 5 minutes after image download.** A results page shows the fastest two finishers on a team. Capture the query shape without changing their order or retaining names and filter values.

[Open Query bench](https://getfjell.com/adaptive/queries/index.html) and choose **Read shape** for the recorded result. To reproduce it, use the [Node.js setup](../README.md#run-the-programs), Bash, curl and local Docker Engine 28+. No database account is required.

## 1. Compare the same page twice

```sh
npm run observe
```

[The program](../programs/observe.mjs) creates a disposable PostgreSQL database with 16 fictional teams and five finishers per team. One time per team falls below the 300-second threshold. Four qualify. Dropping the filter changes both the total and who comes first. It reads authorized teams 0–7 once normally and once inside a private observer. The check compares the complete serialized responses and independently checks who finished first and second.

On team 0, expect IDs **32 then 16**. This catches an accidental sort by insertion ID. Times are unique within each team. For a different dataset with ties, verify stable ordering with your adapter before paging. The 5.3.0 example uses one explicit sort field.

## 2. Read the shape

The application authorizes the read first. The scope symbol limits collection. It grants no access to rows. Keep one observer per permitted scope and model set.

```js
const scope = Symbol()
const observer = createQueryObserver({ scope, models: [model], capacity: 8 })
try {
  const page = await observer.run(scope, () => read(0))
  const { events } = observer.snapshot()
  // Compare the page with the ordinary read before using the observations.
} finally {
  observer.stop()
}
```

The executable wraps all eight reads before stopping. Each calls `operations.all` for one team, filters on elapsed time, sorts by `elapsed ASC` and requests two results at offset zero.

| Inspect | Expected |
| --- | --- |
| Events | 8 matching reads |
| Shape | `finish.all` with `elapsed gte` and `teamId eq` |
| Parent and page | `team`, limited, no offset, 2 of 4 records |
| Bytes | 118 estimated scalar payload bytes for this fixture |

The byte estimate excludes transport overhead. [The saved observation](../fixtures/observation.json) keeps one normalized shape and a count. The demo checks every event against an explicit list of permitted fields, operators and nested values. It rejects unknown data before printing or recording a shape. Per-request identifiers and variable timings stay out of the saved fixture. Even field names can be sensitive. Review what your own application permits.

## 3. Check the two off switches

The script supplies a different private symbol for one authorized read. The read still succeeds with **zero events**. After `stop()`, the observer’s snapshot must be empty and disabled. A copy you already obtained from `snapshot()` remains yours to handle. Discard it after use.

The last line feeds the eight real observations into a dry run with simulated comparisons. Expect `recommend narrow` and generation 0. The script stops and removes its own database. Run it again for a clean start. [Troubleshooting](playbooks.md)

[← Build 84](01-build-board.md) · [Compare the plans →](03-plan.md)
