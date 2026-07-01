document.addEventListener('DOMContentLoaded', function () {
  const bookingForm = document.getElementById('bookingForm');
  const cancellationForm = document.getElementById('cancellationForm');
  const contactForm = document.getElementById('contactForm');
  const galleryForm = document.getElementById('galleryForm');
  const adminGalleryForm = document.getElementById('adminGalleryForm');
  const galleryGrid = document.getElementById('galleryGrid');
  const bookingRecords = document.getElementById('bookingRecords');
  const serviceSelect = document.getElementById('service');
  const depositHint = document.getElementById('depositHint');

  const DEPOSIT_AMOUNTS = {
    'sisterlocks-installation': 5000,
    'sisterlocks-retouch': 1000,
    'nails': 300,
    other: 300
  };

  const API_BASE_URL = (window.location.protocol === 'http:' || window.location.protocol === 'https:') ? '' : 'http://127.0.0.1:5000';

  const SERVICE_LABELS = {
    'sisterlocks-installation': 'Sisterlocks Installation',
    'sisterlocks-retouch': 'Sisterlocks Retouch',
    'nails': 'Nails',
    other: 'Other Services'
  };

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatCurrency(amount) {
    return `Ksh ${Number(amount).toLocaleString()}`;
  }

  async function parseJsonResponse(response) {
    const text = await response.text();
    if (!text) {
      return null;
    }

    try {
      return JSON.parse(text);
    } catch (error) {
      throw new Error('The server returned an invalid response.');
    }
  }

  function getStoredBookings() {
    try {
      return JSON.parse(localStorage.getItem('legrandBookings') || '[]');
    } catch (error) {
      return [];
    }
  }

  function saveBookings(bookings) {
    localStorage.setItem('legrandBookings', JSON.stringify(bookings));
  }

  async function fetchBookings() {
    try {
      const response = await fetch(`${API_BASE_URL}/api/bookings`);
      if (!response.ok) {
        return [];
      }
      const data = await parseJsonResponse(response);
      saveBookings(Array.isArray(data) ? data : []);
      return Array.isArray(data) ? data : [];
    } catch (error) {
      return getStoredBookings();
    }
  }

  async function submitBooking(payload) {
    const response = await fetch(`${API_BASE_URL}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await parseJsonResponse(response);
    if (!response.ok) {
      throw new Error((data && data.error) || 'Unable to save booking.');
    }
    return data || {};
  }

  async function confirmBookingPayment(bookingId) {
    const response = await fetch(`${API_BASE_URL}/api/bookings/${bookingId}/confirm`, {
      method: 'POST'
    });
    const data = await parseJsonResponse(response);
    if (!response.ok) {
      throw new Error((data && data.error) || 'Could not confirm payment.');
    }
    return data || {};
  }

  function getStoredGallery() {
    try {
      const stored = localStorage.getItem('legrandGalleryPhotos');
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (error) {
      return [];
    }

    return [
      { src: 'nails.jpg', caption: 'Nail art showcase' },
      { src: 'locs installation.jpg', caption: 'Locks installation styling' },
      { src: 'locs jouney.jpg', caption: 'Locks care and maintenance' },
      { src: 'canva102.jpg', caption: 'Full beauty service styling' },
      { src: 'logo.jpg', caption: 'Salon ambience' }
    ];
  }

  function saveGallery(photos) {
    localStorage.setItem('legrandGalleryPhotos', JSON.stringify(photos));
  }

  async function renderBookingRecords() {
    if (!bookingRecords) {
      return;
    }

    const bookings = await fetchBookings();
    if (!bookings.length) {
      bookingRecords.innerHTML = '<p class="empty-state">No bookings recorded yet.</p>';
      return;
    }

    bookingRecords.innerHTML = bookings.map(function (booking) {
      return `
        <article class="record-card">
          <div class="record-top">
            <strong>${escapeHtml(booking.name)}</strong>
            <span class="record-badge ${booking.paymentStatus === 'paid' ? 'paid' : 'pending'}">${booking.paymentStatus === 'paid' ? 'Deposit paid' : 'Deposit pending'}</span>
          </div>
          <p>${escapeHtml(booking.serviceLabel)} · ${escapeHtml(booking.date)} · ${escapeHtml(booking.time)}</p>
          <p>Phone: ${escapeHtml(booking.phone)} · Ref: ${escapeHtml(booking.reference)}</p>
          <p>Deposit: ${formatCurrency(booking.depositAmount)}</p>
        </article>
      `;
    }).join('');
  }

  function renderGallery() {
    if (!galleryGrid) {
      return;
    }

    fetch(`${API_BASE_URL}/api/gallery`)
      .then(async function (response) {
        if (!response.ok) {
          return getStoredGallery();
        }
        const data = await parseJsonResponse(response);
        return Array.isArray(data) ? data : getStoredGallery();
      })
      .then(function (photos) {
        if (!photos.length) {
          galleryGrid.innerHTML = '<p class="empty-state">No gallery photos yet. Upload the first image.</p>';
          return;
        }

        galleryGrid.innerHTML = photos.map(function (photo) {
          const src = photo.url || photo.src;
          return `
            <article class="gallery-card">
              <img src="${src}" alt="${escapeHtml(photo.caption)}">
              <div class="gallery-caption">
                <strong>${escapeHtml(photo.caption)}</strong>
              </div>
            </article>
          `;
        }).join('');
      })
      .catch(function () {
        const photos = getStoredGallery();
        if (!photos.length) {
          galleryGrid.innerHTML = '<p class="empty-state">No gallery photos yet. Upload the first image.</p>';
          return;
        }

        galleryGrid.innerHTML = photos.map(function (photo) {
          return `
            <article class="gallery-card">
              <img src="${photo.src}" alt="${escapeHtml(photo.caption)}">
              <div class="gallery-caption">
                <strong>${escapeHtml(photo.caption)}</strong>
              </div>
            </article>
          `;
        }).join('');
      });
  }

  function updateDepositHint() {
    if (!serviceSelect || !depositHint) {
      return;
    }

    const selectedService = serviceSelect.value || 'sisterlocks-installation';
    const amount = DEPOSIT_AMOUNTS[selectedService] || 300;
    depositHint.textContent = `Deposit due: ${formatCurrency(amount)}`;
  }

  if (serviceSelect) {
    serviceSelect.addEventListener('change', updateDepositHint);
    updateDepositHint();
  }

  if (bookingForm) {
    let pendingBooking = null;

    bookingForm.addEventListener('submit', async function (event) {
      event.preventDefault();

      const bookingMessage = document.getElementById('bookingMessage');
      const service = document.getElementById('service').value;
      const name = document.getElementById('name').value.trim();
      const phone = document.getElementById('phone').value.trim();
      const email = document.getElementById('email').value.trim();
      const date = document.getElementById('date').value;
      const time = document.getElementById('time').value;
      const mpesa = document.getElementById('mpesa').value.trim();
      const contactMethod = document.getElementById('contactMethod').value;
      const depositAmount = DEPOSIT_AMOUNTS[service] || 300;
      const serviceLabel = SERVICE_LABELS[service] || 'Other Services';

      try {
        const result = await submitBooking({
          service,
          serviceLabel,
          name,
          phone,
          email,
          date,
          time,
          mpesa,
          contactMethod,
          depositAmount
        });

        pendingBooking = result.booking;
        await renderBookingRecords();

        if (result.booking.paymentUrl) {
          bookingMessage.innerHTML = `
            <p>Booking saved. Deposit due: <strong>${formatCurrency(result.booking.depositAmount)}</strong>.</p>
            <a class="button primary" href="${result.booking.paymentUrl}" target="_blank">Pay deposit online</a>
          `;
        } else {
          bookingMessage.innerHTML = `
            <p>Booking saved. Deposit due: <strong>${formatCurrency(result.booking.depositAmount)}</strong>.</p>
            <button type="button" class="button secondary" id="confirmDepositBtn">Mark deposit as paid</button>
          `;
        }
        bookingMessage.style.color = '#0d6b4f';

        const confirmDepositBtn = document.getElementById('confirmDepositBtn');
        if (confirmDepositBtn) {
          confirmDepositBtn.addEventListener('click', async function () {
            try {
              const paidResult = await confirmBookingPayment(pendingBooking.id);
              await renderBookingRecords();
              const confirmationMessage = `Hello ${paidResult.booking.name}, your booking at LeGrand Beauty Hub is confirmed.\n\nService: ${paidResult.booking.serviceLabel}\nDate: ${paidResult.booking.date}\nTime: ${paidResult.booking.time}\nDeposit paid: ${formatCurrency(paidResult.booking.depositAmount)}\nReference: ${paidResult.booking.reference}\n\nWe look forward to welcoming you.`;
              const whatsappUrl = `https://wa.me/${paidResult.booking.phone}?text=${encodeURIComponent(confirmationMessage)}`;
              const recipientEmail = paidResult.booking.email || 'legrandbeautyhub@gmail.com';
              const mailtoUrl = `mailto:${recipientEmail}?subject=${encodeURIComponent('Booking confirmed - LeGrand Beauty Hub')}&body=${encodeURIComponent(confirmationMessage)}`;

              if (pendingBooking.contactMethod === 'email') {
                bookingMessage.innerHTML = `Deposit confirmed. We have sent your booking confirmation to ${escapeHtml(recipientEmail)}. <a href="${mailtoUrl}" target="_blank">Open email</a>`;
                window.open(mailtoUrl, '_blank', 'noopener');
              } else {
                bookingMessage.innerHTML = `Deposit confirmed. We have sent your booking confirmation on WhatsApp. <a href="${whatsappUrl}" target="_blank">Open WhatsApp</a>`;
                window.open(whatsappUrl, '_blank', 'noopener');
              }
            } catch (error) {
              bookingMessage.textContent = error.message;
              bookingMessage.style.color = '#9b2c2c';
            }
          });
        }

        bookingForm.reset();
        updateDepositHint();
      } catch (error) {
        bookingMessage.textContent = error.message;
        bookingMessage.style.color = '#9b2c2c';
      }
    });
  }

  if (cancellationForm) {
    cancellationForm.addEventListener('submit', function (event) {
      event.preventDefault();
      const cancelMessage = document.getElementById('cancelMessage');
      cancelMessage.textContent = 'Cancellation request sent. We will follow up with Mpesa refund guidance if needed.';
      cancelMessage.style.color = '#0d6b4f';
      cancellationForm.reset();
    });
  }

  if (contactForm) {
    contactForm.addEventListener('submit', function (event) {
      event.preventDefault();
      const messageOutput = document.getElementById('contactMessageOutput');
      messageOutput.textContent = 'Inquiry submitted. Our salon team will contact you soon.';
      messageOutput.style.color = '#0d6b4f';
      contactForm.reset();
    });
  }

  if (adminGalleryForm) {
    adminGalleryForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      const adminPassword = document.getElementById('adminPassword').value.trim();
      const fileInput = document.getElementById('galleryImageInput');
      const captionInput = document.getElementById('galleryCaption');
      const galleryMessage = document.getElementById('galleryMessage');
      const files = Array.from(fileInput.files || []);

      if (!files.length) {
        galleryMessage.textContent = 'Please select at least one image.';
        galleryMessage.style.color = '#9b2c2c';
        return;
      }

      if (!adminPassword) {
        galleryMessage.textContent = 'Please enter the admin password.';
        galleryMessage.style.color = '#9b2c2c';
        return;
      }

      const caption = captionInput.value.trim() || 'Gallery photo';
      const uploads = files.map(function (file) {
        return new Promise(async function (resolve, reject) {
          const formData = new FormData();
          formData.append('image', file);
          formData.append('caption', caption);

          try {
            const response = await fetch(`${API_BASE_URL}/api/gallery/upload`, {
              method: 'POST',
              headers: {
                'Authorization': 'Bearer ' + adminPassword
              },
              body: formData
            });

            const data = await parseJsonResponse(response);
            if (!response.ok) {
              reject(new Error(data.error || 'Upload failed'));
              return;
            }

            resolve({ url: data.photo.url, caption: data.photo.caption });
          } catch (error) {
            reject(error);
          }
        });
      });

      try {
        await Promise.all(uploads);
        renderGallery();
        adminGalleryForm.reset();
        galleryMessage.textContent = 'Photos uploaded successfully!';
        galleryMessage.style.color = '#0d6b4f';
      } catch (error) {
        galleryMessage.textContent = 'Upload error: ' + error.message;
        galleryMessage.style.color = '#9b2c2c';
      }
    });
  } else if (galleryForm) {
    galleryForm.addEventListener('submit', async function (event) {
      event.preventDefault();
      const fileInput = document.getElementById('galleryImageInput');
      const captionInput = document.getElementById('galleryCaption');
      const galleryMessage = document.getElementById('galleryMessage');
      const files = Array.from(fileInput.files || []);

      if (!files.length) {
        galleryMessage.textContent = 'Please select at least one image.';
        galleryMessage.style.color = '#9b2c2c';
        return;
      }

      const caption = captionInput.value.trim() || 'Gallery photo';
      const uploads = files.map(function (file) {
        return new Promise(async function (resolve, reject) {
          const formData = new FormData();
          formData.append('image', file);
          formData.append('caption', caption);

          try {
            const response = await fetch(`${API_BASE_URL}/api/gallery/upload`, {
              method: 'POST',
              headers: {
                'Authorization': 'Bearer ' + (window.ADMIN_TOKEN || 'legrand2024')
              },
              body: formData
            });

            const data = await parseJsonResponse(response);
            if (!response.ok) {
              reject(new Error(data.error || 'Upload failed'));
              return;
            }

            resolve({ url: data.photo.url, caption: data.photo.caption });
          } catch (error) {
            reject(error);
          }
        });
      });

      try {
        await Promise.all(uploads);
        renderGallery();
        galleryForm.reset();
        galleryMessage.textContent = 'Gallery updated successfully!';
        galleryMessage.style.color = '#0d6b4f';
      } catch (error) {
        galleryMessage.textContent = 'Upload failed: ' + error.message;
        galleryMessage.style.color = '#9b2c2c';
      }
    });
  }

  renderBookingRecords();
  renderGallery();
});
