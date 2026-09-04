'use strict';

import * as actualCloudFormation from '@aws-sdk/client-cloudformation';
import { afterEach, beforeEach, describe, expect, it, jest, mock, spyOn } from 'bun:test';

import info from './info';

const cloudFormationClientMock = mock();

mock.module('@aws-sdk/client-cloudformation', () => ({
  ...actualCloudFormation,
  CloudFormationClient: cloudFormationClientMock,
}));

let mockSend: ReturnType<typeof mock>;

beforeEach(() => {
  delete process.env.GITHUB_ACTIONS;
  delete process.env.AWS_PROFILE;

  mockSend = mock();
  cloudFormationClientMock.mockImplementation(() => ({ send: mockSend }));
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('info()', () => {
  it('prints stack name, status, and outputs', async () => {
    mockSend.mockResolvedValue({
      Stacks: [{
        StackName:   'my-svc-v1-test',
        StackStatus: 'UPDATE_COMPLETE',
        Outputs: [
          {
            OutputKey: 'ApiEndpoint',
            OutputValue: 'https://abc.execute-api.us-east-1.amazonaws.com/test/',
          },
        ],
      }],
    });

    const consoleSpy = spyOn(console, 'log').mockReturnValue(undefined);
    await info('dev');

    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('my-svc-v1-test'));
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('UPDATE_COMPLETE'));
    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('ApiEndpoint'));

    consoleSpy.mockRestore();
  });

  it('prints stack info without outputs section when none exist', async () => {
    mockSend.mockResolvedValue({
      Stacks: [{
        Outputs:     [],
        StackName:   'my-svc-v1-test',
        StackStatus: 'CREATE_COMPLETE',
      }],
    });

    const consoleSpy = spyOn(console, 'log').mockReturnValue(undefined);
    await info('dev');

    const calls = consoleSpy.mock.calls.flat();
    expect(calls.some(c => String(c).includes('Outputs:'))).toBe(false);

    consoleSpy.mockRestore();
  });

  it('prints not-found message when stack does not exist', async () => {
    mockSend.mockResolvedValue({ Stacks: [] });

    const consoleSpy = spyOn(console, 'log').mockReturnValue(undefined);
    await info('dev');

    expect(consoleSpy).toHaveBeenCalledWith(expect.stringContaining('not found'));
    consoleSpy.mockRestore();
  });

  it('sets AWS_PROFILE from config', async () => {
    mockSend.mockResolvedValue({
      Stacks: [{
        Outputs: [],
        StackName: 'x',
        StackStatus: 'CREATE_COMPLETE',
      }],
    });
    spyOn(console, 'log').mockReturnValue(undefined);

    /* Simulate getDeploymentMeta returning a profile by patching env */
    /* (profile is only set when aws.profile is in config — this verifies the */
    /* env var is applied; AWS_PROFILE is already unset by beforeEach) */
    await info('dev');

    expect(process.env.AWS_PROFILE).toBe('default');

    jest.restoreAllMocks();
  });
});
