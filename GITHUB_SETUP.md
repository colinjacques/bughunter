# GitHub Setup Guide

## Quick Setup Checklist

- [x] `.gitignore` created (excludes node_modules, data files)
- [x] GitHub Actions workflows configured
- [x] Deployment script created
- [x] README updated with deployment info

## Repository Setup

1. **Initialize Git (if not already done):**
   ```bash
   git init
   git add .
   git commit -m "Initial commit - BugHunter ready for deployment"
   ```

2. **Create GitHub Repository:**
   - Go to GitHub and create a new repository
   - Don't initialize with README (you already have one)
   - Copy the repository URL

3. **Connect and Push:**
   ```bash
   git remote add origin https://github.com/yourusername/bughunter.git
   git branch -M main
   git push -u origin main
   ```

## GitHub Secrets Configuration

To enable automatic deployment, configure these secrets in your GitHub repository:

1. Go to: **Settings → Secrets and variables → Actions**
2. Click **New repository secret**
3. Add the following secrets:

### Required Secrets

| Secret Name | Description | Example |
|-------------|-------------|---------|
| `DEPLOY_USER` | SSH username for template.rossvideo.com | `deploy` or `root` |
| `DEPLOY_PATH` | Full path to deployment directory | `/var/www/bughunter` |
| `DEPLOY_KEY` | SSH private key (entire key including `-----BEGIN` and `-----END`) | Your private SSH key |

**Note:** For DNS configuration, see `DNS_SETUP.md` for command-line instructions using the GoDaddy API.

### Optional Secrets

| Secret Name | Description | Default |
|-------------|-------------|---------|
| `DEPLOY_HOST` | Server IP/hostname | `132.148.77.75` |

### Getting Your SSH Key

If you need to generate a new SSH key pair:

```bash
# On your local machine
ssh-keygen -t ed25519 -C "github-actions-bughunter" -f ~/.ssh/bughunter_deploy

# Copy the public key to the server
ssh-copy-id -i ~/.ssh/bughunter_deploy.pub user@132.148.77.75

# Copy the private key content for GitHub secret
cat ~/.ssh/bughunter_deploy
# Copy the entire output (including -----BEGIN and -----END lines)
```

## Server Setup (First Time)

Before the first deployment, set up the server:

1. **SSH into the server:**
   ```bash
   ssh user@132.148.77.75
   ```

2. **Create deployment directory:**
   ```bash
   sudo mkdir -p /var/www/bughunter
   sudo chown $USER:$USER /var/www/bughunter
   cd /var/www/bughunter
   ```

3. **Clone the repository:**
   ```bash
   git clone https://github.com/yourusername/bughunter.git .
   ```

4. **Install dependencies:**
   ```bash
   npm ci --production
   ```

5. **Set up PM2 (recommended):**
   ```bash
   npm install -g pm2
   pm2 start server/index.js --name bughunter
   pm2 save
   pm2 startup  # Follow the instructions to enable PM2 on boot
   ```

6. **Configure Nginx (if needed):**
   ```nginx
   server {
       listen 80;
       server_name template.rossvideo.com;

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

## Testing Deployment

1. **Test the workflow manually:**
   - Go to **Actions** tab in GitHub
   - Select **Deploy BugHunter** workflow
   - Click **Run workflow** → **Run workflow**

2. **Verify deployment:**
   - Check the workflow logs for success
   - Visit http://template.rossvideo.com to verify the app is running

## Troubleshooting

### Deployment Fails

- Check GitHub Actions logs for specific errors
- Verify SSH key has correct permissions on server
- Ensure deployment path exists and is writable
- Check PM2 is installed: `pm2 --version`

### App Not Accessible

- Check if app is running: `pm2 list` or `ps aux | grep node`
- Check server logs: `pm2 logs bughunter`
- Verify Nginx configuration and restart: `sudo nginx -t && sudo systemctl reload nginx`
- Check firewall: `sudo ufw status`

### Data Not Persisting

- Ensure `data/` directory exists: `mkdir -p /var/www/bughunter/data`
- Check permissions: `chmod 755 /var/www/bughunter/data`
- Verify data files are not in `.gitignore` (they shouldn't be committed, but should exist on server)

## Manual Deployment

If you need to deploy manually:

```bash
# On the server
cd /var/www/bughunter
git pull origin main
npm ci --production
pm2 restart bughunter
```

Or use the deployment script:
```bash
DEPLOY_PATH=/var/www/bughunter ./deploy.sh
```

