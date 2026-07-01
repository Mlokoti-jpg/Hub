# LeGrand Beauty Hub — Deployment Guide

## Quick Setup Checklist

### Step 1: Environment Setup (Windows PowerShell)

```powershell
# Navigate to project folder
cd C:\Users\user\Desktop\CODE

# Install Python dependencies
C:/Users/user/.local/bin/python3.14.exe -m pip install -r requirements.txt --break-system-packages

# Set environment variables (choose your values)
$env:ADMIN_PASSWORD = "legrand2024"
$env:STRIPE_SECRET_KEY = "Princejohns"
$env:STRIPE_WEBHOOK_SECRET = "whsec_your_secret_here"
```

### Step 2: Start the Backend

```powershell
C:/Users/user/.local/bin/python3.14.exe app.py
```

Server starts at: **http://127.0.0.1:5000**

### Step 3: Test All Features

#### Gallery
- http://127.0.0.1:5000/api/gallery (should show empty array `[]`)

#### Admin Dashboard
- http://127.0.0.1:5000/admin
- Requires: `Authorization: Bearer legrand2024` header

#### Bookings API
- POST http://127.0.0.1:5000/api/bookings

#### Stripe Webhook
- POST http://127.0.0.1:5000/api/stripe/webhook

---

## Stripe Setup (Optional - For Online Payments)

### 1. Get Stripe API Keys

1. Go to https://dashboard.stripe.com/apikeys
2. Copy your **Secret Key** (starts with `sk_test_` or `sk_live_`)
3. Set in PowerShell:
   ```powershell
   $env:STRIPE_SECRET_KEY = "sk_test_..."
   ```

### 2. Setup Webhook Endpoint

1. Go to https://dashboard.stripe.com/webhooks
2. Click "Add endpoint"
3. Set URL: `https://yourdomain.com/api/stripe/webhook`
4. Select events: `checkout.session.completed`
5. Copy the **Signing Secret** (starts with `whsec_`)
6. Set in PowerShell:
   ```powershell
   $env:STRIPE_WEBHOOK_SECRET = "whsec_..."
   ```

### 3. Test Stripe Integration

```powershell
# Create a test booking (should return Stripe checkout link if STRIPE_SECRET_KEY is set)
$booking = @{
    service = "nails"
    serviceLabel = "Nails"
    name = "Test Customer"
    phone = "254712345678"
    email = "test@example.com"
    date = "2026-07-15"
    time = "10:00"
    mpesa = "254712345678"
    contactMethod = "whatsapp"
    depositAmount = 300
} | ConvertTo-Json

Invoke-RestMethod -Uri 'http://127.0.0.1:5000/api/bookings' `
    -Method POST `
    -ContentType 'application/json' `
    -Body $booking
```

---

## Production Deployment

### Option 1: Gunicorn (Recommended for Linux)

```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

### Option 2: Waitress (Windows-Friendly)

```powershell
pip install waitress
waitress-serve --port=5000 --threads=4 app:app
```

### Option 3: Docker (Any OS)

**Create `Dockerfile`:**
```dockerfile
FROM python:3.14
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
RUN mkdir -p uploads
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:5000", "app:app"]
```

**Build and Run:**
```bash
docker build -t legrand-backend .
docker run -p 5000:5000 \
  -e ADMIN_PASSWORD="legrand2024" \
  -e STRIPE_SECRET_KEY="sk_test_..." \
  -e STRIPE_WEBHOOK_SECRET="whsec_..." \
  legrand-backend
```

### Option 4: Hosting Services

#### Render.com
1. Connect your GitHub repository
2. Create new Web Service
3. Set Environment Variables
4. Deploy

#### Heroku (if still available)
1. Create `Procfile`: `web: gunicorn app:app`
2. Deploy via: `git push heroku main`

#### Railway.app
1. Connect repository
2. Set environment variables in dashboard
3. Auto-deploys on push

#### PythonAnywhere
1. Upload files via web dashboard
2. Configure WSGI file
3. Set environment variables

---

## Important Security Notes

### Before Going Live

1. **Change Admin Password**
   ```powershell
   $env:ADMIN_PASSWORD = "SuperSecurePassword123!@#"
   ```

2. **Enable HTTPS**
   - Get free SSL certificate from Let's Encrypt
   - Use nginx or Apache as reverse proxy
   - Redirect all HTTP to HTTPS

3. **Database Backup**
   - Set up daily backups of `bookings.db`
   - Consider migrating to PostgreSQL for production

4. **Rate Limiting**
   - Add rate limiting to prevent abuse
   - Example: 100 requests per hour per IP

5. **CORS Headers** (if frontend is on different domain)
   - Add to `app.py`:
   ```python
   from flask_cors import CORS
   CORS(app)
   ```

---

## Database Upgrade (Optional)

### SQLite → PostgreSQL

For production with multiple users, migrate to PostgreSQL:

```python
# app.py - Replace SQLite connection
import psycopg2
from psycopg2.extras import RealDictCursor

# PostgreSQL connection string
DATABASE_URL = os.getenv('DATABASE_URL', 'postgresql://user:password@localhost:5432/legrand')
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `ModuleNotFoundError: No module named 'flask'` | Run: `pip install -r requirements.txt --break-system-packages` |
| Port 5000 already in use | Change port in `app.py`: `app.run(port=8000)` |
| `Stripe API key not found` | Set: `$env:STRIPE_SECRET_KEY = "sk_test_..."` |
| Admin dashboard returns 401 | Add header: `Authorization: Bearer legrand2024` |
| Gallery upload fails | Ensure `/uploads/` folder exists and is writable |
| Bookings not persisting | Check that `bookings.db` exists and is readable |

---

## Monitoring & Maintenance

### Check Logs

```powershell
# View recent errors (if deployed with systemd)
journalctl -u legrand-backend -n 50

# Or tail Flask logs
Get-Content app.log -Tail 50 -Wait
```

### Backup Database

```powershell
# Weekly backup
Copy-Item bookings.db "backups/bookings_$(Get-Date -Format 'yyyy-MM-dd').db"
```

### Update Dependencies

```powershell
pip install --upgrade -r requirements.txt
```

---

## Support

For issues, check:
1. README.md — API documentation
2. app.py — Backend source code
3. script.js — Frontend integration
4. Admin dashboard: http://yourserver.com/admin

Last updated: July 2026
