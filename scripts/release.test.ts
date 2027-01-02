import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

describe('release script', () => {
  it('resumes from the tags after main raises the Hunk minimum again', () => {
    const directory = mkdtempSync(join(tmpdir(), 'hunk-release-'));
    const manifest = (version: string, hunkdiff: string, apiVersion: number) =>
      JSON.stringify({
        version,
        devDependencies: { hunkdiff },
        hunk: { apiVersion },
      });
    const checkout = manifest('0.10.0', '0.26.0', 33);
    const output = join(directory, 'output');
    const notes = join(directory, 'notes');
    const packageFile = join(directory, 'package.json');

    try {
      writeFileSync(packageFile, checkout);
      writeFileSync(
        join(directory, 'releases.json'),
        '[[{"tag_name":"v0.9.9","draft":false}]]',
      );
      writeFileSync(
        join(directory, 'git'),
        `#!/bin/sh
case "$*" in
  'tag --list v*') printf '%s\\n' v0.10.0 v0.9.9 v0.11.0-beta ;;
  'merge-base --is-ancestor refs/tags/v0.10.0 HEAD') exit 0 ;;
  'show refs/tags/v0.10.0:package.json') echo '${manifest('0.10.0', '0.25.0', 32)}' ;;
  'show refs/tags/v0.9.9:package.json') echo '${manifest('0.9.9', '0.24.0', 31)}' ;;
  *) exit 1 ;;
esac
`,
        { mode: 0o700 },
      );

      execFileSync(
        'bun',
        [
          join(import.meta.dirname, 'release.ts'),
          '--bump',
          'major',
          '--releases',
          'releases.json',
          '--notes',
          notes,
        ],
        {
          cwd: directory,
          env: {
            ...process.env,
            PATH: `${directory}:${process.env.PATH ?? ''}`,
            GITHUB_OUTPUT: output,
          },
        },
      );

      expect(readFileSync(packageFile, 'utf8')).toBe(checkout);
      expect(readFileSync(output, 'utf8')).toBe(
        'version=0.10.0\ntag=v0.10.0\nprevious_tag=v0.9.9\nresume=true\n',
      );
      const requirements = readFileSync(notes, 'utf8');
      expect(requirements).toContain(
        'Hunk 0.25.0 or newer (extension API 32).',
      );
      expect(requirements).toContain('Raises the minimum from Hunk 0.24.0.');
      expect(requirements).toContain('stay on v0.9.9');
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
