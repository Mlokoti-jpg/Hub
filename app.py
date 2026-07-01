import os
import sqlite3
import base64
import secrets
from datetime import datetime
from functools import wraps
from flask import Flask, jsonify, request, send_from_directory, render_template_string
import stripe

app = Flask(__name__, static_folder='.', static_url_path='')

DATABASE_PATH = os.path.join(os.path.dirname(__file__), 'bookings.db')
UPLOADS_FOLDER = os.path.join(os.path.dirname(__file__), 'uploads')
STRIPE_SECRET_KEY = os.getenv('STRIPE_SECRET_KEY', '')
STRIPE_WEBHOOK_SECRET = os.getenv('STRIPE_WEBHOOK_SECRET', '')
ADMIN_PASSWORD = os.getenv('ADMIN_PASSWORD', 'legrand2024')


@app.after_request
def add_cors_headers(response):
    response.headers['Access-Control-Allow-Origin'] = '*'
    response.headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS'
    response.headers['Access-Control-Allow-Headers'] = 'Content-Type, Authorization'
    return response


@app.before_request
def handle_preflight():
    if request.method == 'OPTIONS':
        return jsonify({}), 200

os.makedirs(UPLOADS_FOLDER, exist_ok=True)

if STRIPE_SECRET_KEY:
    stripe.api_key = STRIPE_SECRET_KEY


def get_db_connection():
    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def init_db():
    connection = get_db_connection()
    connection.executescript('''
        CREATE TABLE IF NOT EXISTS bookings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            reference TEXT UNIQUE NOT NULL,
            service TEXT NOT NULL,
            service_label TEXT NOT NULL,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            email TEXT,
            date TEXT NOT NULL,
            time TEXT NOT NULL,
            mpesa TEXT NOT NULL,
            contact_method TEXT NOT NULL,
            deposit_amount INTEGER NOT NULL,
            payment_status TEXT NOT NULL DEFAULT 'pending',
            checkout_session_id TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS gallery_photos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            caption TEXT NOT NULL,
            image_data TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
    ''')
    connection.commit()
    connection.close()


def serialize_booking(row):
    return {
        'id': row['id'],
        'reference': row['reference'],
        'service': row['service'],
        'serviceLabel': row['service_label'],
        'name': row['name'],
        'phone': row['phone'],
        'email': row['email'],
        'date': row['date'],
        'time': row['time'],
        'mpesa': row['mpesa'],
        'contactMethod': row['contact_method'],
        'depositAmount': row['deposit_amount'],
        'paymentStatus': row['payment_status'],
        'createdAt': row['created_at']
    }


@app.before_request
def ensure_db():
    init_db()


@app.route('/')
def index():
    return send_from_directory(app.static_folder, 'index.html')


@app.route('/<path:filename>')
def serve_file(filename):
    if filename in {'index.html', 'services.html', 'contact.html', 'gallery.html', 'styles.css', 'script.js', 'logo.jpg', 'nails.jpg', 'locs installation.jpg', 'locs jouney.jpg', 'canva102.jpg'}:
        return send_from_directory(app.static_folder, filename)
    return send_from_directory(app.static_folder, filename)


@app.get('/api/bookings')
def list_bookings():
    connection = get_db_connection()
    rows = connection.execute(
        'SELECT * FROM bookings ORDER BY id DESC'
    ).fetchall()
    connection.close()
    return jsonify([serialize_booking(row) for row in rows])


