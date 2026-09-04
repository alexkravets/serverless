/**
 * @file Builds the project and packages it into a Lambda deployment zip.
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import archiver from 'archiver';
import { execSync } from 'child_process';

/* NOTE: only include production-relevant paths in the zip: */
const INCLUDE = [
  '.composer/**',
  'build/**',
  'config/**',
  'index.js',
  'package.json',
  'package-lock.json',
  'bun.lock',
];

/* NOTE: exclude TypeScript and type declarations which have no runtime */
/* value (Bun installs a git dependency's build tooling to run its */
/* prepare script). AWS SDK v3 is NOT bundled in Lambda runtimes */
/* nodejs22+ so it must remain in the zip: */
const EXCLUDE_NODE_MODULES = [
  'node_modules/@types/**',
  'node_modules/typescript/**',
];

/**
 * Copies the project to a temp directory, optionally skipping node_modules.
 */
function copyToTemp(srcDir: string, destDir: string, skipNodeModules: boolean): void {
  const nodeModulesDir = path.join(srcDir, 'node_modules');
  const filter = (source: string): boolean => !skipNodeModules || source !== nodeModulesDir;

  fs.cpSync(srcDir, destDir, {
    filter,
    recursive: true,
  });
}

/**
 * Builds the project and packages it into a Lambda deployment zip.
 */
async function createZip(name: string): Promise<string> {
  const srcDir = process.cwd();
  const outDir = path.join(srcDir, '.serverless');
  const outputPath = path.join(outDir, `${name}-${Date.now()}.zip`);

  /* NOTE: Bun projects have no package-lock.json, so `npm prune` would */
  /* silently re-resolve the whole dependency tree from the network; */
  /* run a production install from bun.lock in a clean temp copy */
  /* instead: */
  const isBunProject = fs.existsSync(path.join(srcDir, 'bun.lock'));
  const buildCommand = isBunProject
    ? 'bun run build'
    : 'npm run build';
  const pruneCommand = isBunProject
    ? 'bun install --production'
    : 'npm prune --omit=dev';

  fs.mkdirSync(outDir, { recursive: true });

  /* NOTE: Copy project to a temp directory and prune devDependencies there, */
  /* so the zip only contains production node_modules: */
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `${name}-`));

  try {
    console.log('Building...');
    execSync(buildCommand, {
      cwd: srcDir,
      stdio: 'inherit',
    });

    console.log('Packaging...');
    copyToTemp(srcDir, tmpDir, isBunProject);
    execSync(pruneCommand, {
      cwd: tmpDir,
      stdio: 'inherit',
    });

    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(outputPath);
      const archive = archiver('zip', { zlib: { level: 6 } });

      output.on('close', () => resolve());
      archive.on('error', reject);
      archive.pipe(output);

      for (const pattern of INCLUDE) {
        archive.glob(pattern, { cwd: tmpDir });
      }

      archive.glob('node_modules/**', {
        cwd: tmpDir,
        ignore: EXCLUDE_NODE_MODULES,
      });

      archive.finalize();
    });

  } finally {
    fs.rmSync(tmpDir, {
      force: true,
      recursive: true,
    });
  }

  return outputPath;
}

export default createZip;
