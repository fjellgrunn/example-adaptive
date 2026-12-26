# Acceptance checks

Run `npm test` for [command checks](../tests/examples.test.mjs) and [all UI states](../tests/render.test.mjs). A forged owner claim must fail, test ID 0 must survive, a swapped pair must abort, and an outlier must prevent a recommendation.

Run `npm run lab` with local Docker Engine 28+ to verify the saved shapes and measured ranges. Require the wrong observer scope to keep zero events and SQL to restore revision 1 without an object connection. Verify the old rollback ticket fails.

Use [the browser checks](../docs/playbooks.md#verify-the-browser-apps) to test navigation, keyboard operation, compact layouts and disconnected use. Report any skipped driver, service or browser separately.
