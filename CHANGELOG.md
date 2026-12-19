# Changelog

All notable changes to this SDK. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [semver](https://semver.org/) (see STABILITY.md).

## [Unreleased]

### Added

- `adopt-write` input and `adopted` output: with `on-drift: adopt`, write dashboard edits back into the config files and show the diff in the job summary; example `examples/adopt-drift.yml`.
- Plans config on pull requests (one sticky PR comment) and applies it on merge.
