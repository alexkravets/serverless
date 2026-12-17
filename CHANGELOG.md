# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [2.0.0] - 2026-12-17

First stable release of v2. This section summarizes the changes since 1.0.2; the alpha sections below have the details.

**Upgrading from 1.x:** a 1.x stack cannot be updated in place — v2 uses the same stack and IAM role names with different CloudFormation resources. Remove the 1.x stack with `npx sls remove` before upgrading, then deploy with v2. This causes downtime, deletes the function's existing logs, and changes the API endpoint URL.

### Added

- `sls build` and `sls delete` commands.
- `serverless.memorySize` and `serverless.logRetentionInDays` options.
- Bun project support in deploy packaging.
- TypeScript type declarations.

### Changed

- Deploys go directly through CloudFormation and the AWS SDK; the Serverless Framework is no longer a dependency.
- Commands moved under a single `sls` binary: `npx deploy [ENV]` is now `npx sls deploy [ENV]`, and likewise for `info` and `logs`.
- The Lambda function is named `{service}-{env}`, without the `-api` suffix.

### Removed

- The `build`, `deploy`, `info`, and `logs` binaries.
- The `tables` config section for multiple DynamoDB tables; use `dynamodb` for one table and `serverless.iamRoleStatements` for access to others.
- The `serverless.custom` option, which only configured the Serverless Framework and its plugins; a leftover value is ignored.

### Fixed

- `serverless.custom` no longer adds a `custom` section to the generated template, which is not a valid CloudFormation section.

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
