# Fjell query and storage examples

These four QuickStarts show how to check a cached result against a revision, observe PostgreSQL reads, evaluate an index and read an archived record. The three browser applications replay synthetic results locally. Run the Node.js programs to reproduce them.

| Operation | Browser application | Guide | Local command |
| --- | --- | --- | --- |
| Check exact revisions | [Build 84](https://getfjell.com/adaptive/builds/index.html) | [1 · Read across three owners](docs/01-build-board.md) | `npm run builds` |
| Observe a query | [Query bench](https://getfjell.com/adaptive/queries/index.html), then **Read shape** | [2 · Observe PostgreSQL](docs/02-observe.md) | `npm run observe` |
| Compare query plans | [Query bench](https://getfjell.com/adaptive/queries/index.html) | [3 · Compare plans](docs/03-plan.md) | `npm run plan` |
| Read a verified range | [Season archive](https://getfjell.com/adaptive/archive/index.html) | [4 · Read an archive and roll back](docs/04-archive.md) | `npm run archive` |

[All four QuickStarts](https://getfjell.com/example-adaptive.html) · [Original 0.1.0 files](https://github.com/fjellgrunn/example-adaptive/releases/tag/v0.1.0)

**Use a browser.** [Download the offline apps](https://github.com/fjellgrunn/example-adaptive/releases/download/docs-2026-12-27/fjell-adaptive-apps-docs-2026-12-27.zip), extract the whole folder and open `QuickStarts.html`. You can also launch `apps/builds/index.html` directly. Buttons replay checked results. The browser makes no calls to a data service. Each page includes the evidence and the commands that generated it.

## Run the programs

Use Git, Node.js 22.14+ or 24 and npm 10 or 11. Check with `npm --version`. npm 12 can reject the pinned GitHub archive dependencies. [See installation notes](docs/playbooks.md#verify-a-checkout) if you have npm 12. A first install needs access to npm and GitHub. If you already extracted the [source ZIP](https://github.com/fjellgrunn/example-adaptive/releases/download/docs-2026-12-27/fjell-example-adaptive-docs-2026-12-27.zip), start at `npm ci` from its root.

```sh
git clone --branch docs-2026-12-27 --depth 1 https://github.com/fjellgrunn/example-adaptive.git
cd example-adaptive
npm ci --ignore-scripts
npm run builds
npm run plan
npm test
```

To serve the browser examples locally, run `npm start` and open [the loopback server](http://127.0.0.1:4173/). Stop it with Ctrl+C. This also works if your browser blocks local HTML files.

## Add the two database exercises

Use Bash, curl and local Docker Engine 28+. The tested setup uses Linux amd64. The scripts start disposable PostgreSQL 16 and, for the archive only, a versioned SeaweedFS S3 endpoint. They choose random loopback ports, use synthetic data, mount no host data and stop their own containers on exit. No cloud account or database URL is needed.

```sh
npm run observe
npm run archive
```

The observer checks that the same ordered page comes back with collection on and off. The query planner uses simulated times in dry-run mode. The placement exercise keeps SQL authority and a retained SQL copy. It measures bytes fetched per read separately from the cost of the move. These are specific fixture results, with no production performance guarantee.

## What the lockfile installs

| Dependency | Distribution | Role |
| --- | --- | --- |
| [`@fjell/lib-sequelize` 5.3.0](https://www.npmjs.com/package/@fjell/lib-sequelize/v/5.3.0) | npm | Opt-in PostgreSQL query observation |
| [`@fjell/read-provider` 0.1.0](https://github.com/fjellgrunn/read-provider/tree/555472e3fe95b4f71dab02a5a5dfe075641da317) | Pinned GitHub source | Evidence and revision checks |
| [`@fjell/optimizer` 0.1.0](https://github.com/fjellgrunn/optimizer/tree/8f287002794b4972cb4db136315d9a2488ffebbd) | Pinned GitHub source | Dry-run comparison |
| [`@fjell/placement` 0.1.0](https://github.com/fjellgrunn/placement/tree/b46f31f3f8f1b339994b78342e67d82c2fd1424f) | Pinned GitHub source | Range reads, caching and rollback |

This repository is an example distribution. It uses JavaScript on Node.js. The portable [read agreement](https://github.com/fjellgrunn/specification/tree/54b7d95e7f690dc199d80f56cc292973ca752c70) and [shared fixtures](https://github.com/fjellgrunn/conformance/tree/4c39454df2bee8ccae6b147ee0244843fc0e7e90/fixtures/fjell-adaptive-v1/read-1) also support independent conformance tests. These exercises make no claim of driver parity across languages. The lockfile pins the Sequelize dependency on `uuid` to 11.1.1 for the tested installation.

See [verification, troubleshooting and reset](docs/playbooks.md), the [agent entry point](AGENTS.md), [license](LICENSE) and [credits](NOTICE).
