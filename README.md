# Code Coverage Report

A GitHub Action to generate a comment within Pull Requests with the latest code coverage metrics for that branch.

## How to use
This action may be called from within any workflow that produces a `lcov.info` file. Generally, this would be created by the test engine of whatever programming language is being used. The code coverage action exposes the following inputs for customizing the report.

- #### github_token
  This is the permissions token passed from the calling workflow. It is used to call the GitHub API and add the coverage report to the Pull Request. 

  Default: The `github.token` inherited from the calling workflow. Ensure the permissions for the job are set so that this action can leave comments in the pull request.

- #### coverage_file
  This is the path to the `lcov.info` (or whatever name you give it - it must be in the format of a `lcov.info` file) from the project's root directory.
  
  Default: `coverage/lcov.info`

- #### coverage_threshold
  This is the targeted percentage of code coverage. Any coverage percentage less than this (in a single file, across a directory, or across the entire project) will be marked with a ' :no_entry: '. Any coverage within 10% of the threshold will be marked with a ' :warning: '. Finally, any percentage greater than that will be marked with a ' :white_check_mark: '.

  Example:  `coverage_threshold: 80`
  - 0% - 79% is marked with :no_entry:
  - 80% - 88% is marked with :warning:
  - 89% - 100% is marked with :white_check_mark:

  Default: 80

- #### include_pattern
  This is a regex pattern to denote the sorts of files that require test coverage. For example, in a Dart project, this would be all the files that have the `.dart` suffix. 
  
  This value is **required**.

- #### exclude_pattern
  This is a regex pattern to denote any files that should be ignored by the coverage calculation. 
  
  Again, taking Dart as an example, all the test files end with `.dart`, but we don't want those files crushing the test coverage metrics (why would we write tests to cover our tests? Then we'd need tests for those tests, and now we're creating an infinity of tests...). Because all the Dart tests live in the `test/` directory, we can add a pattern here that excludes any filepath with `test/` in it.
  
  Default: none — when omitted, no files matching `include_pattern` are excluded.

### Timestamp
Every report has a `_Last updated: YYYY-MM-DD HH:MM UTC_` line directly beneath its heading, showing when the action posted it. If the action fails on a later run, the report left in the pull request keeps its old timestamp, which makes a stale report easy to spot. The heading stays the first line of the comment so earlier reports can still be recognized and hidden.

### Previous reports are hidden automatically
When the action runs against a pull request, it adds the new report and then hides any earlier coverage reports on that PR as "outdated" (they collapse in the conversation). This keeps the PR conversation focused on the latest coverage numbers.

- A comment is hidden only if it was authored by the same account that just posted the new report (that is, the account that owns the `github_token` in use by the current run), starts with `## Code Coverage Report`, **and** is older than the new report. With the default `github.token` that account is `github-actions[bot]`; with a personal access token or GitHub App token it is that user or app's bot. Comments from anyone else, the new report itself, and any newer report from a concurrent run are never touched.
- The new report is posted first, so if posting fails, the previous report stays visible.
- This only happens on pull requests. For any other event (such as a `push`), the report is added as a commit comment and no comments are hidden.
- There is no input to turn this off.
- Hiding comments requires the `pull-requests: write` permission. If a comment cannot be hidden, a warning is logged and the action still succeeds.
- If you change which token the action uses, reports posted earlier by a different account are not hidden.

### Example workflow
```
name: Some workflow

on:
  [your workflow triggers]

jobs:
  a-job:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      pull-requests: write
    steps:
      ...
      - name: Run tests with coverage
        run: <some command that generates the lcov.info file>
      - name: Generate coverage report
        uses: fermi-ad/code-coverage-reporter@<release tag or commit hash>
        with:
          include_pattern: <some regex matching files to report coverage for>
          exclude_pattern: <some regex matching files that would be included, but are not intended for code coverage reporting>
      ...
```
 
## How it works

The action parses the LCOV report in a multi-step pipeline:

1. **`parse()`** — reads each `SF:` record from the LCOV file and builds an in-memory tree of [`FileCoverage`](src/coverage-nodes.js) and [`DirectoryCoverage`](src/coverage-nodes.js) nodes.
2. **`findRoot`** — descends single-child directory chains to strip container-path prefixes that CI environments (e.g. `/workspace/my-project/`) prepend to every source path.
3. **`resolveRootFsPath`** — locates the matching directory on the local filesystem by name, validating the match against known cache children.
4. **`applyRecursiveMatchRules`** — walks the filesystem and reconciles it against the parsed cache: files present on disk but absent from the LCOV report are added with 0% coverage, entries matching `exclude_pattern` are replaced with [`ExcludedCoverage`](src/coverage-nodes.js) records, and empty directories are pruned.

The report is then posted by [`postReport`](src/post-report.js). On a pull request, the new comment is created first. Its author, taken from the API response, identifies the account behind the token in use, and [`minimizePreviousReports`](src/minimize-comments.js) then hides older reports from that same author using the GraphQL `minimizeComment` mutation with the `OUTDATED` classifier.

## Build

This is a JavaScript GitHub action, with `index.js` as its entry point. To ensure dependencies are correctly aligned for use within CI/CD pipelines, the "development" code must be packaged into a "production" `index.js`.

All source code is within the `src/` directory, and the executed code is compiled to `dist/index.js`. If any changes are made in `src/`, a new `dist/index.js` must be built. 

*Note*: As of April 2026, GitHub Actions will stop supporting Node.js 20 by default. The latest long-term-support version is Node.js 24. Make sure this is the version of Node you have installed before modifying this repository.

### Packaging
This repository comes with a `build` script for automatically packaging the "production executable" as needed. To generate a version that includes changes to the source files, do the following:
1. #### Install the project dependencies
  The `package-lock.json` will have the current dependency versions specified. Make sure you have them loaded by running
  ```
  npm ci
  ```
2. #### Run the tests to ensure accuracy
  Testing has been configured within the `package.json` file. Simply run 
  ```
  npm run test
  ```
3. #### Build the distributable
  Generate the executable JS file with
  ```
  npm run build
  ```

## Example output

---

# Code Coverage Report - 416 of 495 lines covered ( :warning: 84.04%)

<details>
<summary>

### src - 416 of 495 lines covered ( :warning: 84.04%)

</summary> 
<details>
<summary>

&emsp;### db - 90 of 123 lines covered ( :no_entry: 73.17%)

</summary> 
<details>
<summary>

&emsp;&emsp;### mod.rs - 90 of 90 lines covered ( :white_check_mark: 100.00%)

</summary> 
&emsp;&emsp;&emsp; :shipit:
</details> 

</details> 

### Etc...
</details>

---

---
