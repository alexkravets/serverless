'use strict';

import type { S3Client } from '@aws-sdk/client-s3';
import { beforeEach, describe, expect, it, mock } from 'bun:test';

import ensureBucket from './ensureBucket';

let mockSend: ReturnType<typeof mock>;
let s3: S3Client;

beforeEach(() => {
  mockSend = mock();
  s3 = { send: mockSend } as unknown as S3Client;
});

describe('ensureBucket()', () => {
  it('does not create bucket when it already exists', async () => {
    mockSend.mockResolvedValueOnce({});
    await ensureBucket(s3, 'my-bucket', 'us-east-1');
    expect(mockSend).toHaveBeenCalledTimes(1);
  });

  it('creates bucket when HeadBucket throws', async () => {
    mockSend
      .mockRejectedValueOnce(new Error('NotFound'))
      .mockResolvedValueOnce({});
    await ensureBucket(s3, 'my-bucket', 'us-east-1');
    expect(mockSend).toHaveBeenCalledTimes(2);
  });

  it('omits LocationConstraint for us-east-1', async () => {
    mockSend
      .mockRejectedValueOnce(new Error('NotFound'))
      .mockResolvedValueOnce({});
    await ensureBucket(s3, 'my-bucket', 'us-east-1');
    const [, [createCommand]] = mockSend.mock.calls;
    expect(createCommand.input.CreateBucketConfiguration).toBeUndefined();
  });

  it('includes LocationConstraint for non us-east-1 regions', async () => {
    mockSend
      .mockRejectedValueOnce(new Error('NotFound'))
      .mockResolvedValueOnce({});
    await ensureBucket(s3, 'my-bucket', 'eu-west-1');
    const [, [createCommand]] = mockSend.mock.calls;
    expect(createCommand.input.CreateBucketConfiguration).toEqual({ LocationConstraint: 'eu-west-1' });
  });

  it('omits LocationConstraint when region is undefined', async () => {
    mockSend
      .mockRejectedValueOnce(new Error('NotFound'))
      .mockResolvedValueOnce({});
    await ensureBucket(s3, 'my-bucket', undefined);
    const [, [createCommand]] = mockSend.mock.calls;
    expect(createCommand.input.CreateBucketConfiguration).toBeUndefined();
  });
});
