/**
 * Every commit that reaches main must follow Conventional Commits: release-please reads them to
 * pick the version and write the changelog, and silently skips the ones it cannot parse.
 * Run by `.githooks/commit-msg` and the `commit-messages` job in `.github/workflows/ci.yml`.
 */
export default {
  extends: ["@commitlint/config-conventional"],
  // The defaults also let `fixup!` and git's own `Revert "..."` through, which release-please
  // cannot read. Merge commits are exempt, but the hook and the CI job leave those out by asking
  // git, since a message alone cannot prove that a commit is a merge.
  defaultIgnores: false,
  // Style only; release-please does not care.
  rules: {
    "header-max-length": [0],
    "subject-case": [0],
    "subject-full-stop": [0],
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};
