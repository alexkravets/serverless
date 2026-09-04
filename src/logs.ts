/**
 * @file Polls CloudWatch Logs for a deployed function and streams to stdout.
 */

import { CloudWatchLogsClient, FilterLogEventsCommand } from '@aws-sdk/client-cloudwatch-logs';

import getConfig, { type Env } from './getConfig';
import getDeploymentMeta from './getDeploymentMeta';

const POLL_INTERVAL_MS = 2000;
const ONE_MINUTE_MS = 60_000;
const ONE_SECOND_MS = 1000;

/**
 * Sends the filter command, exiting with a message on a missing log group.
 */
async function _getLogs(logs: CloudWatchLogsClient, command: FilterLogEventsCommand, logGroupName: string) {
  let result;

  try {
    result = await logs.send(command);

  } catch (err: unknown) {
    const isError = err instanceof Error;

    const message = isError
      ? err.message
      : String(err);

    const isResourceNotFoundException = message.includes('ResourceNotFoundException');

    if (isResourceNotFoundException) {
      console.error(`Log group ${logGroupName} not found. Has the function been deployed?`);
      process.exit(1);
    }

    throw err;
  }

  return result;
}

/**
 * Polls CloudWatch Logs for a deployed function and streams events to stdout.
 */
async function logs(env?: Env): Promise<void> {
  const config = getConfig(env);

  const {
    region,
    profile,
    stackName,
  } = getDeploymentMeta(config);

  if (profile) {
    process.env.AWS_PROFILE = profile;
  }

  const logs = new CloudWatchLogsClient({ region });

  const logGroupName = `/aws/lambda/${stackName}`;
  console.log(`Tailing logs for ${logGroupName}...\n`);

  let nextToken: string | undefined;

  /* NOTE: start from last 1 minute: */
  let startTime = Date.now() - ONE_MINUTE_MS;
  let lastEventTime: number | undefined;

  while (true) {
    const command = new FilterLogEventsCommand({
      startTime,
      nextToken,
      logGroupName,
      interleaved: true,
    });

    const result = await _getLogs(logs, command, logGroupName);
    const events = result.events ?? [];

    for (const event of events) {
      const ts = new Date(event.timestamp ?? 0).toISOString();
      const msg = (event.message ?? '').trimEnd();

      console.log(`${ts}  ${msg}`);

      /* NOTE: track the latest event timestamp so startTime can advance */
      /* precisely on the next poll, preventing missed events between polls: */
      const hasTimestamp = event.timestamp && (!lastEventTime || event.timestamp > lastEventTime);

      lastEventTime = hasTimestamp
        ? event.timestamp
        : lastEventTime;
    }

    if (result.nextToken) {
      /* NOTE: keep paginating within the same time window: */
      nextToken = result.nextToken;
    } else {
      nextToken = undefined;

      /* NOTE: advance startTime to just after the last seen event; fall back */
      /* to Date.now() - 1s when no events have been received yet: */
      startTime = lastEventTime
        ? lastEventTime + 1
        : Date.now() - ONE_SECOND_MS;

      await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
    }
  }
}

export default logs;
