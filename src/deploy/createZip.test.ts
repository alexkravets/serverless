'use strict';

import * as fs from 'fs';
import * as path from 'path';
import * as childProcess from 'child_process';
import { afterEach, beforeEach, describe, expect, it, jest, mock, spyOn } from 'bun:test';

import createZip from './createZip';

const archiverMock = mock();

mock.module('archiver', () => ({
  __esModule: true,
  default: archiverMock,
}));

const TMP_DIR = '/tmp/my-svc-abc123';

let execSyncSpy: ReturnType<typeof spyOn<typeof childProcess, 'execSync'>>;
let existsSyncSpy: ReturnType<typeof spyOn<typeof fs, 'existsSync'>>;
let cpSyncSpy: ReturnType<typeof spyOn<typeof fs, 'cpSync'>>;

beforeEach(() => {
  execSyncSpy = spyOn(childProcess, 'execSync').mockReturnValue('' as never);
  existsSyncSpy = spyOn(fs, 'existsSync').mockReturnValue(false);
  cpSyncSpy = spyOn(fs, 'cpSync').mockReturnValue(undefined);

  spyOn(fs, 'mkdirSync').mockReturnValue(undefined);
  spyOn(fs, 'mkdtempSync').mockReturnValue(TMP_DIR);
  spyOn(fs, 'rmSync').mockReturnValue(undefined);
  spyOn(console, 'log').mockReturnValue(undefined);

  /* NOTE: capture the write stream's close listener so the mocked */
  /* archive.finalize() can complete the zip promise: */
  let onClose: (() => void) | undefined;

  spyOn(fs, 'createWriteStream').mockReturnValue({
    on: (event: string, listener: () => void) => {
      const isCloseEvent = event === 'close';

      if (isCloseEvent) onClose = listener;
    },
  } as unknown as fs.WriteStream);

  archiverMock.mockReturnValue({
    on: mock(),
    pipe: mock(),
    glob: mock(),
    finalize: mock(() => onClose?.()),
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('createZip()', () => {
  it('builds and prunes with npm when there is no bun.lock', async () => {
    const outputPath = await createZip('my-svc');

    expect(outputPath).toMatch(/\.serverless\/my-svc-\d+\.zip$/);

    const commands = execSyncSpy.mock.calls.map(([command]) => command);
    expect(commands).toEqual(['npm run build', 'npm prune --omit=dev']);

    const [, pruneCall] = execSyncSpy.mock.calls;
    const [, pruneOptions] = pruneCall;
    expect(pruneOptions).toEqual({
      cwd: TMP_DIR,
      stdio: 'inherit',
    });

    /* NOTE: npm prune needs the copied node_modules in place: */
    const [cpCall] = cpSyncSpy.mock.calls;
    const [, , cpOptions] = cpCall as unknown as [string, string, fs.CopySyncOptions];
    const filter = cpOptions.filter as (source: string) => boolean;
    expect(filter(path.join(process.cwd(), 'node_modules'))).toBe(true);
  });

  it('builds and installs production dependencies with bun when bun.lock exists', async () => {
    existsSyncSpy.mockReturnValue(true);

    await createZip('my-svc');

    const commands = execSyncSpy.mock.calls.map(([command]) => command);
    expect(commands).toEqual(['bun run build', 'bun install --production']);

    const [, installCall] = execSyncSpy.mock.calls;
    const [, installOptions] = installCall;
    expect(installOptions).toEqual({
      cwd: TMP_DIR,
      stdio: 'inherit',
    });

    /* NOTE: bun reinstalls from bun.lock, so node_modules is not copied: */
    const [cpCall] = cpSyncSpy.mock.calls;
    const [, , cpOptions] = cpCall as unknown as [string, string, fs.CopySyncOptions];
    const filter = cpOptions.filter as (source: string) => boolean;
    expect(filter(path.join(process.cwd(), 'node_modules'))).toBe(false);
    expect(filter(path.join(process.cwd(), 'build'))).toBe(true);
  });

  it('removes the temp directory even when the build fails', async () => {
    execSyncSpy.mockImplementation(() => {
      throw new Error('build failed');
    });

    await expect(createZip('my-svc')).rejects.toThrow('build failed');

    expect(fs.rmSync).toHaveBeenCalledWith(TMP_DIR, {
      force: true,
      recursive: true,
    });
  });
});
