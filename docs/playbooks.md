# Run, verify and reset

Start at the [four QuickStarts](../README.md). These are synthetic Node.js applications. The signed-in user of a production service, its authorized owners and its database connections are outside this example.

## Verify a checkout

From the project root with Node.js 22.14+ or 24 and npm 10 or 11, run the following. The final command also needs Bash, curl, and local Docker Engine 28+.

```sh
npm ci --ignore-scripts
npm run lint
npm audit --audit-level=high
npm test
npm run lab
```

Use the npm 10 or 11 CLI for this lockfile. npm 12 can reject direct GitHub archive dependencies under its default install policy. On a supported Node.js version you can run `npx --yes npm@11.21.3 ci --ignore-scripts` for this project. No global configuration change is needed.

`npm test` checks the CLI results and all 52 combinations of browser settings. It regenerates the pages in memory and compares them with the checked files. `npm run lab` checks the live observation and placement outputs against the stored examples. A new failure should be investigated before updating any capture.

| Failure | What to check |
| --- | --- |
| Missing packages | Use the committed lockfile, a supported Node version, and network access to npm and codeload.github.com. |
| Local HTML blocked | Run `npm start` in the source checkout. Open `http://127.0.0.1:4173/` and use Ctrl+C to stop. The server only serves the three HTML apps. |
| Docker engine unavailable | Start Docker Engine 28+ for loopback isolation, confirm `docker info` works and check that the active context uses a local socket. The app refuses remote endpoints. |
| Image pull fails | Verify access to Docker Hub and support for the two digests in [lab.sh](../scripts/lab.sh). The tested platform is Linux amd64. The browser replay needs no images. |
| Services time out | Confirm loopback port publishing works. Each run allocates random ports and fresh containers. Allow the object server time to stop. |
| Observation differs | Compare order, pagination, parent and projection against [the capture](../fixtures/observation.json). Use a distinct elapsed value for every finisher on a team. |
| Archive differs | Check the object service supports bucket versioning and range reads. Verify keys, revisions, the two warm-view fields and the complete registration before comparing bytes. |

## Verify the browser apps

Use Python 3 with Playwright 1.62.0 and its browsers. The system packages required by the engines depend on the host.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install playwright==1.62.0
python -m playwright install chromium firefox webkit
python tests/browser.py
```

For a managed browser that restricts local files, start `npm start` in another terminal and run `python tests/browser.py --base http://127.0.0.1:4173/`. Add `--axe /path/to/axe.min.js` for local WCAG checks. The suite also checks keyboard controls, narrow layouts, script-free results and requests for unexpected dependencies.

## Refresh deliberately

Edit source under `programs/` or `web/`. Use `npm run build` to regenerate the three self-contained HTML pages. A deliberate change to the database fixtures can be recorded with `npm run lab -- --record` after checking the new results independently. Inspect the fixture diff for accidental identifiers and values, rebuild and rerun all checks. Never record customer data.

## Reset

Close the HTML page or stop the local server. No state is saved in the browser. A new Node process starts fresh. The database script requests container removal on exit and stops only containers it started. An uncatchable process termination can leave a disposable container behind. Check the IDs against the specific lab run before stopping a leftover. Keep older images and other workloads intact. To undo an unpublished change, restore the corresponding recorded fixture and generated pages together from a known-good checkout.
