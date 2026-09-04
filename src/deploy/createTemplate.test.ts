'use strict';

import * as fs from 'fs';
import { afterEach, beforeEach, describe, expect, it, jest, mock, spyOn } from 'bun:test';

import createTemplate from './createTemplate';

mock.module('../build', () => ({
  __esModule: true,
  default: mock().mockReturnValue({
    Outputs: {},
    Resources: {
      ApiFunction: {
        Properties: { Code: '.' },
      },
    },
  }),
}));

beforeEach(() => {
  spyOn(fs, 'mkdirSync').mockReturnValue(undefined);
  spyOn(fs, 'writeFileSync').mockReturnValue(undefined);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('createTemplate()', () => {
  it('creates the serverless template with your Lambda code location', () => {
    const template = createTemplate({} as never, 'my-bucket', 'abc123.zip');
    const resources = template.Resources as Record<string, Record<string, Record<string, unknown>>>;
    expect(resources.ApiFunction.Properties.Code).toEqual({
      S3Key: 'abc123.zip',
      S3Bucket: 'my-bucket',
    });

    expect(fs.mkdirSync).toHaveBeenCalledWith('.serverless', { recursive: true });
    expect(fs.writeFileSync).toHaveBeenCalledWith('.serverless/template.yaml', expect.any(String));

    expect(template).toHaveProperty('Resources');
    expect(template).toHaveProperty('Outputs');
  });
});
