# Tools URL By Panz

Neon-green responsive media utility starter. Includes a static frontend and a small Node.js backend for direct video files hosted on domains you control or are authorized to use.

## Important hosting note

**GitHub Pages only hosts static files. It cannot run `server.js`.** This project therefore uses:
- GitHub repository for source control.
- GitHub Pages for the frontend only (optional).
- A separate Node.js host for the API/backend.

The frontend and backend should be served from the same origin in production, or configure a reverse proxy so `/api/*` reaches the Node service. If using separate domains, update the API base URL in `public/app.js` and configure CORS deliberately.

## Run locally

Requires Node.js 20+.

```bash
npm install
cp .env.example .env
# Edit .env and set MEDIA_HOST_ALLOWLIST to a domain you own/are authorized to serve media from.
npm start
```

Open http://localhost:3000

## Deploy

1. Create a GitHub repository named `tools-url-by-panz`.
2. Upload/push all project files.
3. Deploy the repository to a Node.js hosting service (Render, Railway, Fly.io, or another provider that supports Node 20).
4. Set environment variables:
   - `MEDIA_HOST_ALLOWLIST`: comma-separated hostnames you control or have permission to use.
   - `MAX_DOWNLOAD_MB`: maximum file size (default 100).
   - `PORT`: normally supplied by the host.
5. Keep the frontend and API on one origin, or set up a reverse proxy for `/api`.
6. Add a health check for `/api/health`.

## GitHub Pages

GitHub Pages can publish the contents of `public/`, but the API calls will not work unless you also deploy the backend and configure the API origin in `public/app.js`. For the simplest production setup, deploy the whole app on a Node.js host and use GitHub as the code repository.

## Supported source policy

- Direct HTTPS video files are supported only from hosts listed in `MEDIA_HOST_ALLOWLIST`.
- YouTube, TikTok, Instagram, Facebook, X and other social-platform URLs are detected but not scraped or downloaded by this starter. Use official platform features/APIs and required account authorization.
- The watermark selector is a preference label only. It does not remove existing watermarks, bypass DRM, or override creator permissions.
- Only download content you own or are authorized to download.

## Security notes

The backend rejects non-HTTPS URLs, private/local-looking hostnames, unapproved domains, redirects, non-video content, and oversized files. Keep the allowlist narrow. For a public production service, add authentication, stronger DNS/IP egress protections, logging/abuse monitoring, and storage/CDN delivery rather than using this simple streaming proxy for high traffic.
