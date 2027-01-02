const ORIGINAL_REPOSITORY = 'RubenFricke/hunk-viewed';

/** The name may hold dots, but `.` and `..` are paths, not repositories. */
const OWNER_AND_NAME = /^[A-Za-z\d][A-Za-z\d_-]*\/(?!\.{1,2}$)[A-Za-z\d_.-]+$/;

/**
 * GitHub Actions sets GITHUB_REPOSITORY to the repository that runs the
 * workflow, so a fork names itself in its notes. The variable is not set on a
 * local run. A value that is set but malformed stops the release, because the
 * notes put it in a command that people copy.
 */
const resolveRepository = (repository: string | undefined): string => {
  if (repository === undefined) {
    return ORIGINAL_REPOSITORY;
  }
  if (!OWNER_AND_NAME.test(repository)) {
    throw new Error(
      `GITHUB_REPOSITORY must be owner/name, not ${JSON.stringify(repository)}.`,
    );
  }
  return repository;
};

export default resolveRepository;
