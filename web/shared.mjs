// Used at build time for the initial HTML and again locally for interaction.
export function controls() {
  const escape = (value) =>
    String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  const select = (
    group,
    caption,
    options,
    current,
  ) => `<div class="choice" role="group" aria-label="${escape(caption)}">
  ${options.map((option, i) => `<button type="button" id="${group}-${i}" data-key="${group}" data-value="${i}" aria-pressed="${i === current}">${escape(option)}</button>`).join('')}
 </div>`;
  const timeline = (options, step) => `<div class="timeline" role="group" aria-label="Replay steps">
   ${options
     .map(
       (
         option,
         i,
       ) => `<button type="button" id="step-${i}" data-key="step" data-value="${i}" aria-pressed="${step === i}">
    <span>0${i + 1}</span>${escape(option)}</button>`,
     )
     .join('')}
 </div>`;
  const turn = (step, total) => `<div class="turn">
  <button type="button" id="back" data-key="step" data-value="${(step + total - 1) % total}"><span aria-hidden="true">← </span>${step === 0 ? 'Last' : 'Back'}</button>
  <span class="mono">${step + 1} of ${total}</span>
  <button type="button" id="next" data-key="step" data-value="${(step + 1) % total}">${step === total - 1 ? 'Restart' : 'Next'}<span aria-hidden="true"> →</span></button>
 </div>`;
  const number = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return { escape, select, timeline, turn, number };
}

export function connect(app) {
  const stage = document.querySelector('#stage');
  const state = { ...app.initial };
  stage.addEventListener('click', (event) => {
    const target = event.target.closest('button[data-key]');
    if (!target) return;
    const {
      id,
      dataset: { key, value },
    } = target;
    if (!Object.hasOwn(state, key)) return;
    state[key] = Number(value);
    const { html, announcement, details } = app.render(state);
    // Only repository-owned data and UI templates contribute markup.
    stage.innerHTML = html;
    document.getElementById(id).focus({ preventScroll: true });
    document.querySelector('#live').textContent = announcement;
    document.querySelector('#json').textContent = JSON.stringify(details, null, 2);
  });
}
