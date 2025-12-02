# Deployment Guide

This guide covers various deployment options for BugHunter.

## Quick Deploy Options

### Railway

1. Connect your GitHub repository to Railway
2. Railway will auto-detect Node.js
3. Set environment variables if needed:
   - `PORT` (Railway sets this automatically)
   - `CORS_ORIGIN` (optional)
4. Deploy!

### Render

1. Create a new Web Service on Render
2. Connect your GitHub repository
3. Build command: `npm ci`
4. Start command: `npm start`
5. Set environment variables as needed

### Vercel

1. Install Vercel CLI: `npm i -g vercel`
2. Run `vercel` in the project directory
3. Follow the prompts
4. **Note:** Vercel is serverless. You may need to use Vercel Serverless Functions or deploy to a different platform that supports long-running Node.js processes.

### DigitalOcean App Platform

1. Connect your GitHub repository
2. Select Node.js as the runtime
3. Build command: `npm ci`
4. Start command: `npm start`
5. Deploy!

## VPS Deployment (Ubuntu/Debian)

### Prerequisites

- Ubuntu 20.04+ or Debian 11+
- Node.js 18+ installed
- Nginx (for reverse proxy)

### Steps

1. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/bughunter.git
   cd bughunter
   ```

2. **Install dependencies:**
   ```bash
   npm ci --production
   ```

3. **Set up PM2:**
   ```bash
   npm install -g pm2
   pm2 start server/index.js --name bughunter
   pm2 save
   pm2 startup
   ```

4. **Configure Nginx reverse proxy:**
   Create `/etc/nginx/sites-available/bughunter`:
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;

       location / {
           proxy_pass http://localhost:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```
   Enable it:
   ```bash
   sudo ln -s /etc/nginx/sites-available/bughunter /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

5. **Set up SSL with Let's Encrypt:**
   ```bash
   sudo apt install certbot python3-certbot-nginx
   sudo certbot --nginx -d your-domain.com
   ```

6. **Backup data directory:**
   Set up a cron job to backup the `data/` directory:
   ```bash
   # Add to crontab: crontab -e
   0 2 * * * tar -czf /backup/bughunter-$(date +\%Y\%m\%d).tar.gz /path/to/bughunter/data/
   ```

## Docker Deployment

Create a `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --production

COPY . .

EXPOSE 3000

CMD ["node", "server/index.js"]
```

Build and run:
```bash
docker build -t bughunter .
docker run -d -p 3000:3000 -v $(pwd)/data:/app/data bughunter
```

Or use `docker-compose.yml`:
```yaml
version: '3.8'
services:
  bughunter:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
    environment:
      - PORT=3000
    restart: unless-stopped
```

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `CORS_ORIGIN` | Comma-separated allowed origins | `*` (all) |

## Monitoring

### PM2 Monitoring

```bash
pm2 monit
pm2 logs bughunter
```

### Health Check Endpoint

Add to `server/index.js`:
```javascript
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});
```

## Troubleshooting

### Port Already in Use

Change the port:
```bash
PORT=8080 npm start
```

### Data Not Persisting

Ensure the `data/` directory exists and is writable:
```bash
mkdir -p data
chmod 755 data
```

### CORS Issues

Set the `CORS_ORIGIN` environment variable:
```bash
CORS_ORIGIN=https://yourdomain.com npm start
```

