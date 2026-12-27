# 3 · Compare the cost of a scan and an index

Run a dry comparison using the PostgreSQL query from guide 2. Change the expected read count and check the effects of index construction, incorrect result order and slow reads.

[Open Query bench](https://getfjell.com/adaptive/queries/index.html) or use the [Node.js setup](../README.md#run-the-programs). This exercise works without Docker. It uses a [recorded PostgreSQL shape](../fixtures/observation.json), a real dry-run optimizer and deliberately simulated trial times. No index is created.

## 1. Start with too little evidence

```sh
npm run plan -- one
npm run plan -- short
```

The first run sees one request. The policy requires at least four, so expect `abstain` and `insufficient-support`. The second sees eight requests but expects only four future reads. Four ordinary reads at 12 ms each cost 48 ms. The 60 ms narrow index build alone would cost more.

## 2. Keep the query and increase the forecast

```sh
npm run plan -- repeat
```

Select **Repeat reads**. The forecast is now 1,000 reads. The original averages 12 ms, a narrow index 3 ms and a covering index 5 ms in the simulation. The budget includes construction, lock time and storage. For the narrow index, 3,000 ms of reads plus 60 ms to build, 1 ms to lock and 0.125 ms of modeled storage cost come to 3,061.125 ms, compared with 12,000 ms for the original. The example assumes no writes or egress charges.

Expect `recommend · narrow`. The proposed keys are `teamId ASC` then `elapsed ASC`. [The program](../programs/plan.mjs) runs one decision window per scenario. The generation stays at zero. Use **Read shape** to inspect the inputs and **Decision or observation · JSON** to see the selected output.

```js
const planner = new Optimizer({ scope, catalog, policy, mode: 'dry-run' })
const trace = await planner.step(scope, 1, window, lab)
const suggestion = planner.proposal()
```

The `lab` function uses separate records with `teamId` values 8–15 and fixed costs for two candidate plans. The PostgreSQL query in [QuickStart 2](02-observe.md) observes IDs 0–7. To evaluate a real index, use authorized isolated copies and time both implementations independently with matching inputs.

<a id="3-break-the-apparent-winner"></a>

## 3. Reject incorrect ordering and excessive latency

```sh
npm run plan -- wrong
npm run plan -- slow
```

- **Wrong order** returns the rows for `teamId = 10` as 380 seconds then 340 seconds. The original returns 340 then 380. Expect `abort · parity`. Reordering a page changes the answer.
- **Slow tail** inserts a single 41 ms sample for each candidate. Both plans still reduce mean latency. The sample p99 exceeds the 25 ms limit, so both trials show `regression` and the planner abstains.

`npm run plan` runs all five scenarios from fresh state. This sample estimates p99 from only eight pairs. Use representative measurements, including writes and maintenance costs, before making an operational decision.

[← Observe a read](02-observe.md) · [Read an archive and roll back →](04-archive.md)
