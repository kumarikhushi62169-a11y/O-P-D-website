# Deployment

## Services

- Frontend: deploy the `frontend` directory to Vercel and set `NEXT_PUBLIC_API_BASE_URL=https://o-p-d-website-1.onrender.com` in the Vercel project environment if Render's dashboard confirms that is the service URL.
- Backend: deploy the root `render.yaml` Blueprint or the `backend` directory to Render. Set the backend `MONGODB_URI` to the Atlas connection string and the database name required by the project. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` as private Render environment variables; the first deployment hashes the password and creates the admin account if none exists. Later starts leave the account unchanged.

Set `CORS_ORIGIN` to the exact Vercel production origin `https://opd-booking-frontend.vercel.app` (and only explicitly approved preview origins, comma-separated). Confirm this is still the project's production domain in Vercel. Set the initial admin email and password supplied by the project owner in Render; do not add them to source control or any `NEXT_PUBLIC_*` variable. The admin seed refuses to create a second administrator or overwrite an existing account. For local setup, use private values in `backend/.env` and run `npm run create:admin` from `backend`.

Keep secrets in the Vercel and Render environment settings. Never commit `.env` files or put the Atlas URI in frontend configuration. The frontend calls the backend through its same-origin API proxy, which forwards HTTP-only authentication cookies.

### Vercel API proxy and cookies

The Next.js proxy forwards API requests to `NEXT_PUBLIC_API_BASE_URL` and relays `Set-Cookie` upstream. In production it must run on HTTPS:

1. Set `NEXT_PUBLIC_API_BASE_URL` to the exact Render HTTPS origin, for example `https://o-p-d-website-1.onrender.com`.
2. Redeploy Vercel after changing the environment variable.
3. Ensure Render `CORS_ORIGIN` contains the exact Vercel HTTPS origin used for browser requests.
4. Render must set `NODE_ENV=production`; the backend emits `Secure` and `SameSite=None` cookies. The Vercel proxy presents those cookies to the browser under the Vercel HTTPS origin.
5. Test login in a private window and inspect the response for `mkite_token`; do not copy or publish the cookie value.

The architecture remains Vercel frontend + Render Node backend + Atlas. Do not configure the frontend project to proxy the backend into a Vercel serverless backend or deploy Express on Vercel.

Check the backend at `/api/health`. It should report that MongoDB is connected.
