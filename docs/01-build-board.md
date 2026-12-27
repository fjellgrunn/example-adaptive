# 1 · Check exact revisions across three sources

Compare observed and confirmed failure counts for Build 84. Read the result at a required revision of each source, request missing IDs and reject conflicting reports.

[Open Build 84](https://getfjell.com/adaptive/builds/index.html) or extract the [offline apps](https://github.com/fjellgrunn/example-adaptive/releases/download/v0.1.0/fjell-adaptive-apps-0.1.0.zip) and open `apps/builds/index.html`. For the live Node.js program, [install the locked dependencies](../README.md#run-the-programs) once. No database is needed.

## 1. Start with a missing owner

```sh
npm run builds
```

Linux, macOS and Windows each own three different tests numbered 0–2. The host asks for Linux revision 2, macOS revision 2 and Windows revision 1. The first two reports are old and the third is missing. The observed count is `3`. The confirmed count is `null` until the provider receives all three revisions.

In [the program](../programs/builds.mjs), the host creates a provider for one authorized scope. The transport supplies the issuer separately from the message’s shard claim. A live service must authenticate the sender, check the build and visibility of every record, and check the current grant on reads. The demo scripts those trusted channels and a revocable grant.

```js
const board = createProvider({ scope, owners, authorize: () => grant.active, optimize: memo })
board.accept(issuer, [row])
const { answer } = board.read(view, scope, required, detail)
```

The request specifies an exact revision for each owner. The three reports can arrive at different times. Summing their counts is valid because these partitions are disjoint.

## 2. Ask for less detail

```sh
npm run builds -- --count
node programs/builds.mjs --json
```

Select **Count arrives** in the browser. The total is now **2 of 9**. Linux supplies test 1, while macOS has only supplied a count. Toggle **Count only** to see the same count without an `ids` property. An empty ID list would mean complete detail with zero failures. Choose **Test IDs** and **IDs arrive**. Expect `[["linux",1],["mac",2]]`.

<a id="3-make-the-original-conclusion-wrong"></a>

## 3. Check ID invalidation at a new revision

Choose **New revision** and then **Correction**. Linux revision 3 initially withdraws support for test 1. When detail arrives, Linux test **0** replaces it. The macOS result stays valid. Replayed older messages cannot restore Linux test 1.

| Step | Confirmed | Supported failure IDs |
| --- | --- | --- |
| 3 · IDs arrive | 2 of 9 | Linux 1, macOS 2 |
| 4 · New revision | 2 of 9 | macOS 2 |
| 5 · Correction | 2 of 9 | Linux 0, macOS 2 |
| 6 · Old request | Pending | macOS 2 |
| 7 · Conflict | Pending | macOS 2 |

The old request needs Linux revision 2 after it has been discarded. The conflict presents different details at revision 3. Look for `unavailable-history` and `disputed` in the JSON.

## 4. Check the cache boundary

```sh
npm run builds -- --memo
node --test --test-name-pattern='Linux delivery' tests/examples.test.mjs
```

All seven answers must match. The program revokes the grant, repeats a read and requires `Access denied`. The negative test also rejects a Linux message claiming to be macOS. Each run closes the provider. Rerun to start from an empty board.

[Inspect the fixture](../fixtures/build-84.json) · [Observe a real PostgreSQL read →](02-observe.md)
