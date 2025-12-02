# GoDaddy DNS Setup via API

Use these command-line commands to configure DNS for template.rossvideo.com using the GoDaddy API.

## API Credentials

- **API Key:** `gHezYfCCZh9q_RYNdbPQawaR7A3p2znd5ci`
- **API Secret:** `C78AGbUey2XmRzgs32gg9B`

## Domain Configuration

- **Domain:** `template.rossvideo.com`
- **Base Domain:** `rossvideo.com`
- **Subdomain:** `template`
- **Target IP:** `132.148.77.75`

## Commands

### Add A Record for bughunter.rossvideo.app

```bash
curl -X PUT "https://api.godaddy.com/v1/domains/rossvideo.app/records/A/bughunter" \
  -H "Authorization: sso-key gHezYfCCZh9q_RYNdbPQawaR7A3p2znd5ci:C78AGbUey2XmRzgs32gg9B" \
  -H "Content-Type: application/json" \
  -d '[{"data":"132.148.77.75","ttl":600}]'
```

### Check bughunter.rossvideo.app DNS Record

```bash
curl -X GET "https://api.godaddy.com/v1/domains/rossvideo.app/records/A/bughunter" \
  -H "Authorization: sso-key gHezYfCCZh9q_RYNdbPQawaR7A3p2znd5ci:C78AGbUey2XmRzgs32gg9B" \
  -H "Content-Type: application/json"
```

### Check Current DNS Record

```bash
curl -X GET "https://api.godaddy.com/v1/domains/rossvideo.com/records/A/template" \
  -H "Authorization: sso-key gHezYfCCZh9q_RYNdbPQawaR7A3p2znd5ci:C78AGbUey2XmRzgs32gg9B" \
  -H "Content-Type: application/json"
```

### Update A Record

```bash
curl -X PUT "https://api.godaddy.com/v1/domains/rossvideo.com/records/A/template" \
  -H "Authorization: sso-key gHezYfCCZh9q_RYNdbPQawaR7A3p2znd5ci:C78AGbUey2XmRzgs32gg9B" \
  -H "Content-Type: application/json" \
  -d '[{"data":"132.148.77.75","ttl":600}]'
```

### List All DNS Records for Domain

```bash
curl -X GET "https://api.godaddy.com/v1/domains/rossvideo.com/records" \
  -H "Authorization: sso-key gHezYfCCZh9q_RYNdbPQawaR7A3p2znd5ci:C78AGbUey2XmRzgs32gg9B" \
  -H "Content-Type: application/json"
```

### Delete A Record (if needed)

```bash
curl -X DELETE "https://api.godaddy.com/v1/domains/rossvideo.com/records/A/template" \
  -H "Authorization: sso-key gHezYfCCZh9q_RYNdbPQawaR7A3p2znd5ci:C78AGbUey2XmRzgs32gg9B" \
  -H "Content-Type: application/json"
```

## Using Environment Variables (Recommended)

For better security, use environment variables:

```bash
export GODADDY_KEY="gHezYfCCZh9q_RYNdbPQawaR7A3p2znd5ci"
export GODADDY_SECRET="C78AGbUey2XmRzgs32gg9B"
export DOMAIN="rossvideo.com"
export SUBDOMAIN="template"
export SERVER_IP="132.148.77.75"

# Check current record
curl -X GET "https://api.godaddy.com/v1/domains/$DOMAIN/records/A/$SUBDOMAIN" \
  -H "Authorization: sso-key $GODADDY_KEY:$GODADDY_SECRET" \
  -H "Content-Type: application/json"

# Update A record
curl -X PUT "https://api.godaddy.com/v1/domains/$DOMAIN/records/A/$SUBDOMAIN" \
  -H "Authorization: sso-key $GODADDY_KEY:$GODADDY_SECRET" \
  -H "Content-Type: application/json" \
  -d "[{\"data\":\"$SERVER_IP\",\"ttl\":600}]"
```

## Verify DNS Update

After updating, verify the DNS record:

```bash
# Check via DNS lookup
dig template.rossvideo.com +short

# Or use nslookup
nslookup template.rossvideo.com

# Or use host command
host template.rossvideo.com
```

Expected result should show: `132.148.77.75`

## Notes

- **TTL:** Set to 600 seconds (10 minutes) for faster propagation
- **Propagation:** DNS changes can take a few minutes to propagate globally
- **API Rate Limits:** GoDaddy API has rate limits, so don't run these commands in loops
- **Security:** Consider storing credentials in environment variables or a secure credential manager rather than hardcoding them

