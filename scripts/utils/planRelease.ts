import type { ReleaseStatus } from './parseReleases.ts';

export const RELEASE_BUMPS = ['patch', 'minor', 'major'] as const;
export type ReleaseBump = (typeof RELEASE_BUMPS)[number];

interface ReleasePlan {
  readonly version: string;
  readonly tag: string;
  readonly previousTag: string | null;
}

interface PlanReleaseOptions {
  readonly bump: ReleaseBump;
  readonly packageVersion: string;
  readonly tags: readonly string[];
  readonly releases?: ReadonlyMap<string, ReleaseStatus> | undefined;
}

type Version = readonly [number, number, number];

const RELEASE_TAG = /^v(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

/**
 * Checks that package.json on main matches the latest tag. The workflow pushes
 * the tag before it publishes the release. If GitHub has no release for that
 * tag, finish it before starting another one.
 */
const planRelease = ({
  bump,
  packageVersion,
  tags,
  releases,
}: PlanReleaseOptions): ReleasePlan => {
  const format = (version: Version): string => {
    if (!version.every(Number.isSafeInteger)) {
      throw new Error('The release version exceeds the safe integer range.');
    }

    return version.join('.');
  };

  const raise = ([major, minor, patch]: Version): Version => {
    switch (bump) {
      case 'major':
        return [major + 1, 0, 0];
      case 'minor':
        return [major, minor + 1, 0];
      case 'patch':
        return [major, minor, patch + 1];
    }
  };

  const released = tags
    .map((tag) => RELEASE_TAG.exec(tag))
    .filter((match) => match !== null)
    .map(([, major = '', minor = '', patch = '']): Version => [
      Number(major),
      Number(minor),
      Number(patch),
    ])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const latest = released.at(-1) ?? [0, 0, 0];
  const latestVersion = format(latest);
  if (latestVersion !== packageVersion) {
    throw new Error(
      `package.json says ${packageVersion}, but the latest release tag says ${latestVersion}.`,
    );
  }

  const latestTag = released.length > 0 ? `v${latestVersion}` : null;
  if (latestTag && releases) {
    const status = releases.get(latestTag);
    if (status === 'draft') {
      throw new Error(`GitHub has a draft release for ${latestTag}.`);
    }

    if (status === undefined) {
      const previous = released.at(-2);
      return {
        version: latestVersion,
        tag: latestTag,
        previousTag: previous ? `v${format(previous)}` : null,
      };
    }
  }

  const version = format(raise(latest));
  const tag = `v${version}`;
  if (releases?.has(tag)) {
    throw new Error(`GitHub already has a release for ${tag}.`);
  }

  return { version, tag, previousTag: latestTag };
};

export default planRelease;
