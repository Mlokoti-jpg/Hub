# LeGrand Beauty Hub — Complete Backend Guide

A Flask backend for salon bookings, gallery management, online payments via Stripe, and an admin dashboard.

## Quick Start (Development)

### 1. Install Dependencies

```powershell
C:/Users/user/.local/bin/python3.14.exe -m pip install -r requirements.txt --break-system-packages
```

### 2. Set Environment Variables

```powershell
$env:STRIPE_SECRET_KEY = "Princejohns_KEY"
$env:STRIPE_WEBHOOK_SECRET = "Princejohns"
$env:ADMIN_PASSWORD = "legrand2024"  # Change this
```

### 3. Run the Server

```powershell
C:/Users/user/.local/bin/python3.14.exe app.py
```

The app runs on `http://127.0.0.1:5000`

---

## Features

### Booking API
- **GET /api/bookings** — List all bookings
- **POST /api/bookings** — Create a new booking (auto-generates Stripe checkout if Stripe keys are set)
- **POST /api/bookings/<id>/confirm** — Mark a booking as paid

### Gallery Upload (Admin Only)
- **POST /api/gallery/upload** — Upload new gallery photos (requires `Authorization: Bearer ADMIN_PASSWORD` header)
- **GET /api/gallery** — List all gallery photos
- **GET /uploads/<filename>** — Serve uploaded images

### Admin Dashboard
- **GET /admin** — View all bookings (requires `Authorization: Bearer ADMIN_PASSWORD` header)
  - Access at: http://127.0.0.1:5000/admin?auth=YOUR_ADMIN_PASSWORD

### Stripe Integration
- **POST /api/stripe/webhook** — Webhook endpoint for Stripe payment events
  - Automatically marks bookings as "paid" when checkout.session.completed event is received

---

## Environment Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `STRIPE_SECRET_KEY` | Stripe API secret key | `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret | `whsec_...` |
| `ADMIN_PASSWORD` | Admin password for protected endpoints | `legrand2024` |

### Getting Stripe Keys

1. Go to [https://dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys)
2. Copy your **Secret Key** (Test mode)
3. For webhooks, go to [https://dashboard.stripe.com/webhooks](https://dashboard.stripe.com/webhooks) and create an endpoint pointing to your server

---

## API Usage Examples

### Create a Booking

```bash
curl -X POST http://127.0.0.1:5000/api/bookings \
  -H "Content-Type: application/json" \
  -d '{
    "service": "nails",
    "serviceLabel": "Nails",
    "name": "Jane Doe",
    "phone": "254712345678",
    "email": "jane@example.com",
    "date": "2026-07-15",
    "time": "10:00",
    "mpesa": "254712345678",
    "contactMethod": "whatsapp",
    "depositAmount": 300
  }'
```

### Upload Gallery Photo (Admin)

```bash
curl -X POST http://127.0.0.1:5000/api/gallery/upload \
  -H "Authorization: Bearer legrand2024" \
  -F "image=@photo.jpg" \
  -F "caption=Beautiful nails work"
```

### Confirm Payment

```bash
curl -X POST http://127.0.0.1:5000/api/bookings/1/confirm \
  -H "Content-Type: application/json"
```

---

## Database Schema

### bookings table
- `id` — Primary key
- `reference` — Unique booking reference (e.g., LG-011318)
- `service` — Service type
- `service_label` — Human-readable service name
- `name`, `phone`, `email` — Client details
- `date`, `time` — Appointment time
- `mpesa` — Mpesa number for deposit
- `deposit_amount` — Fixed deposit in Ksh
- `payment_status` — "pending" or "paid"
- `checkout_session_id` — Stripe session ID (if paid online)
- `created_at` — Booking creation timestamp

### gallery_photos table
- `id` — Primary key
- `caption` — Photo description
- `image_data` — Stored filename in `/uploads/`
- `created_at` — Upload timestamp

---

## Production Deployment

### Using Gunicorn

```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 app:app
```

### Using Waitress (Windows-friendly)

```bash
pip install waitress
waitress-serve --port=5000 app:app
```

### Using Docker

Create `Dockerfile`:
```dockerfile
FROM python:3.14
WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt
COPY . .
CMD ["gunicorn", "-w", "4", "-b", "0.0.0.0:5000", "app:app"]
```

Run:
```bash
docker build -t legrand-backend .
docker run -p 5000:5000 \
  -e STRIPE_SECRET_KEY="sk_test_..." \
  -e STRIPE_WEBHOOK_SECRET="whsec_..." \
  -e ADMIN_PASSWORD="legrand2024" \
  legrand-backend
```

### HTTPS & Reverse Proxy

For production, use a reverse proxy like **nginx** to:
- Enable HTTPS
- Handle SSL certificates
- Load balance requests

---

## Security Notes

1. **Change `ADMIN_PASSWORD`** — The default is weak. Set a strong password in production.
2. **Stripe Webhook** — Validate webhook signatures using `STRIPE_WEBHOOK_SECRET`.
3. **Database** — SQLite is for development. Use PostgreSQL for production.
4. **CORS** — Consider adding CORS headers for cross-origin requests.
5. **Rate Limiting** — Add rate limiting to prevent abuse.

---

## File Structure

```
CODE/
├── app.py                    # Flask backend
├── script.js                 # Frontend JavaScript
├── index.html, services.html, gallery.html, contact.html  # Pages
├── styles.css                # Styling
├── bookings.db               # SQLite database (auto-created)
├── uploads/                  # Gallery photos directory
├── requirements.txt          # Python dependencies
└── README.md                 # This file
```

---

## Troubleshooting

### Backend won't start
- Ensure Python 3.14 is installed
- Run `pip install -r requirements.txt --break-system-packages`
- Check that port 5000 is not in use

### Stripe payments not working
- Verify `STRIPE_SECRET_KEY` is set correctly
- Check Stripe dashboard for test transactions
- Ensure webhook endpoint is configured in Stripe

### Gallery uploads failing
- Confirm `ADMIN_PASSWORD` is set
- Verify `Authorization: Bearer` header is sent correctly
- Ensure `/uploads/` folder exists and is writable

### Admin dashboard not loading
- Navigate to: `http://127.0.0.1:5000/admin`
- Use correct `ADMIN_PASSWORD` in the Authorization header

---

## Next Steps

- [ ] Add SMS notifications for booking confirmations
- [ ] Implement email reminders before appointments
- [ ] Add payment refund handling
- [ ] Create customer portal for booking management
- [ ] Add multi-language support

