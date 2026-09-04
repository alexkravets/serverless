#!/usr/bin/env node

/**
 * @file CLI entry point: `sls <command> [env]`.
 */

'use strict';

const CLI_ARGS_OFFSET = 2;

const [command, env = 'dev'] = process.argv.slice(CLI_ARGS_OFFSET);

if (!command) {
  console.error('Usage: sls <command> [env]');
  console.error('Commands: build, deploy, delete, info, logs');
  process.exit(1);
}

process.env.NODE_ENV = 'serverless';
process.env.NODE_APP_INSTANCE = env;

/**
 * Logs and exits with code 1 if the given promise rejects.
 */
function run(promise) {
  promise.catch(err => {
    console.error(err.message || err);
    process.exit(1);
  });
}

switch (command) {
  case 'build': {
    const fs = require('fs');
    const config = require('config');
    const { dump } = require('js-yaml');

    const { build, getDeploymentMeta } = require('../dist');

    const input = JSON.parse(JSON.stringify(config));
    const template = build(input);
    const { region, profile, stackName } = getDeploymentMeta(input);

    fs.mkdirSync('.serverless', { recursive: true });
    fs.writeFileSync('.serverless/template.yaml', dump(template));
    fs.writeFileSync('.serverless/.deployment', [
      `STACK_NAME=${stackName}`,
      `REGION=${region || ''}`,
      `PROFILE=${profile || ''}`,
    ].join('\n') + '\n');
    break;
  }

  case 'deploy':
    run(require('../dist/deploy').default(env));
    break;

  case 'delete':
    run(require('../dist/deleteStack').default(env));
    break;

  case 'info':
    run(require('../dist/info').default(env));
    break;

  case 'logs':
    run(require('../dist/logs').default(env));
    break;

  default:
    console.error(`Unknown command: ${command}`);
    console.error('Commands: build, deploy, delete, info, logs');
    process.exit(1);
}
