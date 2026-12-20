# Bivrotha config as code: GitHub Action

Plan your Bivrotha config on pull requests (posted as one sticky PR comment, updated on each push) and apply it when the PR merges. `mode: schema-check` instead validates your event schemas and fails a pull request that breaks one without a major version bump.

This repository is a read-only mirror of the action in the Bivrotha monorepo. Open issues [here](https://github.com/bivrotha-dev/bivrotha-action/issues/new?template=sdk.yml); changes land upstream and sync automatically.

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
          token: ${{ secrets.BIVROTHA_TOKEN }}
```

With `mode: auto` (the default) the action plans on `pull_request` and applies on a push to the default branch. A multi-environment setup is in [examples/bivrotha.yml](examples/bivrotha.yml).

## Inputs

| input                   | default                                 | meaning                                                                                                                                 |
| ----------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `config`                | `bivrotha.yaml`                         | config file                                                                                                                             |
| `env`                   |                                         | environment overlay (`environments.<env>` and `<config>.<env>.yaml`)                                                                    |
| `mode`                  | `auto`                                  | `plan`, `apply`, `auto` or `schema-check`                                                                                               |
| `api-url`               | `https://app.bivrotha.com`              |                                                                                                                                         |
| `org`                   | required except schema-check            | organization id                                                                                                                         |
| `token`                 | required except schema-check and `oidc` | API token of a service user, from a secret                                                                                              |
| `oidc`                  | `false`                                 | sign in with the job's identity token instead of `token` (needs `id-token: write`; see [CI guide](https://bivrotha.com/docs/guides/ci)) |
| `audience`              | `bivrotha`                              | `oidc`: the audience the identity token is requested for                                                                                |
| `annotations`           | `true`                                  | print the plan and schema problems as annotations on the pull request (`--format github`)                                               |
| `schemas`               | `schemas`                               | `schema-check`: directory of `*.schema.json` files in the pull request                                                                  |
| `base`                  |                                         | `schema-check`: directory with the base branch's schemas (required)                                                                     |
| `src`                   |                                         | `schema-check`: source directory scanned for the call sites of each changed event                                                       |
| `vars`                  |                                         | one `name=value` per line, passed as `--var`                                                                                            |
| `prune`                 | `false`                                 | delete resources of managed kinds that the file no longer lists                                                                         |
| `on-drift`              | `overwrite`                             | `overwrite`, `adopt` or `fail` when a managed resource was edited outside config; `fail` is recommended                                 |
| `fail-on-drift-in-plan` | `false`                                 | fail the PR check on drift                                                                                                              |
| `fail-on-warnings`      | `false`                                 | fail plan and apply (exit 5) when an audience names an event, trait, model or taxonomy node that matches nothing                        |
| `adopt-write`           | `false`                                 | with `on-drift: adopt`, write the dashboard's values into the config files and show the diff                                            |
| `confirm-env`           |                                         | `prod` to allow writes to prod properties                                                                                               |
| `comment`               | `true`                                  | sticky PR comment with the plan                                                                                                         |
| `cli-version`           | `latest`                                | `@bivrotha/cli` version                                                                                                                 |
| `working-directory`     | `.`                                     |                                                                                                                                         |

Outputs: `has-changes`, `plan-markdown` (path), `applied`, `adopted`.

When `token` is a stored token (not `oidc`), a step before plan and apply reads `GET /agents/me` and prints a warning annotation when the token expires within 14 days (an error once it has expired), with how to rotate it (`bivrotha tokens rotate --overlap-hours 24`). It never fails the job.

## Checking event schemas

`mode: schema-check` runs `bivrotha schema validate` on `schemas` and then `bivrotha schema review` against the base branch's copy in `base`. It posts one sticky pull request comment (first line `<!-- bivrotha-schema-review -->`, edited on each push) with the verdict, the events and fields added, removed or changed, the call sites (file and line) of each changed event under `src`, and, when `org` and `token` are given, the audiences, journeys, destinations, computed traits, transformations, flags and experiments that read a removed or retyped field. It exits 1 when a change needs a bigger version bump than the schema declares, for example removing a field in a minor version (the rule of `schema compat`). It needs no `org` or `token`; without them the comment has no dependents. The job needs `pull-requests: write` for the comment, or `comment: "false"`. A full workflow is in [examples/schema-check.yml](examples/schema-check.yml).

Pin the action by commit, so a moved tag cannot change what runs in your pipeline (the comment keeps the version readable for Dependabot):

```yaml
- uses: bivrotha-dev/bivrotha-action@<40-character commit sha> # v1.x.y
  with:
    mode: schema-check
    base: base/schemas
```

The job needs `permissions: { contents: read }`. Plan runs that post the comment also need `pull-requests: write`, and `id-token: write` when the token comes from OIDC.

The input values never reach the shell as text: the action passes them through environment variables, so a `schemas` value such as `x"; echo INJECTED; "` is only a path that does not exist.

The older `action/action.yml` of the `@bivrotha/cli` package does the same check; it is deprecated, use `mode: schema-check` here.

## Keeping the file in step with the dashboard

With `on-drift: adopt` and `adopt-write: true` a plan run copies fields edited in the dashboard back into the YAML (only the changed lines, comments kept, in the file each value came from), prints the git diff in the job summary and sets the `adopted` output. Nothing is committed by the action: [examples/adopt-drift.yml](examples/adopt-drift.yml) opens a pull request with the change on a schedule. A field written as `${var:...}` or `${env:...}` is never rewritten; it is listed in the log instead.

## Secrets

The config never holds a secret. Fields such as `secret`, `apiToken` or a destination's `apiKey` must be a reference, `${env:NAME}`, `${file:./path}` or `${vault:kv/data/path#field}`. Map the values in from GitHub secrets with `env:` on the step. Plans on pull requests from forks get no secrets, so they cannot run. That is intended.

## Approvals

When the org's config policy requires approval (`PUT /api/v1/config/policy`, owners only), any plan that changes consent settings, a property's sharing mode, handoff, destinations, connectors or users needs a second person. Until someone approves it, apply exits with code 7:

```sh
bivrotha approval request bivrotha.yaml --env prod     # in the PR, or locally: prints an id
bivrotha approval approve <id>                          # a different person with the approver, admin or owner role
```

The approval covers the plan digest, which is a hash of the exact changes. If the file changes after approval, it needs a new approval.

## Drift

Each apply records a digest of every resource it manages and locks them, so the dashboard shows them as managed by code. If a resource is edited in the dashboard anyway, the next plan marks it `drift`. `on-drift: overwrite` puts the file's values back. `adopt` keeps the dashboard values and prints them as YAML to paste into the file. `fail` stops the run and names the resources.

The server also marks every edit of a managed resource outside the file (dashboard, or a token that is not the applier) and lists them at `GET /api/v1/config/drift`, so drift is visible between runs, not only when someone plans. The plan job adds that list to the job summary under "Edited outside config". The action's default stays `overwrite`, so a pipeline written before this keeps working; set `on-drift: fail` so a merge never silently replaces someone's edit, and run `bivrotha drift --exit-code` on a schedule to be told about edits when nothing is being applied. Org owners can also set `tokenWrites: applier_only` in the config policy: a token other than the one that applied a resource then cannot write it (409 `managed_by_code`, with `applier`). The CLI run by this action sends `x-config-apply`, so its own writes are never marked as drift.

When an apply fails partway, what was applied stays applied and is recorded; the job log ends with the command that continues it (`bivrotha apply <file> --resume <digest>`), which also works under the approval of the whole plan.
