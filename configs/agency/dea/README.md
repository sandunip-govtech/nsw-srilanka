# Department of Export Agriculture (DEA) agency

Configuration to run this backend as the Department of Export Agriculture (DEA), next to TNSW on the same
machine. How agency mode works is in [docs/agency.md](../../../docs/agency.md).
Values marked ASSUMED in `config.yaml` are placeholders to replace.

| File                 | Purpose                                                                                                                                   |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `config.yaml`        | Server config for a native run: `mode: agency`, port 8084, own database, Temporal namespace, artifacts, authn, outbound services, catalog |
| `config.docker.yaml` | `config.yaml` for the `dea-init` and `dea-api` containers: Postgres, Temporal and the IdP by container hostname                           |
| `dea.env`            | Environment for a native run: `CONFIG_PATH`, `APP_ENV` and the secrets `config.yaml` references                                           |
| `portal-config.js`   | Runtime config of the `dea-portal` container: the trader-app in agency mode                                                               |
| `branding.json`      | Branding for the `dea-portal` container, with DEA's name and portal title                                                                 |

DEA keeps no files of its own. Its `storage` section is `type: proxy` to the `tnsw`
service, so officers open and upload the documents in TNSW's storage, calling
TNSW as `DEA_TO_NSW`. Officers' uploads go to TNSW's upload route (`storage:write`). The quality certificate DEA generates goes to TNSW's internal upload route, so its client holds `storage:internalwrite` (the IdP's `AGENCY_TO_TNSW_PRIVILEGED` role), and TNSW grants it `text/html` in `storage.allowedInternalUploadTypes`. `storage.proxy.allowedUploadTypes` is what its officers may upload.

DEA reviews cinnamon export applications, confirms the inspection fee when it is not paid
through GovPay, collects and lab-tests a sample, inspects the lots, and decides on the export
quality certificate. `flows.clients` lists the seven workflows TNSW may start here, all from
the `dea` folder of `one-trade-artifacts`:

| Workflow                            | Started by TNSW's step                                                       | Officer task                                                                                                       |
| ----------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `dea_application_review`            | `dea-cinnamon-application--dea-review` (Step 1, the application)             | Review the application; approve it, or ask the exporter for more information and review the resubmission           |
| `dea_inspection_fee_review_receipt` | `dea-pay-inspection-fee--review-receipt` (Step 2, the fee, by bank transfer) | Verify the uploaded receipt, or ask the exporter to upload it again                                                |
| `dea_inspection_fee_confirm`        | `dea-pay-inspection-fee--confirm-payment` (Step 2, the fee, at the counter)  | Confirm the counter payment was received, or mark it not received                                                  |
| `dea_sample_collection`             | `dea-cinnamon-sample--dea-review` (Step 3, sample collection)                | Record the sealed sample drawn from the lots, under a generated sample number                                      |
| `dea_lab_testing`                   | `dea-cinnamon-lab--dea-review` (Step 4, lab testing)                         | Record the sample's moisture, volatile oil and extraneous matter, with the lab report                              |
| `dea_lot_inspection`                | `dea-cinnamon-lot-inspection--dea-review` (Step 5, lot inspection)           | Inspect the lots against their declared product form and grade                                                     |
| `dea_quality_inspection`            | `dea-cinnamon-inspection--dea-inspection` (Step 6, the decision)             | Decide on the certificate: approve (which generates the certificate number and document) or return it with remarks |

The YAML's `services` list registers `tnsw` for storage and the workflows'
`notify_decision` callbacks (`POST /api/v1/callbacks/{callbackToken}`).

## Run with Docker Compose

`make dev` and `make preview` start DEA with the rest of the stack. It adds:

| Service      | What it does                                                                                   |
| ------------ | ---------------------------------------------------------------------------------------------- |
| `dea-init`   | One-shot: creates `dea_db` and the `dea` Temporal namespace if missing, then migrates `dea_db` |
| `dea-api`    | The backend in agency mode, on <http://localhost:8084>                                         |
| `dea-portal` | The officer portal, on <http://localhost:5177>                                                 |

`dea-api` and `dea-portal` run the built images even under `make dev` (no hot
reload); rebuild them after a change with
`docker compose up -d --build dea-api dea-portal`.

TNSW in compose reaches it at `host.docker.internal:8084`, through the `dea` entry
its `config.docker.yaml` services list already has. To change a setting, edit `config.docker.yaml`
and restart `dea-api`. `dea-api` loads its artifacts from a `one-trade-artifacts`
clone next to this repo (`../one-trade-artifacts/dea`); set
`DEA_ARTIFACT_LOCAL_ROOT` in `.env` to use another clone's `dea` dir.

## Run natively

With the shared stack up (`docker compose up db thunderid temporal`):

```sh
# Once: DEA's own database and Temporal namespace
docker compose run --rm dea-init

set -a; . configs/agency/dea/dea.env; set +a
go run ./cmd/server
```

TNSW reaches it through its own `configs/config.yaml` services entry `dea`
(`http://localhost:8084`).

It loads its artifacts from a `one-trade-artifacts` clone next to this repo
(`../one-trade-artifacts/dea`); change `artifactLoader.local.root` in
`config.yaml` to use another clone.

For the officer UI, run the trader-app with the values in `portal-config.js`.

## IdP

[`idp/bootstrap/20-agency-dea.yaml`](../../../idp/bootstrap/20-agency-dea.yaml)
creates DEA for this deployment, on the `DEA API` resource server
(`https://api.dea.nsw-agency.local`, `authn.audience` in `config.yaml`):

| Caller                            | Client               | Grant                                                                                                                    |
| --------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Officer `dea_officer`             | `OGA_PORTAL_APP_DEA` | `DEA Officer` role (via `DEA Officers`): `consignment:read`, `task:*`, `profile:read`, `storage:*`                       |
| Admin `dea_admin`                 | `OGA_PORTAL_APP_DEA` | `DEA Admin` role (via `DEA Admins`): `consignment:adminread`/`adminwrite`, `profile:read`                                |
| TNSW injecting and replying       | `NSW_TO_DEA`         | `NswToDeaM2M` role: `workflow:inject`, and `task:write` to reply on DEA's parked steps, which its catalog maps `tnsw` to |
| DEA decision callback and storage | `DEA_TO_NSW`         | `AGENCY_TO_TNSW` role: `task:write` and `storage:read`/`write` on TNSW                                                   |

`DEA_TO_NSW` and the roles that grant it the NSW API are in TNSW's OU, in
[`idp/bootstrap/15-tnsw-agency-clients.yaml`](../../../idp/bootstrap/15-tnsw-agency-clients.yaml).

TNSW's `config.yaml` services entry `dea` requests `workflow:inject` and `task:write` with
`resource=https://api.dea.nsw-agency.local` (see `configs/config*.example.yaml`).
The portal's origin, <http://localhost:5177>, is in the IdP's CORS origins in
[`idp/bootstrap/10-nsw-platform.yaml`](../../../idp/bootstrap/10-nsw-platform.yaml).
`docker compose up` imports the DEA documents into an existing IdP. If the import fails,
recreate the IdP volumes (`docker compose down` and remove the `thunderid-*` volumes; see
[idp/README.md](../../../idp/README.md#changing-resources)).
