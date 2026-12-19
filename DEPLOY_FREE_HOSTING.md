# Tayyar Free Hosting Deployment Guide

## 1. Database (MongoDB Atlas M0 Free — Already Active)
- Rotate the DB user password in **MongoDB Atlas -> Database Access** before going live.
- Ensure **Network Access** includes `0.0.0.0/0` so Render/Koyeb dynamic IPs can connect.

## 2. Backend (`tayyar-backend`) on Render.com Free Tier
1. Push your repository to GitHub (make sure `.env` is ignored; only `.env.example` and `render.yaml` are tracked).
2. In **Render Dashboard -> New -> Blueprint**, select this GitHub repo (`render.yaml` auto-configures Docker build in Frankfurt next to Atlas).
3. Enter your `MONGODB_URI` when prompted and click **Apply**.
4. Copy your live URL, e.g. `https://tayyar-backend.onrender.com`.
5. Optional: Add a free **UptimeRobot** HTTP monitor every 5 minutes on `https://tayyar-backend.onrender.com/health` so the free instance stays awake.

## 3. Web & Admin Portals on Vercel Free Tier
Create 3 Vercel projects from the same GitHub repo, setting **Root Directory** for each:

1. **`tayyar-web`** (Customer Web Storefront)
   - `NEXT_PUBLIC_SERVER_URL=https://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_WS_SERVER_URL=wss://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_REST_URL=https://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_VENDOR_MODE=multi`
   - `NEXT_PUBLIC_SINGLE_VENDOR_ENABLED=true`
   - `NEXT_PUBLIC_SINGLE_VENDOR_SERVER_URL=https://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_SINGLE_VENDOR_WS_SERVER_URL=wss://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_SINGLE_VENDOR_REST_URL=https://tayyar-backend.onrender.com/`

2. **`tayyar-admin`** (Multi-Vendor Admin)
   - `NEXT_PUBLIC_SERVER_URL=https://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_WS_SERVER_URL=wss://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_WEB_URL=https://<your-web>.vercel.app`
   - `NEXT_PUBLIC_SINGLE_VENDOR_ADMIN_URL=https://<your-sv-admin>.vercel.app`
   - `NEXT_PUBLIC_MEDIA_HOSTNAME=tayyar-backend.onrender.com`
   - `NEXT_PUBLIC_DIRECT_IMAGE_HOSTS=tayyar-backend.onrender.com,res.cloudinary.com`
   - `NEXT_PUBLIC_ENCRYPTION_KEY=<32-byte-base64-key>`

3. **`tayyar-singlevendor-admin`** (Single-Vendor Admin)
   - `NEXT_PUBLIC_SERVER_URL=https://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_WS_SERVER_URL=wss://tayyar-backend.onrender.com/`
   - `NEXT_PUBLIC_SINGLE_VENDOR_WEB_URL=https://<your-web>.vercel.app`
   - `NEXT_PUBLIC_MULTIVENDOR_ADMIN_URL=https://<your-admin>.vercel.app`

4. Lock down `CORS_ORIGINS` in Render to your 3 Vercel URLs separated by commas (`https://a.vercel.app,https://b.vercel.app,https://c.vercel.app`).

## 4. Mobile Apps (`tayyar-app`, `tayyar-rider`, `tayyar-store`)
- Update each app's `.env` `EXPO_PUBLIC_GRAPHQL_URL` and `EXPO_PUBLIC_WS_GRAPHQL_URL` to `https://tayyar-backend.onrender.com/graphql` and `wss://tayyar-backend.onrender.com/graphql`.
- Build free installable Android APKs via Expo EAS:
~~~bash
npx eas-cli build -p android --profile preview
~~~