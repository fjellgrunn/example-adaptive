export function seasonArchive(data, { escape, select, timeline, turn, number }) {
  const steps = [
    'SQL start',
    'Read roster',
    'Read again',
    'Full record',
    'Evict view',
    'Outage',
    'Roll back',
  ];
  const titles = [
    'Before the move',
    'Read a slice',
    'Reuse the view',
    'Open all fields',
    'Fetch a fresh slice',
    'Fall back to SQL',
    'Restore SQL routing',
  ];
  const source = {
    sql: 'SQL',
    hit: 'Warm SQL view',
    range: 'Object range',
    fallback: 'SQL fallback',
  };
  const explanations = [
    'The original registration lives in PostgreSQL. SQL stays in charge of writes for the whole exercise.',
    'After two verification reads, routing switches to the object. Fetch only the roster view and warm a copy in SQL.',
    'An identical request hits the warm roster view. No object bytes cross the network for this read.',
    'The roster leaves out training notes. The full registration needs a separate range, even with a warm roster.',
    'Evict the cached view, then request the same roster. It comes back from object storage at the original revision.',
    'Evict again and simulate an unavailable bucket. The retained SQL copy can still answer this exact revision.',
    'Restore SQL routing while the bucket is offline. Retrying the old rollback ticket fails because the generation changed.',
  ];
  return {
    initial: { step: 1, player: 0 },
    render({ step, player }) {
      const current = data.players[player];
      const { fields, key, steps: reads } = current;
      const { kind, bytes } = reads[step];
      const heading = titles[step];
      const mode = step === 3 ? 'Full registration' : 'Roster view';
      const jersey = `<svg viewBox="0 0 150 144" width="124" height="120" aria-hidden="true">
   <path fill="${player ? '#f2bb5b' : '#126057'}" stroke="#103f37" stroke-width="2" d="M52 9 Q75 25 98 9 L133 26 L147 59 L119 74 L112 59 L112 132 Q75 138 38 132 L38 59 L31 74 L3 59 L17 26Z"/>
   <path fill="none" stroke="#fff4da" stroke-width="6" d="M52 12Q75 45 98 12M5 53L33 68M145 53L117 68M39 122H111"/>
   <path fill="none" stroke="#103f37" stroke-opacity=".4" stroke-width="2" d="M42 24L38 59M108 24L112 59"/>
   <text font-family="DM Sans,sans-serif" font-weight="700" fill="${player ? '#123f37' : '#fff4da'}" x="75" y="97" font-size="62" text-anchor="middle">${fields.shirt}</text>
  </svg>`;
      return {
        announcement: `${current.name}. ${heading}. ${number(bytes)} object bytes. ${source[kind]}. Revision ${data.revision}.`,
        details: {
          key,
          fields,
          revision: data.revision,
          read: reads[step],
          transferPhases: data.phases,
          runTotals: data.traffic,
        },
        html: `
   ${timeline(steps, step)}
   <div class="split">
    <section class="ink">
     <div class="overline">Harbor FC / Season 2026</div>
     <h2>${heading}</h2>
     <div class="metrics"><div><span>Object payload</span><b id="bytes">${number(bytes)} B</b></div><div><span>Revision</span><b>${data.revision}</b></div></div>
     <p>${explanations[step]}</p>
     ${turn(step, steps.length)}
    </section>
    <section class="paper">
     <div class="row"><h2>Registration</h2>${select(
       'player',
       'Select a player',
       data.players.map((p) => p.name.split(' ')[0]),
       player,
     )}</div>
     <div class="player">${jersey}<div>
      <div class="overline">Registration ${key.pk}</div>
      <h3>${escape(current.name)}</h3>
      <p>Shirt ${fields.shirt} · ${escape(fields.position)}</p>
     </div></div>
     <dl class="values">
      <div><dt>${mode}</dt><dd id="source">${source[kind]}</dd></div>
      <div><dt>Training notes</dt><dd>${step === 3 ? 'Fetched in full' : 'Omitted'}</dd></div>
     </dl>
     <div class="foot">The player name comes from a separate directory.</div>
    </section>
   </div>
   <p class="note">Counts show object payload bytes for one read. The move also uploaded ${number(data.traffic.upload)} B and read back ${number(data.traffic.verification)} B to verify the copy. SQL retained the original.</p>`,
      };
    },
  };
}
