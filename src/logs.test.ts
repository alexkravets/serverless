'use strict';

import * as actualCloudWatchLogs from '@aws-sdk/client-cloudwatch-logs';
import { afterEach, beforeEach, describe, expect, it, jest, mock, spyOn } from 'bun:test';

import logs from './logs';
import type { Config } from './getConfig';
import type { DeploymentMeta } from './getDeploymentMeta';

const cloudWatchLogsClientMock = mock();
const getConfig = mock();
const getDeploymentMeta = mock();

mock.module('@aws-sdk/client-cloudwatch-logs', () => ({
  ...actualCloudWatchLogs,
  CloudWatchLogsClient: cloudWatchLogsClientMock,
}));

mock.module('./getConfig', () => ({
  __esModule: true,
  default: getConfig,
}));

mock.module('./getDeploymentMeta', () => ({
  __esModule: true,
  default: getDeploymentMeta,
}));

let mockSend: ReturnType<typeof mock>;

beforeEach(() => {
  delete process.env.AWS_PROFILE;

  mockSend = mock();
  cloudWatchLogsClientMock.mockImplementation(() => ({ send: mockSend }));

  getConfig.mockReturnValue({} as unknown as Config);

  getDeploymentMeta.mockReturnValue({
    profile: undefined,
    region: 'us-east-1',
    stackName: 'my-stack',
  } as DeploymentMeta);
});

afterEach(() => {
  jest.restoreAllMocks();
});

/* NOTE: tests use nextToken on resolved calls to keep the loop polling */
/* without hitting the setTimeout delay, allowing tests to run synchronously. */

