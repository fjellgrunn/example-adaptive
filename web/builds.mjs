export function buildBoard(data, { escape, select, timeline, turn }) {
  const steps = [
    'Late reports',
    'Count arrives',
    'IDs arrive',
    'New revision',
    'Correction',
    'Old request',
    'Conflict',
  ];
  const names = ['Linux', 'macOS', 'Windows'];
  const explanations = [
    'Two reports are old. Windows has yet to report. The three failures seen so far cannot settle the count.',
    'Every owner has reported the requested revision. macOS confirms one failure, but has supplied no test number yet.',
    'Linux test 1 and macOS test 2 account for both failures. Windows explicitly reports an empty list.',
    'Linux moved to revision 3. Its count is unchanged. Remove the old test number until fresh detail arrives.',
    'Linux now names test 0. Older Linux and macOS reports arrive again and cannot overwrite the correction.',
    'This request needs Linux revision 2. The provider only retains its latest evidence, so revision 3 cannot answer.',
    'Two different failure lists claim Linux revision 3. Its report is disputed. The macOS result still stands.',
  ];
  const gaps = {
    missing: 'Missing',
    outdated: 'Outdated',
    'unavailable-history': 'No history',
    'insufficient-detail': 'IDs pending',
    disputed: 'Disputed',
  };
  return {
    initial: { step: 0, detail: 0, memo: 0 },
    render({ step, detail, memo }) {
      const row = data[detail][step];
      const a = row.answer;
      const confirmed =
        a.confirmedCount === null ? 'Pending' : a.confirmedCount + ' of ' + a.confirmedTotal;
      const summary = detail
        ? [
            'Two reports are old. Windows is missing. This total is still unconfirmed.',
            'All three counts are ready. A count request can finish before all test numbers are available.',
            'The count stays fixed as more detail arrives. Count mode omits the list.',
            'Linux has a new revision. Its count stays the same.',
            'Older messages arrive. The latest evidence still supports two failures.',
            'The provider cannot answer the old revision from newer evidence.',
            'Inconsistent reports make this count unconfirmed.',
          ][step]
        : explanations[step];
      const title = escape(steps[step]);
      const announcement = `${step + 1}. ${title}. Observed ${a.observedCount}. Confirmed failures: ${confirmed}. ${detail ? 'Count only.' : a.ids.map(([owner, id]) => owner + ' test ' + id).join(', ') || 'No IDs.'} ${memo ? 'Memo on.' : 'Memo off.'}`;
      const owners = ['linux', 'mac', 'win']
        .map((owner, index) => {
          const gap = a.gaps.find(([who]) => who === owner)?.[1];
          const failures = a.ids?.filter(([who]) => who === owner).map(([, id]) => id) ?? [];
          const supported = detail === 0 && !gap;
          const tiles = [0, 1, 2]
            .map((id) => {
              const fail = failures.includes(id);
              const label = !supported ? 'unknown' : fail ? 'failed' : 'passed';
              return `<span class="test ${label}"><span class="sr">${escape(names[index])} test </span>${id}<span class="sr"> ${label}</span><b aria-hidden="true">${!supported ? '?' : fail ? '×' : '✓'}</b></span>`;
            })
            .join('');
          return `<div class="owner">
     <div><strong>${names[index]}</strong><span class="small">Have ${row.latest[owner] ? 'r' + row.latest[owner] : '—'} · need r${row.required[owner]}</span></div>
     <div class="tiles">${tiles}</div>
     <div class="result ${gap ? 'flag' : ''}">${gap ? gaps[gap] : detail ? 'Count ready' : failures.length ? 'Failed #' + failures.join(', #') : 'All passed'}</div>
    </div>`;
        })
        .join('');
      return {
        announcement,
        details: { ...row, detail: detail ? 'count' : 'ids', memo: !!memo },
        html: `
  ${timeline(steps, step)}
  <div class="split">
   <section class="ink"><div class="overline">Step 0${step + 1} / 07</div>
    <h2>${title}</h2>
    <div class="metrics"><div><span>Observed</span><b>${a.observedCount}</b></div><div><span>Confirmed failures</span><b id="confirmed">${confirmed}</b></div></div>
    <p>${summary}</p>
    ${turn(step, steps.length)}
   </section>
   <section class="paper">
    <div class="row"><h2>Test grid</h2>${select('detail', 'Answer detail', ['Test IDs', 'Count only'], detail)}</div>
    <div id="grid">${owners}</div>
    <div class="row foot">${select('memo', 'Memoization', ['Memo off', 'Memo on'], memo)}
      <span>${memo ? 'Same answer on repeat. Revoked grants are denied.' : 'Every read checks the current grant.'}</span></div>
   </section>
  </div>
  <p class="note">${detail ? 'Count only omits the ID list. A question mark means the answer identifies no individual test.' : 'Each owner runs tests 0, 1 and 2. A question mark means this answer cannot identify the test outcome.'} Revisions apply separately to each owner.</p>`,
      };
    },
  };
}
