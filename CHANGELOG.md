# Changelog

All notable changes to this SDK. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [semver](https://semver.org/) (see STABILITY.md).

## [0.5.0] - 2026-12-22

The deprecation-notice period and the release-candidate week were waived for this pre-1.0 release; see Migration.

### Added

- A `token-expiry` step runs before plan and apply (skipped with `oidc` or an empty `token`): it warns, as an annotation, when the token in `BIVROTHA_TOKEN` expires within 14 days and names the rotate command. It never fails the job.
- The plan job adds the resources edited outside config (`bivrotha drift`) to the job summary; the README recommends `on-drift: fail`. The default stays `overwrite`.
- `fail-on-warnings` input: passes `--fail-on-warnings` to `plan` and `apply`, so an audience that names something matching nothing fails the check.
- `mode: schema-check` runs `bivrotha schema review`: one sticky pull request comment (`<!-- bivrotha-schema-review -->`) with the verdict, changed events and fields, call sites from the new `src` input and, with `org` and `token`, the audiences, journeys, destinations and other objects that read a changed field. Output `review-markdown`. Still exits 1 on a breaking change without a major bump.
- `mode: schema-check` with the `schemas` and `base` inputs: validates event schemas and fails on a breaking change without a major version bump. Example `examples/schema-check.yml`.
- `adopt-write` input and `adopted` output: with `on-drift: adopt`, write dashboard edits back into the config files and show the diff in the job summary; example `examples/adopt-drift.yml`.
- Plans config on pull requests (one sticky PR comment) and applies it on merge.

### Changed

- The token is passed to the CLI as `BIVROTHA_TOKEN` (was `BIVROTHA_API_TOKEN`); the examples use `secrets.BIVROTHA_TOKEN`. Secrets you already named `BIVROTHA_API_TOKEN` keep working, only the example name changes.
- The action runs `bivrotha` instead of the deprecated `net` binary.
- `org` and `token` are only required outside `mode: schema-check`.

### Fixed

- The approval comment names exit code 7, the code `apply` returns when a plan needs approval.

### Migration

- No change required: a secret named `BIVROTHA_API_TOKEN` keeps working. The examples now use `BIVROTHA_TOKEN`, and the action runs `bivrotha`, not `net`.
