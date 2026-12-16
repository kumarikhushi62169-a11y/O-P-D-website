# MKite API

The API stores the public doctor directory, clinics, appointments, OPD tokens, and contact inquiries in MongoDB. The website does not provide user accounts, login, doctor account registration, or an admin inbox.

## Local setup

From `opd-booking-system\backend` in PowerShell:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

MongoDB must be running locally. The development URI defaults to `mongodb://127.0.0.1:27017/opd_care_db`; `MONGODB_URI` in `.env` overrides it.

In another PowerShell window, from `opd-booking-system\frontend`:

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Seed the doctor and clinic cards already present on the website from the backend directory:

```powershell
npm run seed:catalog
```

The seed is idempotent and only inserts or updates public catalog data.

## Public API

- `GET /api/health`
- `GET /api/doctors?q=&city=&specialty=&availability=available&minFee=&maxFee=`
- `GET /api/doctors/:doctorId`
- `GET /api/doctors/specialties`
- `GET /api/clinics`, `GET /api/clinics/cities`
- `POST /api/appointments`
- `POST /api/appointments/:bookingReference/cancel`
- `GET /api/tokens/:bookingReference`
- `POST /api/contact`
- Socket.IO: clients emit `token:join`; the API broadcasts `token:update` for that booking reference.

Bookings use a generated booking reference for tracking or cancellation. Contact submissions are stored in `contactinquiries`; there is no website inbox endpoint.

## Production settings

Set these on the backend host:

- `NODE_ENV=production`
- `PORT`
- `MONGODB_URI`
- `MONGODB_DB_NAME`
- `CORS_ORIGIN` (comma-separated exact frontend origins)

Set `NEXT_PUBLIC_API_BASE_URL` to the backend HTTPS origin in the frontend host. Never put MongoDB credentials in frontend configuration.

## MongoDB collections

The API uses `appointments`, `clinics`, `contactinquiries`, `doctors`, `tokens`, and `tokensequences`. It no longer creates or reads the `users` collection. The Atlas migration skips `users` and strips account references from doctor and appointment records.

To remove existing account data from the database configured in `.env`, build the backend and run `npm run remove:account-data`. This drops only `users`, removes doctor and appointment account-reference fields, and leaves booking, clinic, doctor, and contact-submission records intact.
