# PRPilot AI frontend

Responsive React + TypeScript dashboard for the PRPilot FastAPI backend. The UI uses Tailwind CSS v4 tooling, React Router, Lucide icons, Recharts, and Axios.

## Run locally

1. Start the FastAPI backend at `http://localhost:8000`.
2. From this directory, install dependencies with `npm install`.
3. Run `npm run dev`.

The Vite development server proxies `/api` requests to `http://localhost:8000` by default, so local browser requests do not require backend CORS configuration. Copy `.env.example` to `.env.local` to customize `VITE_API_BASE_URL`. When set, Axios sends requests directly to that URL; a remotely hosted backend must allow the frontend origin through CORS.

## Backend integration

The frontend reads the backend's actual response fields from:

- `GET /api/v1/dashboard`
- `GET /api/v1/dashboard/recent-pulls`
- `GET /api/v1/dashboard/pulls/{pull_number}`
- `GET /api/v1/github/pulls`
- `GET /api/v1/github/pulls/{pull_number}/files`
- `POST /api/v1/github/pulls/{pull_number}/review`
- `GET /api/v1/github/pulls/{pull_number}/security-scan`

The standalone security scan is `GET` in the current backend (not `POST`) and does not persist results. The combined review endpoint runs and saves both AI review and Bandit results. Dashboard activity is derived from the latest records returned by the backend; the API does not provide a time series or Critical severity counts.

The backend has no endpoints for changing repository or application settings, so the Settings page reports the active connection as read-only. The GitHub repository is configured in the backend.
