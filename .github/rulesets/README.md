# Protect `main`

[main-history.json](main-history.json) blocks deletion and force pushes to `main`.
It allows pushes that extend the branch history and leaves tags unchanged.
GitHub applies the rules only after import and activation.

1. Open **Rulesets** in the repository settings.
2. Select **New ruleset** → [**Import a ruleset**](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/managing-rulesets-for-a-repository#importing-a-ruleset).
3. Open `main-history.json`.
4. Check that only `main` matches and the bypass list is empty.
5. To apply the rules, select **Active** and then **Create**.

## Before requiring pull requests

Keep [main-pull-requests.json](main-pull-requests.json) **Disabled**.
Even with zero required approvals, it would block the direct [release push](../workflows/release.yml).
`git push --atomic` sends the version commit and tag together.
If GitHub rejects the commit, it also rejects the tag. A dry run skips this step.

The push uses [`GITHUB_TOKEN`](https://docs.github.com/en/actions/concepts/security/github_token).
Neither `contents: write` nor the commit author `github-actions[bot]` grants a bypass.
The [ruleset API](https://docs.github.com/en/rest/repos/rules#create-a-repository-ruleset)
supports GitHub Apps as bypass actors. It cannot select an individual workflow.

Enable the pull request rule only after these checks pass.

- The release workflow alone can use a dedicated GitHub App with `Contents: write`.
  The push uses the app's [installation token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/authenticating-as-a-github-app-installation).
- GitHub lists the app under [**Add bypass**](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository#granting-bypass-permissions-for-your-branch-or-tag-ruleset).
  Grant **Always allow** only to that app and only on the pull request ruleset.
- With both rulesets active in a test repository, the atomic release push succeeds.
  GitHub rejects direct pushes to `main` from users.
