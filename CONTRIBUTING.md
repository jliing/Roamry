# Contributing to Roamry

Create focused changes from `develop` and open pull requests back to `develop`. Use a draft for work still being verified. Record the user-visible behavior, test commands and results, provider or data-license changes, and linked GitHub issue when available. Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages.

Keep existing installations and data compatible. Carry forward upstream attribution and write tests for changed behavior. See [AGENTS.md](AGENTS.md) for repository rules and [CLAUDE.md](CLAUDE.md) for the inherited code structure and test gates.

## Local development

Use a Node.js version supported by [package.json](package.json) and install from the checked-in npm lockfile.

```sh
npm ci
NODE_OPTIONS=--max-old-space-size=4096 npm run dev
```

The dev client listens on port 5173. Open the guest map at `http://localhost:5173/public/explore` or sign in to exercise the inherited trip workflows.

```sh
NODE_OPTIONS=--max-old-space-size=4096 npm run build
npm test
npm run test:ci-scripts
```

Run a focused package test with `npm run test --workspace=client -- <test-path>`. Build shared first when running client or server commands independently. The [upstream developer guide](https://github.com/liketrek/TREK/wiki/Development-environment) covers optional services and the container setup.

## Upstream contributions

Use [TREK's contributing guide](https://github.com/liketrek/TREK/blob/main/CONTRIBUTING.md) when proposing a change to TREK. Roamry's development branch and release process apply to this fork.
