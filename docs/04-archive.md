# 4 · Read archived records and restore the SQL route

Compare a projected read with a complete Item read from a versioned object store. Verify the number of bytes fetched, the cached response and recovery through the retained PostgreSQL copy.

[Open Season archive](https://getfjell.com/adaptive/archive/index.html) for a replay. To run [the program](../programs/archive.mjs), use the [Node.js setup](../README.md#run-the-programs), Bash, curl and local Docker Engine 28+. The script creates a disposable PostgreSQL database and a versioned SeaweedFS bucket. No cloud credentials are needed.

## 1. Keep the identity fixed

```sh
npm run archive
```

The [fixture](../fixtures/season.json) contains registration `0` under season `2026` and team `harbor`. Its key lists the nearest parent first. The `roster` view includes the shirt number and position. The full record also includes notes. Names come from a separate authorized directory.

```json
{"kt":"registration","pk":0,"loc":[{"kt":"season","lk":"2026"},{"kt":"team","lk":"harbor"}]}
```

The program creates, copies and verifies the snapshot before changing where reads are served. The emitted phases are `sql → copying → copied → verified → cold → sql`. Every transition uses the ticket returned by the preceding operation. PostgreSQL remains the write authority and the example keeps its original SQL copy.

## 2. Compare a view with the full registration

Select **Mina** and click each step. These numbers count object payload bytes returned for each logical read. They exclude SQL, request headers and the earlier transfer.

| Step | Object bytes | What answered |
| --- | ---: | --- |
| SQL start | 0 | Original SQL row |
| Read roster | 182 | Verified range with shirt 7 and position Forward |
| Read again | 0 | Warm SQL view |
| Full record | 75,441 | Separate range including the training notes |
| Evict view | 182 | A new range after the warm copy is removed |
| Outage | 0 | Retained SQL copy after a second eviction |
| Roll back | 0 | SQL after restoring the route |

Switch to **Jon** and try **Full record**. The shorter notes reduce the full read to 465 bytes. The size difference comes from the fixture. For the complete snapshot, the move uploaded 77,746 bytes and fetched 155,492 bytes for two verification reads.

```js
const roster = await db.view(item.key, 'roster', revision)
const complete = await db.get(item.key, revision)
await db.evict()
const restored = await db.rollback(ticket)
```

## 3. Test recovery

The outage step makes the local object adapter throw. It never changes the host’s network configuration. The program verifies the fallback values against the original registration. It then rolls back with the store still offline. Expect **revision 1** and **stale ticket rejected**. An attempt to read revision 0 also fails. Registration ID 0 is valid, while the requested revision must match the actual revision.

The exercise keeps a one-hour retention policy and never requests reclamation. It tests a retained-copy recovery path on SeaweedFS. It cannot establish another provider’s durability, billing or IAM behavior.

The script stops its disposable containers. Repeat the command with fresh records. [Troubleshooting and cleanup](playbooks.md)

[← Compare plans](03-plan.md) · [All four QuickStarts](../README.md)
