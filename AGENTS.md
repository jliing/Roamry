# Repository instructions

- Do feature work from `develop` and use pull requests. Treat `main` as the release line.
- Keep existing trip data, authentication, sharing, native identifiers, and provider configurations compatible with persisted installations. Follow local instructions when working in a more specific directory.
- Build on the existing npm workspaces and TypeScript contracts. Validate with the commands in [CONTRIBUTING.md](CONTRIBUTING.md) and run the affected tests before committing.
- Keep source and data attribution, `LICENSE`, `NOTICE.md`, and upstream copyright intact. Make the corresponding source available with network deployments under AGPL-3.0. Keep credentials out of code, fixtures, screenshots and Git history.
- Validate provider responses. Show unknown opening hours, unavailable weather, unavailable live transport, and unroutable legs directly. Label route times as engine estimates and dwell times as suggestions. Test fixtures belong in tests.
- Keep anonymous controllers separate from private data and credentials. Request GPS only in response to a user action. Review cache keys, rate limits and data disclosure before exposing a provider.
- Report major architecture changes, paid services, license conflicts, security risks and irreversible operations before proceeding.
- Update the roadmap and changelog when a change affects the product or a release gate.
