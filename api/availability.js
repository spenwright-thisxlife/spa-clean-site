// GET /api/availability?serviceId=xxx&date=2025-04-15
// Returns available time slots for a given service and date
// Falls back to generated slots based on business hours

const { Client, Environment } = require('square');

function generateFallbackSlots(dateStr) {
  // Business hours: Mon-Fri 9am-5pm, no weekends
  const date = new Date(dateStr + 'T00:00:00');
  const dayOfWeek = date.getDay();

  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return []; // Closed weekends
  }

  const slots = [];
  // Generate hourly slots from 9am to 4pm (last slot starts at 4pm for 1hr service)
  for (let hour = 9; hour <= 16; hour++) {
    const h = hour.toString().padStart(2, '0');
    slots.push({
      startAt: `${dateStr}T${h}:00:00-04:00`,
      available: true,
      displayTime: hour > 12 ? `${hour - 12}:00 PM` : `${hour}:00 AM`
    });
  }
  return slots;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const { serviceId, date } = req.query;
  if (!date) {
    return res.status(400).json({ error: 'date parameter is required (YYYY-MM-DD)' });
  }

  const token = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID || 'L14VYX37ECK3W';

  if (!token) {
    return res.json({ slots: generateFallbackSlots(date), source: 'fallback' });
  }

  try {
    const client = new Client({
      accessToken: token,
      environment: (process.env.SQUARE_ENVIRONMENT || 'production') === 'production'
        ? Environment.Production
        : Environment.Sandbox
    });

    // Search for available booking slots
    const startDate = new Date(date + 'T09:00:00-04:00');
    const endDate = new Date(date + 'T17:00:00-04:00');

    const { result } = await client.bookingsApi.searchAvailability({
      query: {
        filter: {
          startAtRange: {
            startAt: startDate.toISOString(),
            endAt: endDate.toISOString()
          },
          locationId,
          segmentFilters: serviceId ? [{
            serviceVariationId: serviceId
          }] : undefined
        }
      }
    });

    const slots = (result.availabilities || []).map(avail => {
      const start = new Date(avail.startAt);
      const hour = start.getHours();
      const min = start.getMinutes();
      const ampm = hour >= 12 ? 'PM' : 'AM';
      const h = hour > 12 ? hour - 12 : hour;
      const m = min.toString().padStart(2, '0');
      return {
        startAt: avail.startAt,
        available: true,
        displayTime: `${h}:${m} ${ampm}`,
        appointmentSegments: avail.appointmentSegments
      };
    });

    return res.json({ slots, source: 'square' });
  } catch (err) {
    console.error('Square availability error:', err.message);
    return res.json({ slots: generateFallbackSlots(date), source: 'fallback' });
  }
};
