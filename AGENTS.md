# Repository instructions

- Do feature work from `develop` and use pull requests. Treat `main` as the release line.
- Keep existing trip data, authentication, sharing, native identifiers, and provider configurations compatible with persisted installations. Follow local instructions when working in a more specific directory.
- Build on the existing npm workspaces and TypeScript contracts. Validate with the commands in [CONTRIBUTING.md](CONTRIBUTING.md) and run the affected tests before committing.
- Keep source and data attribution, `LICENSE`, `NOTICE.md`, and upstream copyright intact. Make the corresponding source available with network deployments under AGPL-3.0. Keep credentials out of code, fixtures, screenshots and Git history.
- Validate provider responses. Show unknown opening hours, unavailable weather and unroutable legs directly. Show distance and travel time using the engine’s default speed model. Label route times as estimates and dwell times as suggestions. Test fixtures belong in tests.
- Keep anonymous controllers separate from private data and credentials. Request GPS only in response to a user action. Review cache keys, rate limits and data disclosure before exposing a provider.
- Report major architecture changes, paid services, license conflicts, security risks and irreversible operations before proceeding.
- Update the roadmap and changelog when a change affects the product or a release gate.

## Token-efficient development (Caveman-inspired)
- Use concise technical communication; omit routine narration and repeated summaries.
- Search before reading; inspect relevant sections and diffs, not whole repositories or generated files.
- Reuse existing code; prefer minimal patches. Bound logs and tool output; preserve actionable errors.
- Run targeted tests first and required regression/security checks at milestone gates. Never skip required checks to save tokens.
- Maintain compact roadmap/checkpoints with commit, tests, blockers and next action; resume without repeating completed analysis.
- Continue to the next authorized unfinished milestone when checks pass. Respect existing approval, privacy, licensing and cost boundaries.
