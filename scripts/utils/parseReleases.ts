export type ReleaseStatus = 'draft' | 'published';

/**
 * Reads all pages from gh api --paginate --slurp. Only a complete list can tell
 * us that a release is missing. An empty repository returns [[]].
 */
const parseReleases = (text: string): ReadonlyMap<string, ReleaseStatus> => {
  const isList = (value: unknown): value is unknown[] => Array.isArray(value);
  const pages: unknown = JSON.parse(text);
  if (!isList(pages) || pages.length === 0) {
    throw new Error('GitHub returned no release pages.');
  }

  const releases = new Map<string, ReleaseStatus>();
  for (const page of pages) {
    if (!isList(page)) {
      throw new Error('GitHub returned an invalid release page.');
    }

    for (const release of page) {
      if (
        typeof release !== 'object' ||
        release === null ||
        !('tag_name' in release) ||
        typeof release.tag_name !== 'string' ||
        !('draft' in release) ||
        typeof release.draft !== 'boolean'
      ) {
        throw new Error('GitHub returned an invalid release.');
      }

      if (releases.get(release.tag_name) !== 'draft') {
        releases.set(release.tag_name, release.draft ? 'draft' : 'published');
      }
    }
  }

  return releases;
};

export default parseReleases;
