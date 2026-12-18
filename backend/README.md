# MKite API

The API stores the current website's patient accounts, doctor directory, clinics, appointments, OPD tokens, and contact inquiries in MongoDB. Existing public doctor cards are copied from the current frontend catalog by the idempotent `seed:catalog` command; it does not create patient accounts or test users.

## Local setup

From `opd-booking-system\backend` in PowerShell:

```powershell
Copy-Item .env.example .env
$secret = node -e "process.stdout.write(require('crypto').randomBytes(48).toString('hex'))"
(Get-Content .env) -replace '^JWT_SECRET=.*$', "JWT_SECRET=$secret" | Set-Content .env
npm run dev
```

MongoDB must be running locally. The development URI defaults to `mongodb://127.0.0.1:27017/opd_care_db`; `MONGODB_URI` in `.env` overrides it.

In another PowerShell window, from `opd-booking-system\frontend`:

```powershell
Copy-Item .env.example .env.local
npm run dev
```

Then seed the doctor and clinic cards already present in the website, from `opd-booking-system\backend`:

```powershell
npm run seed:catalog
```

The seed is idempotent and only inserts missing catalog records. It never creates patient records. Newly registered doctors are stored as pending and are not published in search results until an authenticated administrator publishes their listing from `/admin/dashboard`.

## Current API

- `GET /api/health`
- `POST /api/auth/register/patient`
- `POST /api/auth/register/doctor`
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/doctors?q=&city=&specialty=&availability=available&minFee=&maxFee=`
- `GET /api/doctors/:doctorId` (profile and public daily queue summary)
- `GET /api/doctors/specialties`
- `POST /api/admin/doctors`, `PATCH /api/admin/doctors/:id` (admin-only doctor profile and OPD schedule editing)
- `GET /api/clinics`, `GET /api/clinics/cities`
- `POST /api/appointments`
- `POST /api/appointments/:bookingReference/cancel`
- `GET /api/tokens/:bookingReference`
- `PATCH /api/tokens/:bookingReference/status` (signed-in doctor account only; `serving` or `completed`)
- `POST /api/contact` (validates and stores a contact inquiry; no public read endpoint)
- `GET /api/contact?page=1&limit=20&status=all|new|resolved` (admin only)
- `PATCH /api/contact/:inquiryId/status` (admin only; `new` or `resolved`)
- Socket.IO events: clients emit `token:join` for private booking tracking or `doctor:join` with the published doctor and clinic IDs for the public serving-token display. Updates are scoped to the matching doctor/clinic room. Tracking also polls every 15 seconds as a fallback.

Account passwords are bcrypt-hashed. Login uses an HTTP-only cookie; the JWT secret is required and must be generated locally. Booking references are random and are required to view or cancel a token. Patient booking details are only returned to the appointment-creation response where needed and are not included in public queue tracking.

The doctor-directory profile links open the matching database-backed profile. The admin Doctor editor can maintain qualification, years of experience, doctor-specific competencies, working weekdays (0=Sunday through 6=Saturday), and one or more `HH:mm-HH:mm` OPD sessions. These fields are optional for older doctor records; a missing schedule is reported as unavailable rather than inferred from legacy timings or the `isOpen` flag. OPD status uses Asia/Kolkata time, and the public serving-token room exposes only the token number and status. Patients track their own token using the unguessable booking reference rather than a phone-number lookup.

The current website does not have payment, review submission, notifications, or a six-step doctor-profile form. Accordingly, those collections and management endpoints are not created. Doctor specialties are derived from published doctor records rather than stored in a separate collection. Contact inquiries are stored in the `contactinquiries` collection and can only be viewed by an authenticated admin.

## Admin contact inbox

Set `ADMIN_EMAIL`, `ADMIN_MOBILE`, and a unique `ADMIN_PASSWORD` (12-72 characters) in the backend `.env` file. Do not use the example values or share the password. From `opd-booking-system\backend`, create the admin account:

```powershell
npm run create:admin
```

Open `http://localhost:3000/admin/login` and sign in with that email and password. The private inbox at `/admin/inquiries` lists submissions and lets admins mark them resolved or reopen them. Admin access is never available through public registration.

## Production settings

Set these on the backend host only:

- `NODE_ENV=production`
- `PORT`
- `MONGODB_URI` (MongoDB Atlas connection string)
- `JWT_SECRET` (random secret, at least 32 characters)
- `JWT_EXPIRES_IN_SECONDS`
- `CORS_ORIGIN` (comma-separated exact frontend origins)

Set `NEXT_PUBLIC_API_BASE_URL` to the deployed backend's HTTPS origin in the Vercel frontend project. Never set MongoDB credentials or the JWT secret in Vercel's frontend environment. No production settings or deployments are changed by this project work.

## MongoDB Compass

Connect Compass to `mongodb://127.0.0.1:27017`. After starting the API and running `npm run seed:catalog`, refresh the database list and open `opd_care_db`. Contact submissions appear in `contactinquiries`; the API creates other collections as records are written.
