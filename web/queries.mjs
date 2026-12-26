export function queryBench(data, { escape, select, timeline, turn, number }) {
  const steps = ['One read', 'Short horizon', 'Repeat reads', 'Wrong order', 'Slow tail'];
  const headlines = [
    'Too little evidence',
    'Too few future reads',
    'Try the narrow index',
    'Answers disagree',
    'Tail latency too high',
  ];
  const explanations = [
    'One read is below the minimum of four. The planner stops before comparing any indexes.',
    'Four future reads cost 48 ms at the baseline rate. Even the 60 ms narrow index build would cost more.',
    'Eight matching pairs and a longer forecast favor a narrow index on teamId and elapsed. This is advice. The database stays unchanged.',
    'A candidate returns the same two finishers in reverse order. The comparison stops before any cost ranking.',
    'A single 41 ms read breaks the 25 ms tail limit for both candidates, even though each mean is below 12 ms.',
  ];
  const names = { recommend: 'Recommend', abstain: 'Abstain', abort: 'Abort' };
  return {
    initial: { step: 2, view: 0 },
    render({ step, view }) {
      const trace = data.plans[step];
      const { reads, action, generation, horizon, trials } = trace;
      const shape = data.observation.shape;
      const decision = names[action];
      const successful = trials.filter((t) => t.pairs > 0);
      const bars = [
        { name: 'Baseline', mean: 12, tail: 12, build: 0 },
        ...successful.map((t) => ({
          name: t.kind === 'narrow' ? 'Narrow' : 'Covering',
          mean: t.candidate,
          tail: t.tail,
          build: t.build,
        })),
      ]
        .map(
          ({ name, mean, tail, build }) => `
   <div class="compare"><div class="row"><strong>${name}</strong><b>${mean} ms</b></div>
    <div class="track" aria-hidden="true"><span style="width:${((100 * mean) / 12).toFixed(3)}%"></span></div>
    <span class="small">p99 ${tail} ms · build ${build} ms</span>
   </div>`,
        )
        .join('');
      const chart = successful.length
        ? `<div class="chart">${bars}</div><p class="small">Mean per read · 8 held-out pairs per candidate</p>`
        : step === 0
          ? `<div class="empty"><span class="mono">Observed requests</span><h3>1 of 4</h3><div class="steps" aria-hidden="true"><b></b><b></b><b></b><b></b></div><p>Collect more independent requests before testing a plan.</p></div>`
          : `<div class="empty"><span class="mono">Team 10 · elapsed seconds</span><div class="order"><span>Original</span><b>340 → 380</b></div><div class="order rejected"><span>Candidate</span><b>380 → 340</b></div><p>A page includes its order. Reject this candidate.</p></div>`;
      const capture = `<dl class="values">
   <div><dt>Operation</dt><dd>${escape(shape.model)}.${escape(shape.operation)}</dd></div>
   <div><dt>Predicates</dt><dd>${shape.predicates.map((p) => escape(p.field) + ' ' + escape(p.operator)).join(' · ')}</dd></div>
   <div><dt>Sort</dt><dd>${escape(shape.order[0].field)} ${escape(shape.order[0].direction)}</dd></div>
   <div><dt>Page</dt><dd>${shape.cardinality} of ${shape.total} finishes</dd></div>
   <div><dt>Payload estimate</dt><dd>${shape.bytes} B</dd></div>
   </dl><p class="small">The observer keeps field names and operators. It omits finishers’ names and filter values.</p>`;
      return {
        announcement: `${steps[step]}. ${decision}. ${explanations[step]} Showing ${view ? 'read shape' : 'trials'}.`,
        details: view ? data.observation : trace,
        html: `
  ${timeline(steps, step)}
  <div class="split">
   <section class="ink">
    <div class="overline">Dry run / <strong id="decision">${decision}</strong></div>
    <h2>${headlines[step]}</h2>
    <div class="metrics"><div><span>Reads seen</span><b>${reads}</b></div><div><span>Future reads</span><b>${number(horizon)}</b></div></div>
    <p>${explanations[step]}</p>
    ${turn(step, steps.length)}
   </section>
   <section class="paper">
    <div class="row"><h2>${view ? 'Observation' : 'Trial data'}</h2>${select('view', 'Inspect the query', ['Timings', 'Read shape'], view)}</div>
    <div id="trial">${view ? capture : chart}</div>
    <p class="foot">${view ? 'Recorded from PostgreSQL · opt-in' : 'Simulated timings'} · generation ${generation}</p>
   </section>
  </div>
  <p class="note">Four of five times qualify on each team. The query returns the fastest two at or above 300 seconds. The observer supplies a real query shape. All comparison times are teaching data. No index is applied.</p>`,
      };
    },
  };
}
