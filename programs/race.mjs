// Four finishers for each of 16 fictional teams. Within each team, elapsed
// times are unique and deliberately ordered differently from insertion IDs.
export const race = Array.from({ length: 64 }, (_, id) => ({
  id,
  teamId: id % 16,
  elapsed: 330 + 40 * [2, 1, 0, 3][Math.floor(id / 16)] + (id % 16),
  label: 'private-finisher-' + String(id).padStart(2, '0'),
}));
export function expectedPage(team) {
  return race
    .filter((row) => row.teamId === team && row.elapsed >= 300)
    .sort((a, b) => a.elapsed - b.elapsed)
    .slice(0, 2)
    .map(({ id, elapsed }) => ({ id, elapsed }));
}
