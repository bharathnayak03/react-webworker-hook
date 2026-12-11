# Releasing

Publishing to npm is automated by `.github/workflows/publish.yml`, which runs when a
GitHub release is published.

## One-time setup

1. On npmjs.com, open the `react-webworker-hook` package -> **Settings** -> **Trusted publishing**,
   choose **GitHub Actions** and enter:
   - Organization or user: `bharathnayak03`
   - Repository: `react-webworker-hook`
   - Workflow filename: `publish.yml`
   - Environment: `npm`
2. Optional: in the GitHub repo, **Settings** -> **Environments** -> `npm`, add yourself as a
   required reviewer so every publish waits for your approval. (The environment is created
   automatically the first time the workflow runs.)

No npm token is needed: npm checks that the request comes from this workflow, and adds a
provenance statement to the published package.

## Each release

1. In a pull request, raise `version` in `package.json` and add a section to `CHANGELOG.md`.
   Merge it once CI passes.
2. On GitHub, create a release from `master` with the tag `v<version>` (e.g. `v2.0.1`),
   using the changelog section as the notes, and publish it.
3. The workflow checks the tag matches `package.json`, that the version isn't already on npm,
   runs lint, typecheck, tests and the build, then publishes.

Versions with a pre-release suffix (e.g. `2.1.0-beta.1`) are published under the `next`
dist-tag, so `npm install react-webworker-hook` keeps installing the latest stable version.
