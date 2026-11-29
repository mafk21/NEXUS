# Windows releases

Releases are not published automatically by builds, PRs or tag pushes. NEXUS has no built-in updater: to upgrade, download the newer installer from the releases page and run it.

## For maintainers

1. Review the code and increment the SemVer version in `package.json` and `package-lock.json` (for example `npm version <new-version> --no-git-tag-version`). Merge it to main.
2. Create and push an annotated tag `v<version>` on the reviewed commit. Never repoint an existing tag or replace a released installer.
3. On GitHub Actions, open **Publish Windows release**, click **Run workflow**, choose `main`. The workflow reads the version, finds the matching tag, checks the lockfile, audits, tests, builds and smoke-tests the installer, then creates the GitHub release with `NEXUS Setup <version>.exe` attached. Versions with a suffix such as `-rc.1` are marked prerelease.
4. Check the release page. The installer is not code-signed, so Windows SmartScreen shows a warning ("More info", then "Run anyway").
