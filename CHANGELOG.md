# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0-alpha.5] - 2026-12-11

### Added

- `serverless.logRetentionInDays` sets how many days CloudWatch keeps the logs of the function; without it, the log group keeps them forever, as before.

## [2.0.0-alpha.4] - 2026-09-04

### Added

- Bun project support in deploy packaging: when `bun.lock` is present, the project is built with `bun run build` and production dependencies are installed with `bun install --production`.

### Changed

- Updated runtime dependencies `config` and `js-yaml` to v5.
- The npm package now ships only `bin/` and `dist/` (plus `README.md`, `CHANGELOG.md`, and `package.json`) — TypeScript sources and tests are no longer published.

## [2.0.0-alpha.3] - 2026-06-16

### Changed

- Deployment bucket name now includes the region — `{stackName}-{region}-deployments` — keeping names distinct across regions and avoiding S3's global-namespace release lag when the same stack is redeployed to a different region.

## [2.0.0-alpha.2] - 2026-06-16

### Fixed

- `sls delete` failed to load — the command now resolves to the compiled `deleteStack` module.

## [2.0.0-alpha.1] - 2026-04-05

### Added

- `sls delete` command — empties the deployment bucket, then deletes the CloudFormation stack.
- `.composer/` folder is included in the deployment zip.

### Fixed

- `deploy`, `info`, and `logs` commands after the v2 rewrite.

## [2.0.0-alpha.0] - 2026-04-03

### Changed

- Complete rewrite: the Serverless Framework dependency is dropped — the tool now generates a CloudFormation template from config and deploys via the AWS SDK.
