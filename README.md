# Syamz Garage frontend

React 19 and TypeScript UI built with Vite. It connects either to the independent Django API or to the local Rust mock service.

## Local synthetic demo

Requirements: Node.js 22.12 or newer and the Rust toolchain.

1. Copy `.env.development.example` to `.env.development`.
2. Start the mock API from the backend folder: `cargo run --manifest-path ..\syamz-garage-backend\rust-api\Cargo.toml`.
3. Install dependencies with `npm install`.
4. Start Vite with `npm run dev` and open `http://127.0.0.1:5173`.

The Rust service binds only to loopback, stores fixtures in memory, and is not a bot defense or production API. A production build refuses `VITE_SYAMZ_API_MODE=mock`. Frontend environment variables use the `VITE_SYAMZ_` prefix to prevent accidental inheritance from unrelated projects.

## Connect to Django locally

Copy `.env.example` to `.env.development`, start Django at `127.0.0.1:8000`, then start Vite. The backend CORS and CSRF origin lists are limited to the local Vite origins in development.

For production, use `.env.production.example` and serve the frontend and API under the same site with `/api/v1`, `/account/`, and `/admin/` routed to Django. Set the exact allowed host and origin values in the backend environment. No deployment provider, domain, or credentials are configured in this repository.
