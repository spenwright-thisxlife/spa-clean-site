// POST /api/book
// Creates a booking in Square Appointments
// Body: { serviceId, startAt, customer: { firstName, lastName, email, phone, note } }

const { Client, Environment } = require('square');
const crypto = require('crypto');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { serviceId, startAt, customer } = req.body || {};

  if (!serviceId || !startAt || !customer?.firstName || !customer?.email) {
    return res.status(400).json({
      error: 'Missing required fields: serviceId, startAt, customer.firstName, customer.email'
    });
  }

  const token = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID || 'L14VYX37ECK3W';

  if (!token) {
    // Demo mode — simulate a booking
    return res.json({
      booking: {
        id: 'demo-' + Date.now(),
        status: 'ACCEPTED',
        startAt,
        serviceId,
        customer: { firstName: customer.firstName, email: customer.email }
      },
      source: 'demo',
      message: 'This is a demo booking. Connect Square API credentials to enable real bookings.'
    });
  }

  try {
    const client = new Client({
      accessToken: token,
      environment: (process.env.SQUARE_ENVIRONMENT || 'production') === 'production'
        ? Environment.Production
        : Environment.Sandbox
    });

    // First, create or find the customer
    const { result: customerResult } = await client.customersApi.searchCustomers({
      query: {
        filter: {
          emailAddress: { exact: customer.email }
        }
      }
    });

    let customerId;
    if (customerResult.customers && customerResult.customers.length > 0) {
      customerId = customerResult.customers[0].id;
    } else {
      const { result: newCustomer } = await client.customersApi.createCustomer({
        givenName: customer.firstName,
        familyName: customer.lastName || '',
        emailAddress: customer.email,
        phoneNumber: customer.phone || '',
        note: customer.note || ''
      });
      customerId = newCustomer.customer.id;
    }

    // Create the booking
    const { result: bookingResult } = await client.bookingsApi.createBooking({
      booking: {
        locationId,
        customerId,
        startAt,
        appointmentSegments: [{
          serviceVariationId: serviceId,
          teamMemberId: 'any', // Let Square assign
          durationMinutes: 60
        }],
        customerNote: customer.note || ''
      },
      idempotencyKey: crypto.randomUUID()
    });

    return res.json({
      booking: {
        id: bookingResult.booking.id,
        status: bookingResult.booking.status,
        startAt: bookingResult.booking.startAt,
        serviceId
      },
      source: 'square'
    });
  } catch (err) {
    console.error('Square booking error:', err.message);
    return res.status(500).json({ error: 'Booking failed. Please call (828) 270-3535 to book directly.' });
  }
};
