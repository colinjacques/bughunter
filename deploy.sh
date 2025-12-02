#!/bin/bash
# BugHunter Deployment Script
# For use on template.rossvideo.com (132.148.77.75)

set -e

DEPLOY_PATH="${DEPLOY_PATH:-/var/www/bughunter}"
APP_NAME="bughunter"

echo "🚀 Deploying BugHunter..."

# Navigate to deployment directory
cd "$DEPLOY_PATH" || { echo "❌ Directory not found: $DEPLOY_PATH"; exit 1; }

# Pull latest code
echo "📥 Pulling latest code..."
git fetch origin
git reset --hard origin/main || git reset --hard origin/master

# Install dependencies
echo "📦 Installing dependencies..."
npm ci --production

# Restart application
echo "🔄 Restarting application..."

# Try PM2 first (recommended)
if command -v pm2 &> /dev/null; then
  if pm2 list | grep -q "$APP_NAME"; then
    pm2 restart "$APP_NAME"
  else
    pm2 start server/index.js --name "$APP_NAME"
  fi
  pm2 save
  echo "✅ Restarted via PM2"
# Fallback to systemd
elif systemctl is-active --quiet "$APP_NAME" 2>/dev/null; then
  sudo systemctl restart "$APP_NAME"
  echo "✅ Restarted via systemd"
# Fallback: manual restart
else
  echo "⚠️  No process manager found. Starting manually..."
  pkill -f "node.*server/index.js" || true
  nohup node server/index.js > /tmp/bughunter.log 2>&1 &
  echo "✅ Started manually (PID: $!)"
fi

echo "✨ BugHunter deployment complete!"
echo "🌐 App available at http://template.rossvideo.com"