describe('logs()', () => {
  it('tails and prints log events with ISO timestamps', async () => {
    const ts = new Date('2024-01-01T00:00:00Z').getTime();
    mockSend
      .mockResolvedValueOnce({
        nextToken: 'tok',
        events: [{
          timestamp: ts,
          message: 'lambda started\n',
        }],
      })
      .mockRejectedValueOnce(new Error('stop'));

    const consoleSpy = spyOn(console, 'log').mockReturnValue(undefined);

    await expect(logs('dev')).rejects.toThrow('stop');

    const output = consoleSpy.mock.calls.flat().join('\n');
    expect(output).toContain('2024-01-01T00:00:00.000Z');
    expect(output).toContain('lambda started');

    consoleSpy.mockRestore();
  });

  it('continues polling while nextToken is returned', async () => {
    mockSend
      .mockResolvedValueOnce({
        nextToken: 'tok-1',
        events: [{
          timestamp: 1000,
          message: 'first',
        }],
      })
      .mockResolvedValueOnce({
        nextToken: 'tok-2',
        events: [{
          timestamp: 2000,
          message: 'second',
        }],
      })
      .mockRejectedValueOnce(new Error('stop'));

    const consoleSpy = spyOn(console, 'log').mockReturnValue(undefined);

    await expect(logs('dev')).rejects.toThrow('stop');

    const output = consoleSpy.mock.calls.flat().join('\n');
    expect(output).toContain('first');
    expect(output).toContain('second');
    expect(mockSend).toHaveBeenCalledTimes(3);

    consoleSpy.mockRestore();
  });

  it('exits with code 1 on ResourceNotFoundException', async () => {
    mockSend.mockRejectedValueOnce(new Error('ResourceNotFoundException: log group not found'));

    const exitSpy  = spyOn(process, 'exit').mockImplementation(() => { throw new Error('process.exit(1)'); });
    const errorSpy = spyOn(console, 'error').mockReturnValue(undefined);
    spyOn(console, 'log').mockReturnValue(undefined);

    await expect(logs('dev')).rejects.toThrow('process.exit(1)');

    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('not found'));

    jest.restoreAllMocks();
  });

  it('re-throws unexpected errors', async () => {
    mockSend.mockRejectedValueOnce(new Error('network error'));

    spyOn(console, 'log').mockReturnValue(undefined);

    await expect(logs('dev')).rejects.toThrow('network error');

    jest.restoreAllMocks();
  });

  it('sleeps and advances startTime by lastEventTime when events were received', async () => {
    /* Instead of fake timers (which can be sensitive to scheduling order), */
    /* make setTimeout resolve immediately so the polling loop continues. */
    const setTimeoutSpy = spyOn(globalThis, 'setTimeout').mockImplementation(((cb: () => void) => {
      cb();

      return 0 as unknown as ReturnType<typeof setTimeout>;
    }) as unknown as typeof setTimeout);

    try {
      mockSend
        .mockResolvedValueOnce({
          events: [{
            timestamp: 1000,
            message: 'no token\n',
          }],
        })
        .mockRejectedValueOnce(new Error('stop'));

      const consoleSpy = spyOn(console, 'log').mockReturnValue(undefined);

      const promise = logs('dev');
      await expect(promise).rejects.toThrow('stop');

      const output = consoleSpy.mock.calls.flat().join('\n');
      expect(output).toContain('no token');
      consoleSpy.mockRestore();
    } finally {
      setTimeoutSpy.mockRestore();
    }
  });

  it('sleeps and falls back to Date.now() - 1s when no events have been received', async () => {
    const setTimeoutSpy = spyOn(globalThis, 'setTimeout').mockImplementation(((cb: () => void) => {
      cb();

      return 0 as unknown as ReturnType<typeof setTimeout>;
    }) as unknown as typeof setTimeout);

    try {
      mockSend
        .mockResolvedValueOnce({ events: [] })
        .mockRejectedValueOnce(new Error('stop'));

      spyOn(console, 'log').mockReturnValue(undefined);

      await expect(logs('dev')).rejects.toThrow('stop');

      expect(mockSend).toHaveBeenCalledTimes(2);
    } finally {
      setTimeoutSpy.mockRestore();
    }
  });

  it('re-throws non-Error values', async () => {
    mockSend.mockRejectedValueOnce('stop');

    spyOn(console, 'log').mockReturnValue(undefined);

    await expect(logs('dev')).rejects.toBe('stop');

    jest.restoreAllMocks();
  });

  it('handles empty events array and missing event fields', async () => {
    mockSend
      .mockResolvedValueOnce({ nextToken: 'tok-1' })
      .mockResolvedValueOnce({
        nextToken: 'tok-2',
        events: [{
          message: undefined,
          timestamp: undefined,
        }],
      })
      .mockRejectedValueOnce(new Error('stop'));

    const consoleSpy = spyOn(console, 'log').mockReturnValue(undefined);

    await expect(logs('dev')).rejects.toThrow('stop');

    const output = consoleSpy.mock.calls.flat().join('\n');
    expect(output).toContain('1970-01-01T00:00:00.000Z');
    consoleSpy.mockRestore();
  });

  it('sets AWS_PROFILE when profile is present', async () => {
    getDeploymentMeta.mockReturnValueOnce({
      region: 'us-east-1',
      stackName: 'my-stack',
      profile: 'profile-123',
    } as DeploymentMeta);

    mockSend
      .mockResolvedValueOnce({
        events: [],
        nextToken: 'tok',
      })
      .mockRejectedValueOnce(new Error('stop'));

    spyOn(console, 'log').mockReturnValue(undefined);

    await expect(logs('dev')).rejects.toThrow('stop');

    expect(process.env.AWS_PROFILE).toBe('profile-123');
  });

  it('does not set AWS_PROFILE when profile is undefined', async () => {
    mockSend
      .mockResolvedValueOnce({
        events: [],
        nextToken: 'tok',
      })
      .mockRejectedValueOnce(new Error('stop'));

    spyOn(console, 'log').mockReturnValue(undefined);

    await expect(logs('dev')).rejects.toThrow('stop');

    expect(process.env.AWS_PROFILE).toBeUndefined();
  });
});
