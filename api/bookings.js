// GET /api/bookings?email=customer@example.com
// Returns upcoming bookings for a customer (My Bookings feature)

const { Client, Environment } = require('square');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { email } = req.query;
  if (!email) {
    return res.status(400).json({ error: 'email parameter is required' });
  }

  const token = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID || 'L14VYX37ECK3W';

  if (!token) {
    return res.json({
      bookings: [],
      source: 'demo',
      message: 'Connect Square API credentials to look up bookings.'
    });
  }

  try {
    const client = new Client({
      accessToken: token,
      environment: (process.env.SQUARE_ENVIRONMENT || 'production') === 'production'
        ? Environment.Production
        : Environment.Sandbox
    });

    // Find customer by email
    const { result: customerResult } = await client.customersApi.searchCustomers({
      query: {
        filter: {
          emailAddress: { exact: email }
        }
      }
    });

    if (!customerResult.customers || customerResult.customers.length === 0) {
      return res.json({ bookings: [], source: 'square' });
    }

    const customerId = customerResult.customers[0].id;

    // List bookings for this customer
    const { result: bookingResult } = await client.bookingsApi.listBookings({
      locationId,
      customerId,
      startAtMin: new Date().toISOString() // Only future bookings
    });

    const bookings = (bookingResult.bookings || []).map(b => ({
      id: b.id,
      status: b.status,
      startAt: b.startAt,
      duration: b.appointmentSegments?.[0]?.durationMinutes || 60,
      createdAt: b.createdAt
    }));

    return res.json({ bookings, source: 'square' });
  } catch (err) {
    console.error('Square bookings lookup error:', err.message);
    return res.status(500).json({ error: 'Could not look up bookings. Please call (828) 270-3535.' });
  }
};
