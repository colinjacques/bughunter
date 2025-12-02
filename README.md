# BugHunter

BugHunter is a lightweight, gamified QA web app. Import up to ~2000 URLs from CSV, let testers grab a random page, follow a checklist, submit bugs, and climb the leaderboard with points.

## Features

- Dark-mode UI focused on usability and excitement
- CSV import (`url,title`) for large URL lists
- One-click “Get a URL” opens the page in a new tab
- Step-by-step QA checklist:
  - Check links (with a bookmarklet to highlight links on any page)
  - Check content staleness
  - Check layout/formatting/media
- Bug submissions with severity-based points
- Live leaderboard

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```
2. Run the server:
   ```bash
   npm run dev
   ```
3. Open `http://localhost:3000`.

## Admin

- Admin UI: `http://localhost:3000/admin`
  - Import URLs from CSV
  - View all submitted bugs (export CSV)
  - See URLs overview, including last audited time and bug counts

### CSV format

- Expected columns: `user,url` (header optional)
- If `user` is empty, the URL is unassigned and can be shown to any user.
- If `user` is present (e.g., `nate`), the URL is reserved and will only be offered to that user.

## CSV Format

Provide a simple CSV:

```
url,title
https://example.com,Homepage
https://example.com/pricing,Pricing
```

Header is optional; the app accepts `url,title` or just `url` per row.

## Bookmarklet

Drag the “BugHunter: Highlight Links” button into your bookmarks bar. When you’re on any page, click it to outline links visually. Due to browser cross-origin restrictions, the app cannot automatically validate external links from another domain. The bookmarklet is a visual assistant to speed up manual checking.

## API Overview

- `POST /api/users/login` body: `{ username }`
- `GET /api/leaderboard`
- `POST /api/urls/import` body: `{ urls: [{ url, title? }] }`
- `GET /api/urls/random`
- `POST /api/bugs` body: `{ urlId?, url, username, category, description, severity }`

Data is stored in JSON files under `data/` for simplicity (no external DB required).

## Points

Severity → points:
- low → 5
- medium → 10
- high → 20

## Deployment

### Environment Variables

- `PORT` - Server port (default: 3000)
- `CORS_ORIGIN` - Comma-separated list of allowed CORS origins (optional, defaults to all origins)

### Production Setup

1. **Install dependencies:**
   ```bash
   npm ci --production
   ```

2. **Start the server:**
   ```bash
   npm start
   ```

3. **Using PM2 (recommended):**
   ```bash
   npm install -g pm2
   pm2 start server/index.js --name bughunter
   pm2 save
   pm2 startup
   ```

4. **Using systemd:**
   Create `/etc/systemd/system/bughunter.service`:
   ```ini
   [Unit]
   Description=BugHunter QA App
   After=network.target

   [Service]
   Type=simple
   User=www-data
   WorkingDirectory=/path/to/bughunter
   Environment="PORT=3000"
   ExecStart=/usr/bin/node server/index.js
   Restart=always

   [Install]
   WantedBy=multi-user.target
   ```
   Then:
   ```bash
   sudo systemctl enable bughunter
   sudo systemctl start bughunter
   ```

### GitHub Actions

This repository includes GitHub Actions workflows for CI/CD:

- **CI Workflow** (`.github/workflows/ci.yml`): Runs on pull requests and pushes to verify the app builds and starts correctly
- **Deploy Workflow** (`.github/workflows/deploy.yml`): Automatically deploys to template.rossvideo.com (132.148.77.75) on push to main/master

**Deployment Configuration:**

The app is configured to deploy to:
- **Server:** template.rossvideo.com (132.148.77.75)
- **Setup:** Same as template maker project

To configure deployment, add these secrets in your GitHub repository settings (Settings → Secrets and variables → Actions):
- `DEPLOY_USER` - SSH username for the server
- `DEPLOY_PATH` - Full path to deployment directory (e.g., `/var/www/bughunter`)
- `DEPLOY_KEY` - SSH private key for authentication (the private key that matches the public key on the server)

**Note:** `DEPLOY_HOST` defaults to `132.148.77.75` but can be overridden via secrets if needed.

**Manual Deployment:**

You can also deploy manually using the included script:
```bash
DEPLOY_PATH=/var/www/bughunter ./deploy.sh
```

### Data Persistence

The app stores data in JSON files in the `data/` directory:
- `data/users.json` - User accounts and points
- `data/urls.json` - URL list and audit status
- `data/bugs.json` - Bug reports

**Important:** Ensure the `data/` directory is writable and backed up regularly. For production, consider:
- Regular backups of the `data/` directory
- Using a process manager (PM2, systemd) to ensure the app restarts on failure
- Monitoring disk space (JSON files can grow over time)

## Notes

- This app is intended for small teams and simple workflows. It stores data in JSON files, which is not suited for high-concurrency environments.
- If you need SSO, richer workflows, or automated link checking across domains, consider extending the server or using a browser extension/service with elevated permissions.
- For production deployments, consider adding rate limiting, authentication, and database migration to a proper database system if you expect high traffic.

