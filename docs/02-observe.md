# 2 · Observe a PostgreSQL read

Compare the same ordered page with query observation enabled and disabled. Inspect recorded field names, operators, page size and event counts. Verify that the observer omits filter values.

[Open Query bench](https://getfjell.com/adaptive/queries/index.html) and choose **Read shape** for the recorded result. To reproduce it, use the [Node.js setup](../README.md#run-the-programs), Bash, curl and local Docker Engine 28+. No database account is required.

## 1. Compare the same page twice

```sh
npm run observe
```

[The program](../programs/observe.mjs) creates 80 rows in a disposable PostgreSQL database. Each `teamId` identifies five rows. Four meet the condition `elapsed >= 300`. For each authorized ID from 0 to 7, it sorts the matching rows by `elapsed ASC` and reads two. It compares the complete serialized responses and independently checks the first two IDs.

For `teamId = 0`, expect IDs **32 then 16**. This catches an accidental sort by insertion ID. Elapsed times are unique within each group. For a different dataset with ties, verify stable ordering with your adapter before paging. The 5.3.0 example uses one explicit sort field.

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

<a id="3-check-the-two-off-switches"></a>

## 3. Verify scope isolation and shutdown

The script supplies a different private symbol for one authorized read. The read still succeeds with **zero events**. After `stop()`, the observer’s snapshot must be empty and disabled. Discard any copies previously returned by `snapshot()`.

The last line feeds the eight real observations into a dry run with simulated comparisons. Expect `recommend narrow` and generation 0. The script stops and removes its own database. Run it again for a clean start. [Troubleshooting](playbooks.md)

[← Build 84](01-build-board.md) · [Compare the plans →](03-plan.md)
