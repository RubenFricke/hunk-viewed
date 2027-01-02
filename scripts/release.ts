import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

import buildRequirements from './utils/buildRequirements.ts';
import parseManifest, { type Manifest } from './utils/parseManifest.ts';
import parseReleases from './utils/parseReleases.ts';
import planRelease, {
  RELEASE_BUMPS,
  type ReleaseBump,
} from './utils/planRelease.ts';

const USAGE =
  'Usage: bun run scripts/release.ts --bump <patch|minor|major> [--dry-run] [--notes <file>] [--releases <file>]';
const REPOSITORY = 'RubenFricke/hunk-viewed';

/**
 * Plans a new release or resumes a tagged one. On a retry, main can require a
 * newer Hunk than the tag. Read both versions from the tags in that case.
 */
const release = (argv: readonly string[]): void => {
  const isBump = (value: string | undefined): value is ReleaseBump =>
    RELEASE_BUMPS.some((bump) => bump === value);
  const valueOf = (flag: string): string | undefined => {
    const index = argv.indexOf(flag);
    return index === -1 ? undefined : argv[index + 1];
  };
  const git = (...args: string[]): string =>
    execFileSync('git', args, { encoding: 'utf8' });
  const taggedManifest = (tag: string): Manifest => {
    const manifest = parseManifest(
      git('show', `refs/tags/${tag}:package.json`),
    );
    if (`v${manifest.version}` !== tag) {
      throw new Error(
        `The version in package.json at ${tag} does not match the tag.`,
      );
    }

    return manifest;
  };

  const bump = valueOf('--bump');
  if (!isBump(bump)) {
    throw new Error(USAGE);
  }
  const isDryRun = argv.includes('--dry-run');
  const notesFile = valueOf('--notes');
  const releasesFile = valueOf('--releases');
  if (argv.includes('--releases') && !releasesFile) {
    throw new Error(USAGE);
  }

  const tags = git('tag', '--list', 'v*')
    .split('\n')
    .filter((tag) => tag !== '');
  const manifestText = readFileSync('package.json', 'utf8');
  const checkout = parseManifest(manifestText);

  const plan = planRelease({
    bump,
    packageVersion: checkout.version,
    tags,
    releases: releasesFile
      ? parseReleases(readFileSync(releasesFile, 'utf8'))
      : undefined,
  });
  const resume = tags.includes(plan.tag);
  if (resume) {
    git('merge-base', '--is-ancestor', `refs/tags/${plan.tag}`, 'HEAD');
  }

  const after = plan.previousTag ? `after ${plan.previousTag}` : 'the first';
  const action = resume ? 'Resume release' : 'Next release';
  console.log(`${action}: ${plan.tag} (${after}).`);

  const manifest = resume ? taggedManifest(plan.tag) : checkout;
  const previousManifest = plan.previousTag
    ? taggedManifest(plan.previousTag)
    : null;
  const requirements = buildRequirements({
    repository: REPOSITORY,
    current: manifest,
    previous:
      plan.previousTag && previousManifest
        ? { tag: plan.previousTag, hunkVersion: previousManifest.hunkVersion }
        : null,
  });
  console.log(`\n${requirements}`);
  if (notesFile !== undefined) {
    writeFileSync(notesFile, requirements);
  }

  const output = process.env.GITHUB_OUTPUT;
  if (output !== undefined) {
    appendFileSync(
      output,
      `version=${plan.version}\ntag=${plan.tag}\nprevious_tag=${plan.previousTag ?? ''}\nresume=${String(resume)}\n`,
    );
  }
  if (isDryRun) {
    console.log('Dry run: package.json stays as it is.');
    return;
  }

  if (resume) {
    return;
  }

  /** A text replacement keeps the formatting of package.json intact. */
  const versionLine = `"version": "${manifest.version}"`;
  if (manifestText.split(versionLine).length !== 2) {
    throw new Error(`Expected exactly one ${versionLine} in package.json.`);
  }
  writeFileSync(
    'package.json',
    manifestText.replace(versionLine, `"version": "${plan.version}"`),
  );
  console.log(`package.json now says ${plan.version}.`);
};

try {
  release(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
