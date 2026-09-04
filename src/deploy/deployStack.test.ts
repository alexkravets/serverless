'use strict';

import * as actualCloudFormation from '@aws-sdk/client-cloudformation';
import type { CloudFormationClient } from '@aws-sdk/client-cloudformation';
import { afterEach, beforeEach, describe, expect, it, jest, mock, spyOn } from 'bun:test';

import deployStack from './deployStack';

const waitUntilChangeSetCreateComplete = mock();
const waitUntilStackCreateComplete = mock();
const waitUntilStackUpdateComplete = mock();
const shouldCreateStack = mock();

mock.module('@aws-sdk/client-cloudformation', () => ({
  ...actualCloudFormation,
  waitUntilStackCreateComplete,
  waitUntilStackUpdateComplete,
  waitUntilChangeSetCreateComplete,
}));

mock.module('./shouldCreateStack', () => ({
  __esModule: true,
  default: shouldCreateStack,
}));

let mockSend: ReturnType<typeof mock>;

beforeEach(() => {
  jest.clearAllMocks();
  mockSend = mock();
  waitUntilChangeSetCreateComplete.mockResolvedValue({
    reason: '',
    state: 'SUCCESS',
  } as never);
  waitUntilStackCreateComplete.mockResolvedValue({
    reason: '',
    state: 'SUCCESS',
  } as never);
  waitUntilStackUpdateComplete.mockResolvedValue({
    reason: '',
    state: 'SUCCESS',
  } as never);
  spyOn(console, 'log').mockReturnValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('deployStack()', () => {
  it('uses CREATE change set type on first deploy', async () => {
    shouldCreateStack.mockResolvedValueOnce(true);
    mockSend
      .mockResolvedValueOnce({}) /* CreateChangeSet */
      .mockResolvedValueOnce({}) /* ExecuteChangeSet */
      .mockResolvedValueOnce({ Stacks: [{ Outputs: [] }] }); /* DescribeStacks */

    const cfn = { send: mockSend } as unknown as CloudFormationClient;
    await deployStack(cfn, 'my-stack', {});

    const [[createCommand]] = mockSend.mock.calls;
    expect(createCommand.input.ChangeSetType).toBe('CREATE');
    expect(waitUntilStackCreateComplete).toHaveBeenCalled();
    expect(waitUntilStackUpdateComplete).not.toHaveBeenCalled();
  });

  it('uses UPDATE change set type when stack already exists', async () => {
    shouldCreateStack.mockResolvedValueOnce(false);
    mockSend
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Stacks: [{ Outputs: [] }] });

    const cfn = { send: mockSend } as unknown as CloudFormationClient;
    await deployStack(cfn, 'my-stack', {});

    const [[createCommand]] = mockSend.mock.calls;
    expect(createCommand.input.ChangeSetType).toBe('UPDATE');
    expect(waitUntilStackUpdateComplete).toHaveBeenCalled();
    expect(waitUntilStackCreateComplete).not.toHaveBeenCalled();
  });

  it('prints stack outputs after successful deploy', async () => {
    shouldCreateStack.mockResolvedValueOnce(false);
    mockSend
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({
        Stacks: [{
          Outputs: [
            {
              OutputKey: 'ApiEndpoint',
              OutputValue: 'https://abc.execute-api.us-east-1.amazonaws.com/dev/',
            },
          ],
        }],
      });

    const cfn = { send: mockSend } as unknown as CloudFormationClient;
    await deployStack(cfn, 'my-stack', {});

    expect(console.log).toHaveBeenCalledWith(expect.stringContaining('ApiEndpoint'));
  });

  it('logs no-changes message and deletes change set when nothing changed', async () => {
    shouldCreateStack.mockResolvedValueOnce(false);
    waitUntilChangeSetCreateComplete.mockRejectedValueOnce(new Error('waiter failed'));

    mockSend
      .mockResolvedValueOnce({}) /* CreateChangeSet */
      .mockResolvedValueOnce({ StatusReason: 'The submitted information didn\'t contain changes.' }) /* DescribeChangeSet */
      .mockResolvedValueOnce({}) /* DeleteChangeSet */
      .mockResolvedValueOnce({}) /* ExecuteChangeSet (called after _waitForChangeSet returns) */
      .mockResolvedValueOnce({ Stacks: [{ Outputs: [] }] }); /* DescribeStacks */

    const cfn = { send: mockSend } as unknown as CloudFormationClient;
    await deployStack(cfn, 'my-stack', {});

    expect(console.log).toHaveBeenCalledWith('No changes to deploy.');
  });

  it('throws when change set fails with a real error', async () => {
    shouldCreateStack.mockResolvedValueOnce(false);
    waitUntilChangeSetCreateComplete.mockRejectedValueOnce(new Error('waiter failed'));

    mockSend
      .mockResolvedValueOnce({}) /* CreateChangeSet */
      .mockResolvedValueOnce({ StatusReason: 'Template format error: unexpected property.' }); /* DescribeChangeSet */

    const cfn = { send: mockSend } as unknown as CloudFormationClient;

    await expect(deployStack(cfn, 'my-stack', {}))
      .rejects.toThrow('Change set failed: Template format error: unexpected property.');
  });

  it('uses empty reason when DescribeChangeSet has no StatusReason', async () => {
    shouldCreateStack.mockResolvedValueOnce(false);
    waitUntilChangeSetCreateComplete.mockRejectedValueOnce(new Error('waiter failed'));

    mockSend
      .mockResolvedValueOnce({}) /* CreateChangeSet */
      .mockResolvedValueOnce({}); /* DescribeChangeSet (no StatusReason) */

    const cfn = { send: mockSend } as unknown as CloudFormationClient;

    await expect(deployStack(cfn, 'my-stack', {}))
      .rejects.toThrow('Change set failed:');
  });

  it('defaults outputs to [] when DescribeStacks has Outputs = undefined', async () => {
    shouldCreateStack.mockResolvedValueOnce(false);

    mockSend
      .mockResolvedValueOnce({}) /* CreateChangeSet */
      .mockResolvedValueOnce({}) /* ExecuteChangeSet */
      .mockResolvedValueOnce({ Stacks: [{ Outputs: undefined }] }); /* DescribeStacks */

    const cfn = { send: mockSend } as unknown as CloudFormationClient;
    await deployStack(cfn, 'my-stack', {});

    expect(console.log).toHaveBeenCalledWith('\nDeployment complete:');
  });

  it('includes CAPABILITY_IAM and CAPABILITY_NAMED_IAM', async () => {
    shouldCreateStack.mockResolvedValueOnce(true);
    mockSend
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({ Stacks: [{ Outputs: [] }] });

    const cfn = { send: mockSend } as unknown as CloudFormationClient;
    await deployStack(cfn, 'my-stack', {});

    const [[createCommand]] = mockSend.mock.calls;
    expect(createCommand.input.Capabilities).toContain('CAPABILITY_IAM');
    expect(createCommand.input.Capabilities).toContain('CAPABILITY_NAMED_IAM');
  });
});
