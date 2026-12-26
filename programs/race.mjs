// Five finishers per team. The fifth is below the 300-second eligibility
// threshold. A missing filter must change both order and total. Elapsed
// times are unique and deliberately ordered differently from insertion IDs.
export const race = Array.from({ length: 80 }, (_, id) => ({
  id,
  teamId: id % 16,
  elapsed: [410, 370, 330, 450, 260][Math.floor(id / 16)] + (id % 16),
  label: 'private-finisher-' + String(id).padStart(2, '0'),
}));
export function expectedPage(team) {
  return race
    .filter((row) => row.teamId === team && row.elapsed >= 300)
    .sort((a, b) => a.elapsed - b.elapsed)
    .slice(0, 2)
    .map(({ id, elapsed }) => ({ id, elapsed }));
}
