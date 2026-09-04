'use strict';

import * as fs from 'fs';
import { afterEach, beforeEach, describe, expect, it, jest, mock, spyOn } from 'bun:test';
import type { S3Client } from '@aws-sdk/client-s3';
import uploadZip from './uploadZip';

let mockSend: ReturnType<typeof mock>;

beforeEach(() => {
  mockSend = mock().mockResolvedValue({});
  spyOn(fs, 'createReadStream').mockReturnValue('stream' as unknown as fs.ReadStream);
  spyOn(fs, 'unlinkSync').mockReturnValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('uploadZip()', () => {
  it('uploads the zip to S3, then cleans up locally', async () => {
    const s3 = { send: mockSend } as unknown as S3Client;
    const bucket = 'deploy-bucket';
    const zipPath = '/tmp/app.zip';

    const key = await uploadZip(s3, bucket, zipPath);

    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(key).toMatch(/^\d+\.zip$/);

    const command = mockSend.mock.calls[0][0];
    expect(command.input.Bucket).toBe(bucket);

    expect(fs.createReadStream).toHaveBeenCalledWith(zipPath);
    expect(fs.unlinkSync).toHaveBeenCalledWith(zipPath);
  });
});
