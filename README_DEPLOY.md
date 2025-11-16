Deployment instructions and artifacts
===============================

Assumptions I made
- You want the frontend (Vite + React app in the repository root) deployed as a static site.
- The backend lives in `server/` and can be deployed separately (Render, Railway, Fly, etc.).
- You will connect your GitHub repository to the hosting provider, or run the provider's CLI locally.

What I changed
- Added `vercel.json` to make Vercel static deployment explicit.
- Added a `start` script in `server/package.json` so hosts (Render) can run the built server: `node dist/index.js`.

Recommended free deployment plan (what I can complete for you):
1) Frontend (recommended): Deploy to Vercel (free tier)
   - Connect your GitHub repo to Vercel and deploy the default branch.
   - Vercel will run `npm install` and `npm run build` (we set `buildCommand` and `outputDirectory` in `vercel.json`).

2) Backend (optional): Deploy to Render (free web service) or Railway
   - Build step: `npm run build` in `server/` (uses `tsc` to compile into `server/dist`).
   - Start command: `npm start` (added by me).

Files added/changed
- `vercel.json` — Vercel config for static-build (points to `dist`)
- `server/package.json` — (scripts) added `start` to allow services to run the compiled server.

How you can finish the deployment (step-by-step)

Option A — Deploy frontend to Vercel (recommended, simplest):
1. Commit and push these changes to your repo (main branch):

   git add vercel.json server/package.json README_DEPLOY.md; git commit -m "Prepare for Vercel + add server start script"; git push

2. Go to https://vercel.com, sign in with GitHub, and "New Project" → import your repository.
3. Use the default settings; Vercel should detect the project as a Vite app. If prompted, set:
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Deploy. Vercel will give you a URL (example: `https://your-project.vercel.app`).

Option B — Deploy backend to Render (if you need the Node server running continuously):
1. Create a new Web Service on https://render.com (free tier available).
2. Connect your GitHub repo and choose the `server/` directory as the root for the service.
3. Set build command: `npm install && npm run build` and start command: `npm start`.
4. Provide any environment variables (e.g., MONGO_URI, OPENAI_KEY) in Render's dashboard.

Notes and next steps I can do for you
- I cannot push to your GitHub or connect to your Vercel/Render account without credentials or you granting access.
- I can:
  - Run a local `npm run build` here to verify the frontend builds (this will install dependencies and may take time). Say "run build" and I'll run it.
  - Create a GitHub Actions workflow to auto-deploy to Render or Vercel if you prefer deploying from CI.
  - Prepare a small `Dockerfile` instead, if you prefer deploying everywhere via Docker.

If you'd like me to continue and run the frontend build locally to verify (I will run `npm install` then `npm run build`), reply "run build now". If you'd rather I prepare Render/GitHub Action files, say which host and I'll add them.
