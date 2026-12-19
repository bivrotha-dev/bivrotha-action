# Bivrotha config as code: GitHub Action

Plan your Bivrotha config on pull requests (posted as one sticky PR comment, updated on each push) and apply it when the PR merges.

This repository is a read-only mirror of the action in the Bivrotha monorepo. Open issues here; changes land upstream and sync automatically.

## Usage

```yaml
# .github/workflows/bivrotha.yml
name: bivrotha
on:
  pull_request:
  push: { branches: [main] }
permissions: { contents: read, pull-requests: write }
jobs:
  config:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: bivrotha-dev/bivrotha-action@v1
        with:
          org: ${{ vars.BIVROTHA_ORG }}
          token: ${{ secrets.BIVROTHA_API_TOKEN }}
```

With `mode: auto` (the default) the action plans on `pull_request` and applies on a push to the default branch. A multi-environment setup is in [examples/bivrotha.yml](examples/bivrotha.yml).

## Inputs

| input                   | default                    | meaning                                                                                      |
| ----------------------- | -------------------------- | -------------------------------------------------------------------------------------------- |
| `config`                | `bivrotha.yaml`            | config file                                                                                  |
| `env`                   |                            | environment overlay (`environments.<env>` and `<config>.<env>.yaml`)                         |
| `mode`                  | `auto`                     | `plan`, `apply` or `auto`                                                                    |
| `api-url`               | `https://app.bivrotha.com` |                                                                                              |
| `org`                   | required                   | organization id                                                                              |
| `token`                 | required                   | API token of a service user, from a secret                                                   |
| `vars`                  |                            | one `name=value` per line, passed as `--var`                                                 |
| `prune`                 | `false`                    | delete resources of managed kinds that the file no longer lists                              |
| `on-drift`              | `overwrite`                | `overwrite`, `adopt` or `fail` when the dashboard changed a managed resource                 |
| `fail-on-drift-in-plan` | `false`                    | fail the PR check on drift                                                                   |
| `adopt-write`           | `false`                    | with `on-drift: adopt`, write the dashboard's values into the config files and show the diff |
| `confirm-env`           |                            | `prod` to allow writes to prod properties                                                    |
| `comment`               | `true`                     | sticky PR comment with the plan                                                              |
| `cli-version`           | `latest`                   | `@bivrotha/cli` version                                                                      |
| `working-directory`     | `.`                        |                                                                                              |

Outputs: `has-changes`, `plan-markdown` (path), `applied`, `adopted`.

## Keeping the file in step with the dashboard

With `on-drift: adopt` and `adopt-write: true` a plan run copies fields edited in the dashboard back into the YAML (only the changed lines, comments kept, in the file each value came from), prints the git diff in the job summary and sets the `adopted` output. Nothing is committed by the action: [examples/adopt-drift.yml](examples/adopt-drift.yml) opens a pull request with the change on a schedule. A field written as `${var:...}` or `${env:...}` is never rewritten; it is listed in the log instead.

## Secrets

The config never holds a secret. Fields such as `secret`, `apiToken` or a destination's `apiKey` must be a reference, `${env:NAME}`, `${file:./path}` or `${vault:kv/data/path#field}`. Map the values in from GitHub secrets with `env:` on the step. Plans on pull requests from forks get no secrets, so they cannot run. That is intended.

## Approvals

When the org's config policy requires approval (`PUT /api/v1/config/policy`, owners only), any plan that changes consent settings, a property's sharing mode, handoff, destinations, connectors or users needs a second person. Until someone approves it, apply exits with code 3:

```sh
net approval request bivrotha.yaml --env prod     # in the PR, or locally: prints an id
net approval approve <id>                          # a different person with the approver, admin or owner role
```

The approval covers the plan digest, which is a hash of the exact changes. If the file changes after approval, it needs a new approval.

## Drift

Each apply records a digest of every resource it manages and locks them, so the dashboard shows them as managed by code. If a resource is edited in the dashboard anyway, the next plan marks it `drift`. `on-drift: overwrite` puts the file's values back. `adopt` keeps the dashboard values and prints them as YAML to paste into the file. `fail` stops the run.
