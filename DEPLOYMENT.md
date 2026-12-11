# Render and MongoDB Atlas deployment

## Database safety and migration

Local development uses `mongodb://127.0.0.1:27017/opd_care_db`. The local `.env` is ignored by Git and must keep that local URI. The verified pre-migration snapshot is in the current Windows user's temporary directory as `opd_care_db-backup-20261211-130218.json`.

The Atlas destination database is `test`. The local source was inspected before migration:

| Collection | Local documents |
| --- | ---: |
| `doctors` | 18 (16 published, 2 hidden) |
| `clinics` | 16 |
| `contactinquiries` | 1 |
| `users` | 0 |
| `appointments` | 0 |
| `tokens` | 0 |
| `tokensequences` | 0 |

To copy the source database, set `ATLAS_MONGODB_URI` in the shell for one command only. Do not commit it, add it to either frontend environment file, or put it in a shared log. In PowerShell, from `backend`:

```powershell
$env:ATLAS_MONGODB_URI = Read-Host "Paste the MongoDB Atlas connection string"
$env:LOCAL_DB_NAME = "opd_care_db"
$env:ATLAS_DB_NAME = "test"
npm run build
npm run migrate:atlas
Remove-Item Env:ATLAS_MONGODB_URI
Remove-Item Env:LOCAL_DB_NAME
Remove-Item Env:ATLAS_DB_NAME
```

The migration connects to local source database `opd_care_db` read-only, targets Atlas database `test`, retains ObjectIds, refuses conflicting destination records, inserts only missing records, and prints per-collection source/destination counts with exact document comparison results. It does not drop collections or modify local records. Before running it, add the migration computer's current public IP to Atlas Network Access; remove that entry after the copy if it is no longer needed.

## Deploy services

The root `render.yaml` defines the backend web service and frontend static site. The frontend is Next.js 16, configured for static export to `frontend/out`. Doctor profile routes are generated from the backend's published doctor API during the frontend build, so deploy and verify the backend and Atlas migration before building the static site. If Render starts both Blueprint deployments at once, retry the frontend deploy after the backend is healthy.

1. Connect this repository to Render and create the services from the root Blueprint. The Blueprint links `CORS_ORIGIN` to the frontend URL and `NEXT_PUBLIC_API_BASE_URL` to the backend URL automatically.
2. On the backend, set `MONGODB_URI` to the Atlas URI and keep `MONGODB_DB_NAME=test`. Set `NODE_ENV=production` and a random `JWT_SECRET` of at least 32 characters. The Atlas URI is backend-only.
3. In Atlas Network Access, allow the backend's outbound IP range using the supported Render egress addresses for the selected service/region. Avoid `0.0.0.0/0` when a narrower supported rule is available.
4. Verify `https://<backend-host>/api/health` and `https://<backend-host>/api/doctors?page=1&limit=100`. The API should return the 16 published doctors from the local catalog.
5. Wait for the backend health check to pass, then deploy/retry the frontend static site. Its Blueprint reference provides `NEXT_PUBLIC_API_BASE_URL`; the backend must be reachable during the build because Next.js generates the published doctor profile paths from that API.
6. Verify doctor search, profiles, booking, contact, login/admin, and token tracking against the deployed services.

Render service URLs, Atlas credentials/network access, and account-level deploy actions are not stored in this repository. Do not treat this configuration as a completed deployment until the live health and API checks pass.
