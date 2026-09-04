'use strict';

import * as actualCloudFormation from '@aws-sdk/client-cloudformation';
import { afterEach, beforeEach, describe, expect, it, jest, mock, spyOn } from 'bun:test';
import info from './info';
import type { Config } from './getConfig';
import type { DeploymentMeta } from './getDeploymentMeta';

const cloudFormationClientMock = mock();
const getConfig = mock();
const getDeploymentMeta = mock();

mock.module('@aws-sdk/client-cloudformation', () => ({
  ...actualCloudFormation,
  CloudFormationClient: cloudFormationClientMock,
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
  delete process.env.GITHUB_ACTIONS;
  delete process.env.AWS_PROFILE;

  mockSend = mock();
  cloudFormationClientMock.mockImplementation(() => ({ send: mockSend }));

  getConfig.mockReturnValue({} as unknown as Config);

  getDeploymentMeta.mockReturnValue({
    region: 'us-east-1',
    profile: 'profile-123',
    stackName: 'my-stack',
  } as DeploymentMeta);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('info() - profile branch', () => {
  it('sets AWS_PROFILE when profile is present', async () => {
    mockSend.mockResolvedValue({
      Stacks: [{
        StackName: 'my-stack',
        StackStatus: 'CREATE_COMPLETE',
        Outputs: [],
      }],
    });

    spyOn(console, 'log').mockReturnValue(undefined);
    await info('dev');

    expect(process.env.AWS_PROFILE).toBe('profile-123');
  });

  it('does not set AWS_PROFILE when profile is undefined', async () => {
    getDeploymentMeta.mockReturnValueOnce({
      region: 'us-east-1',
      profile: undefined,
      stackName: 'my-stack',
    } as DeploymentMeta);

    mockSend.mockResolvedValue({
      Stacks: [{
        StackName: 'my-stack',
        StackStatus: 'CREATE_COMPLETE',
        Outputs: [],
      }],
    });

    spyOn(console, 'log').mockReturnValue(undefined);
    await info('dev');

    expect(process.env.AWS_PROFILE).toBeUndefined();
  });
});