@app.post('/api/bookings')
def create_booking():
    payload = request.get_json(silent=True) or {}
    service = payload.get('service', 'other')
    service_label = payload.get('serviceLabel', 'Other Services')
    name = payload.get('name', '').strip()
    phone = payload.get('phone', '').strip()
    email = payload.get('email', '').strip()
    date = payload.get('date', '')
    time = payload.get('time', '')
    mpesa = payload.get('mpesa', '').strip()
    contact_method = payload.get('contactMethod', 'whatsapp')
    deposit_amount = int(payload.get('depositAmount', 300))

    if not all([name, phone, date, time, mpesa]):
        return jsonify({'error': 'Please provide all required booking details.'}), 400

    reference = payload.get('reference') or f"LG-{datetime.now().strftime('%d%H%M%S')}"
    created_at = datetime.utcnow().isoformat()

    connection = get_db_connection()
    cursor = connection.execute(
        '''
        INSERT INTO bookings (
            reference, service, service_label, name, phone, email, date, time, mpesa,
            contact_method, deposit_amount, payment_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''',
        (reference, service, service_label, name, phone, email, date, time, mpesa, contact_method, deposit_amount, 'pending', created_at)
    )
    booking_id = cursor.lastrowid
    connection.commit()
    connection.close()

    payment_url = None
    if STRIPE_SECRET_KEY:
        try:
            session = stripe.checkout.Session.create(
                payment_method_types=['card'],
                mode='payment',
                line_items=[{
                    'price_data': {
                        'currency': 'kes',
                        'product_data': {
                            'name': f"{service_label} deposit"
                        },
                        'unit_amount': int(deposit_amount * 100)
                    },
                    'quantity': 1
                }],
                success_url=request.host_url + f'payment/success?booking_id={booking_id}',
                cancel_url=request.host_url + 'payment/cancel',
                client_reference_id=str(booking_id),
                customer_email=email or None,
                metadata={'booking_id': str(booking_id), 'reference': reference}
            )
            payment_url = session.url
            connection = get_db_connection()
            connection.execute('UPDATE bookings SET checkout_session_id = ? WHERE id = ?', (session.id, booking_id))
            connection.commit()
            connection.close()
        except Exception as error:
            payment_url = None

    return jsonify({
        'message': 'Booking created successfully.',
        'booking': {
            'id': booking_id,
            'reference': reference,
            'service': service,
            'serviceLabel': service_label,
            'name': name,
            'phone': phone,
            'email': email,
            'date': date,
            'time': time,
            'mpesa': mpesa,
            'contactMethod': contact_method,
            'depositAmount': deposit_amount,
            'paymentStatus': 'pending',
            'paymentUrl': payment_url
        }
    })


@app.post('/api/bookings/<int:booking_id>/confirm')
def confirm_payment(booking_id):
    connection = get_db_connection()
    connection.execute('UPDATE bookings SET payment_status = ? WHERE id = ?', ('paid', booking_id))
    connection.commit()
    row = connection.execute('SELECT * FROM bookings WHERE id = ?', (booking_id,)).fetchone()
    connection.close()
    if row is None:
        return jsonify({'error': 'Booking not found.'}), 404
    return jsonify({'message': 'Booking marked as paid.', 'booking': serialize_booking(row)})


def require_admin_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        auth = request.headers.get('Authorization', '')
        if not auth.startswith('Bearer '):
            return jsonify({'error': 'Unauthorized.'}), 401
        token = auth[7:]
        if token != ADMIN_PASSWORD:
            return jsonify({'error': 'Invalid credentials.'}), 403
        return f(*args, **kwargs)
    return decorated


@app.post('/api/gallery/upload')
@require_admin_auth
def upload_gallery():
    if 'image' not in request.files:
        return jsonify({'error': 'No image file provided.'}), 400
    file = request.files['image']
    caption = request.form.get('caption', 'Gallery photo')
    if not file or file.filename == '':
        return jsonify({'error': 'Invalid image file.'}), 400
    
    if not file.filename.lower().endswith(('.jpg', '.jpeg', '.png', '.gif', '.webp')):
        return jsonify({'error': 'Only image files are allowed.'}), 400
    
    filename = secrets.token_hex(8) + os.path.splitext(file.filename)[1]
    filepath = os.path.join(UPLOADS_FOLDER, filename)
    file.save(filepath)
    
    connection = get_db_connection()
    connection.execute(
        'INSERT INTO gallery_photos (caption, image_data, created_at) VALUES (?, ?, ?)',
        (caption, filename, datetime.utcnow().isoformat())
    )
    connection.commit()
    connection.close()
    
    return jsonify({
        'message': 'Photo uploaded successfully.',
        'photo': {'caption': caption, 'url': f'/uploads/{filename}'}
    })


@app.get('/uploads/<filename>')
def serve_upload(filename):
    return send_from_directory(UPLOADS_FOLDER, filename)


@app.get('/api/gallery')
def get_gallery():
    connection = get_db_connection()
    rows = connection.execute('SELECT id, caption, image_data, created_at FROM gallery_photos ORDER BY id DESC').fetchall()
    connection.close()
    return jsonify([{
        'id': row['id'],
        'caption': row['caption'],
        'url': f'/uploads/{row["image_data"]}',
        'createdAt': row['created_at']
    } for row in rows])


