import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const RELEASE_SCRIPT = resolve(
  import.meta.dirname,
  '..',
  'scripts',
  'release.ts',
);

/**
 * Runs the release script in a throwaway Git repository. That repository has no
 * remote, and the script never contacts GitHub.
 */
describe('the repository in the release notes', () => {
  let workDir = '';
  let notesFile = '';
  let outputFile = '';

  /** Leaves out the GitHub and Git variables of the run that starts the test. */
  const baseEnv = (): NodeJS.ProcessEnv => ({
    PATH: process.env.PATH,
    HOME: workDir,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  });

  const git = (...args: string[]): void => {
    execFileSync('git', args, { cwd: workDir, env: baseEnv() });
  };

  const commitManifest = (version: string, hunkdiff: string): void => {
    const manifest = {
      version,
      hunk: { apiVersion: 31 },
      devDependencies: { hunkdiff },
    };
    writeFileSync(
      join(workDir, 'package.json'),
      `${JSON.stringify(manifest, null, 2)}\n`,
    );
    git('add', 'package.json');
    git('commit', '--quiet', '-m', `hunkdiff ${hunkdiff}`);
  };

  const runRelease = (repository?: string): ReturnType<typeof spawnSync> =>
    spawnSync(
      process.execPath,
      [RELEASE_SCRIPT, '--bump', 'minor', '--notes', notesFile],
      {
        cwd: workDir,
        encoding: 'utf8',
        env: {
          ...baseEnv(),
          GITHUB_OUTPUT: outputFile,
          ...(repository === undefined
            ? {}
            : { GITHUB_REPOSITORY: repository }),
        },
      },
    );

  /** Two releases on Hunk 0.24.0, and then a commit that needs 0.25.0. */
  beforeEach(() => {
    workDir = mkdtempSync(join(tmpdir(), 'hunk-viewed-release-'));
    notesFile = join(workDir, 'requirements.md');
    outputFile = join(workDir, 'output.txt');
    git('init', '--quiet');
    commitManifest('0.9.0', '0.24.0');
    git('tag', 'v0.9.0');
    commitManifest('0.10.0', '0.24.0');
    git('tag', 'v0.10.0');
    commitManifest('0.10.0', '0.25.0');
  });

  afterEach(() => {
    rmSync(workDir, { recursive: true, force: true });
  });

  it('names the fork, with the previous tag to stay on and the new tag to publish', () => {
    const result = runRelease('some-fork/hunk-viewed');

    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(readFileSync(notesFile, 'utf8')).toContain(
      'Raises the minimum from Hunk 0.24.0. On an older Hunk, stay on v0.10.0: `hunk extension install some-fork/hunk-viewed@v0.10.0`.',
    );
    expect(readFileSync(outputFile, 'utf8')).toBe(
      'version=0.11.0\ntag=v0.11.0\nprevious_tag=v0.10.0\n',
    );
  });

  it('names the original repository on a local run', () => {
    const result = runRelease();

    expect(result.status).toBe(0);
    expect(readFileSync(notesFile, 'utf8')).toContain(
      '`hunk extension install RubenFricke/hunk-viewed@v0.10.0`',
    );
  });

  it('writes nothing when the repository is malformed', () => {
    const manifestFile = join(workDir, 'package.json');
    const manifestBefore = readFileSync(manifestFile, 'utf8');

    const result = runRelease('some-fork/hunk-viewed`; echo injected');

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('GITHUB_REPOSITORY must be owner/name');
    expect(existsSync(notesFile)).toBe(false);
    expect(existsSync(outputFile)).toBe(false);
    expect(readFileSync(manifestFile, 'utf8')).toBe(manifestBefore);
  });
});
