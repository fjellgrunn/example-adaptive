# Work on the adaptive examples

Use [the README](README.md) to choose a question and [the workflow](agent/SKILL.md) to test it. The machine-readable companion is [FJELL_AGENT.json](FJELL_AGENT.json).

- [How the examples fit together](agent/use.md)
- [Commands and paths](agent/api.md)
- [Checks and counterexamples](agent/verify.md)
- [Environment, reset and fixture updates](docs/playbooks.md)

Keep examples synthetic. Treat fixture channels as trusted test inputs and scope symbols as observation boundaries. Real host grants come from the application. Never use customer databases, cloud credentials or a remote Docker context. The examples grant no publication or deployment permission.

Preserve pinned release sources, typed numeric zero, owner-specific revisions, result order, SQL write authority and rollback checks. Only record captures deliberately after reviewing the differences. Edit the generator and sources, then rebuild. Keep all browser assets local and retain the font licenses.