@app.get('/admin')
@require_admin_auth
def admin_dashboard():
    connection = get_db_connection()
    bookings = connection.execute('SELECT * FROM bookings ORDER BY id DESC').fetchall()
    connection.close()
    
    html = '''
    <!DOCTYPE html>
    <html>
    <head>
        <title>Admin Dashboard - LeGrand Beauty Hub</title>
        <style>
            body { font-family: Arial, sans-serif; margin: 2rem; background: #f5f0f0; }
            .container { max-width: 1200px; margin: 0 auto; }
            h1 { color: #150553; }
            table { width: 100%; border-collapse: collapse; background: white; }
            th, td { padding: 12px; text-align: left; border-bottom: 1px solid #ddd; }
            th { background: #150553; color: white; font-weight: bold; }
            tr:hover { background: #f9f9f9; }
            .badge { padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: bold; }
            .paid { background: #e8f7ec; color: #166534; }
            .pending { background: #fef3c7; color: #92400e; }
            .confirm-btn { padding: 6px 12px; background: #150553; color: white; border: none; border-radius: 4px; cursor: pointer; }
            .confirm-btn:hover { background: #0f0a3a; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>Admin Dashboard</h1>
            <p>Total Bookings: <strong>''' + str(len(bookings)) + '''</strong></p>
            <table>
                <thead>
                    <tr>
                        <th>Reference</th>
                        <th>Client</th>
                        <th>Service</th>
                        <th>Date & Time</th>
                        <th>Deposit</th>
                        <th>Status</th>
                        <th>Contact</th>
                        <th>Phone</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
    '''
    
    for booking in bookings:
        status_class = 'paid' if booking['payment_status'] == 'paid' else 'pending'
        status_text = 'Deposit paid' if booking['payment_status'] == 'paid' else 'Deposit pending'
        deposit_ksh = f"Ksh {booking['deposit_amount']:,.0f}"
        html += f'''
                    <tr>
                        <td><strong>{booking['reference']}</strong></td>
                        <td>{booking['name']}</td>
                        <td>{booking['service_label']}</td>
                        <td>{booking['date']} {booking['time']}</td>
                        <td>{deposit_ksh}</td>
                        <td><span class="badge {status_class}">{status_text}</span></td>
                        <td>{booking['contact_method']}</td>
                        <td>{booking['phone']}</td>
                        <td>
                            <a href="https://wa.me/{booking['phone']}?text=Hello%20{booking['name']}" target="_blank">
                                <button style="padding: 6px 12px; background: #25d366; color: white; border: none; border-radius: 4px; cursor: pointer;">WhatsApp</button>
                            </a>
                        </td>
                    </tr>
        '''
    
    html += '''
                </tbody>
            </table>
        </div>
    </body>
    </html>
    '''
    
    return html


@app.post('/api/stripe/webhook')
def stripe_webhook():
    payload = request.get_data(as_text=True)
    sig_header = request.headers.get('Stripe-Signature', '')

    if not STRIPE_WEBHOOK_SECRET:
        return jsonify({'error': 'Webhook secret not configured.'}), 400

    try:
        event = stripe.Webhook.construct_event(payload, sig_header, STRIPE_WEBHOOK_SECRET)
    except Exception as error:
        return jsonify({'error': str(error)}), 400

    if event['type'] == 'checkout.session.completed':
        session = event['data']['object']
        booking_id = session.get('metadata', {}).get('booking_id') or session.get('client_reference_id')
        if booking_id:
            connection = get_db_connection()
            connection.execute('UPDATE bookings SET payment_status = ?, checkout_session_id = ? WHERE id = ?', ('paid', session.get('id'), booking_id))
            connection.commit()
            connection.close()

    return jsonify({'received': True})


@app.route('/payment/success')
def payment_success():
    booking_id = request.args.get('booking_id', '')
    return jsonify({'message': 'Payment successful. Your deposit is being confirmed.', 'booking_id': booking_id})


@app.route('/payment/cancel')
def payment_cancel():
    return jsonify({'message': 'Payment was cancelled. You can try again from the booking page.'})


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
