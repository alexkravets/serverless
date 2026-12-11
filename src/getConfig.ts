/**
 * @file Loads environment-specific config via the `config` package.
 */

import { DEFAULT_ENV, DEFAULT_NODE_ENV } from './constants';

export interface DynamoTableConfig {
  name?: string;
  actions?: string[];
}

export interface Config {
  dynamodb?: DynamoTableConfig;
  aws?: {
    region?: string;
    profile?: string;
  };
  serverless?: {
    custom?: object;
    service?: string;
    timeout?: number;
    memorySize?: number;
    logRetentionInDays?: number;
    iamRoleStatements?: object[];
    environment?: Record<string, string>;
  };
}

export type Env = 'dev' | 'stg' | 'prd';

/**
 * Sets the env vars the `config` package resolves from, then loads it.
 */
function getConfig(env: Env = DEFAULT_ENV): Config {
  process.env.NODE_ENV = DEFAULT_NODE_ENV;
  process.env.NODE_APP_INSTANCE = env;

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const config: Config = JSON.parse(JSON.stringify(require('config')));

  return config;
}

export default getConfig;
