# OPD Care

OPD Care contains a Next.js frontend in `frontend` and an Express/TypeScript API in `backend`. Form submissions and booking data are stored by the API in MongoDB Atlas.

See [DEPLOYMENT.md](DEPLOYMENT.md) for the Vercel and Render configuration. The root `render.yaml` defines the backend service; deploy the frontend directory to Vercel.

Do not commit `.env` files, passwords, or database connection strings.
