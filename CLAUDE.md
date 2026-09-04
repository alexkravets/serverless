# CLAUDE.md

See [README.md](README.md) for what the package does: CLI commands,
configuration options, the deploy pipeline, the generated CloudFormation
stack, and the least-privilege IAM deployer setup.

## Documentation

- Language: American English.
- `README.md` is consumer-facing: what the package is, install, configuration, and usage.
- `CLAUDE.md` is contributor-facing: constraints, stable contracts, and rules that are not derivable from the code.
- Keep each fact in exactly one place — `CLAUDE.md` references `README.md` instead of restating it.
- A commit that changes CLI behavior, configuration options, or emitted resources updates `README.md` in the same commit.

## Bun tooling

Default to Bun instead of Node.js:

- Use `bun <file>`, `bun install`, `bun run <script>`, and `bunx <package>`.
- Tests import from `bun:test`; `bun run test` is the full gate (typecheck + lint + build + tests with coverage).
- The package is still published to npm and consumed with any package manager.

## Stable contracts

- Lambda function and stack are named `{service}-{env}` — no `-api` suffix.
- Deployment bucket is `{stackName}-{region}-deployments` (region falls back to `us-east-1`); the region in the name keeps buckets distinct across regions and avoids S3's global-namespace release lag when the same stack is redeployed to a different region.
- The IAM policy in README's AWS Deployment Profile section scopes by the emitted names (`*-lambdaRole`, `*-deployments`, `/aws/lambda/*`) — keep it in sync when changing naming or adding resource types.
- `bin/sls.js` must set `NODE_ENV=serverless` and `NODE_APP_INSTANCE={env}` before requiring any module, or the `config` package resolves the wrong file.
- `dist/` is not tracked in git; `prepublishOnly` builds it for npm.

## Changelog

`CHANGELOG.md` follows the [Keep a Changelog](https://keepachangelog.com) format:

- Newest release first; one `## [x.y.z] - YYYY-MM-DD` section per version.
- Group entries under `### Added`, `### Changed`, `### Deprecated`, `### Removed`, `### Fixed`, `### Security`; include only non-empty groups.
- Collect entries for unreleased work under `## [Unreleased]` at the top; rename it to a version section when the version is bumped.
- Write entries for package consumers — public API and behavior changes, not internal refactors.
- Every commit that changes the public API or shipped behavior must update the changelog in the same commit.

## Commit messages

- Subject line in the imperative mood ("Add X", not "Added X"), capitalized, no trailing period, at most 50 characters.
- For a change with more than one notable point, add a body after a blank line: a `- ` bullet list of the notable changes, wrapped at 72 characters.
- Explain what changed and why, not how; skip types, scopes, and emoji prefixes.

## Code style

- ESLint (dos-composer's shared ruleset) enforces semicolons and single quotes; `bun run lint` auto-fixes.
- TypeScript strict mode is enabled.
