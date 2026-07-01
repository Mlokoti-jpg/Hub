# Quick Reference Guide

## Start Backend

```powershell
C:/Users/user/.local/bin/python3.14.exe app.py
```

Backend runs at: `http://127.0.0.1:5000`

---

## Set Environment Variables

```powershell
$env:ADMIN_PASSWORD = "legrand2024"
$env:STRIPE_SECRET_KEY = "Princejohns_key"
$env:STRIPE_WEBHOOK_SECRET = "Princejohns"
```

---

## Admin Dashboard

Access at: `http://127.0.0.1:5000/admin`

Add header: `Authorization: Bearer legrand2024`

---

## Common API Calls

### Get All Bookings
```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/bookings
```

### Create Booking
```powershell
$body = @{
    service = "nails"
    serviceLabel = "Nails"
    name = "John Doe"
    phone = "254712345678"
    email = "john@example.com"
    date = "2026-07-15"
    time = "10:00"
    mpesa = "254712345678"
    contactMethod = "whatsapp"
    depositAmount = 300
} | ConvertTo-Json

Invoke-RestMethod http://127.0.0.1:5000/api/bookings -Method POST -Body $body -ContentType 'application/json'
```

### Get Gallery
```powershell
Invoke-RestMethod http://127.0.0.1:5000/api/gallery
```

### Upload Gallery Photo
```powershell
$headers = @{'Authorization' = 'Bearer legrand2024'}
$form = @{
    image = Get-Item 'C:\path\to\photo.jpg'
    caption = "Beautiful nails"
}

Invoke-RestMethod http://127.0.0.1:5000/api/gallery/upload `
    -Method POST `
    -Headers $headers `
    -Form $form
```

---

## Deposit Amounts (Fixed)

| Service | Deposit |
|---------|---------|
| Sisterlocks Installation | Ksh 5,000 |
| Sisterlocks Retouch | Ksh 1,000 |
| Nails | Ksh 300 |
| Other | Ksh 300 |

---

## Database

- **Location**: `bookings.db` (auto-created on first run)
- **Tables**: `bookings`, `gallery_photos`
- **Access**: Use SQLite client or check via API

---

## Pages

- **Home**: `index.html`
- **Services & Booking**: `services.html`
- **Gallery**: `gallery.html`
- **Contact**: `contact.html`
- **Admin Dashboard**: `/admin` endpoint

---

## Production Commands

### Gunicorn
```bash
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

### Waitress (Windows)
```bash
waitress-serve --port=5000 app:app
```

### Docker
```bash
docker build -t legrand .
docker run -p 5000:5000 \
  -e ADMIN_PASSWORD="legrand2024" \
  -e STRIPE_SECRET_KEY="sk_test_..." \
  legrand
```

---

## Key Files

| File | Purpose |
|------|---------|
| `app.py` | Backend API |
| `script.js` | Frontend JS |
| `bookings.db` | Database |
| `README.md` | API docs |
| `DEPLOYMENT.md` | Deploy guide |
| `IMPLEMENTATION_SUMMARY.md` | Feature list |

---

**For full documentation, see [README.md](README.md)**
