# Deployment

## Services

- Frontend: deploy the `frontend` directory to Vercel and set `NEXT_PUBLIC_API_BASE_URL=https://o-p-d-website-1.onrender.com` in the Vercel project environment.
- Backend: deploy the root `render.yaml` Blueprint to Render. Set the backend `MONGODB_URI` to the Atlas connection string and keep `MONGODB_DB_NAME=test`.

Keep secrets in the Vercel and Render environment settings. Never commit `.env` files or put the Atlas URI in frontend configuration.

Check the backend at `/api/health`. It should report that MongoDB is connected.
