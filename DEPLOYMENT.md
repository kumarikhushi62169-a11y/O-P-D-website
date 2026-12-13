# Render and MongoDB Atlas deployment

## Database safety and migration

The original local database `opd_care_db` was copied to Atlas database `test`, verified collection by collection, then dropped at the user's request. A pre-migration backup is at `C:\Users\lenovo\AppData\Local\Temp\opd_care_db-backup-20261211-130218.json`. Local backend development now connects to Atlas using the ignored `backend/.env` file.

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

The following one-time migration script documents how the original copy was performed. The local source database has since been dropped, so restore the backup before rerunning it. Never commit the Atlas URI, add it to a frontend environment file, or put it in a shared log.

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

The root `render.yaml` defines the backend and Next.js frontend as Node web services. The public doctor directory, homepage doctor suggestions/city choices, and profile details are bundled from `frontend/src/data/doctors.json`; refresh this snapshot from the published Atlas-backed API and redeploy the frontend when doctor records change. Booking, live queue, token, contact, and account actions continue through the frontend `/api/*` proxy to the backend. The proxy keeps browser requests same-origin while preserving the backend integrations.

1. Keep the two existing Render services. Set the environment values below in each service's Render dashboard; do not create replacement services from the Blueprint.
2. On the backend, set `MONGODB_URI` to the Atlas URI and keep `MONGODB_DB_NAME=test`. Set `NODE_ENV=production`, `CORS_ORIGIN=https://o-p-d-website-4.onrender.com,https://opd-booking-frontend.vercel.app`, and a random `JWT_SECRET` of at least 32 characters. If Vercel shows a different production domain in Project Settings → Domains, use that exact origin in `CORS_ORIGIN` instead. The Atlas URI is backend-only.
3. In Atlas Network Access, allow the backend's outbound IP range using the supported Render egress addresses for the selected service/region. Avoid `0.0.0.0/0` when a narrower supported rule is available.
4. Verify `https://<backend-host>/api/health` and `https://<backend-host>/api/doctors?page=1&limit=100`. The API should return the 16 published doctors from the local catalog.
5. Set `NEXT_PUBLIC_API_BASE_URL=https://o-p-d-website-2.onrender.com` in Vercel (and in the existing Render frontend if it remains deployed) before building. The frontend also defaults to this Render API URL in production when the variable is absent. After deployment, verify doctor search, profiles, booking, contact, login/admin, and token tracking against the deployed services.

Render service URLs, Atlas credentials/network access, and account-level deploy actions are not stored in this repository. Do not treat this configuration as a completed deployment until the live health and API checks pass.
