// GET /api/services
// Returns the list of bookable services from Square Catalog
// Falls back to hardcoded services if Square is unavailable

const { Client, Environment } = require('square');

const FALLBACK_SERVICES = [
  {
    id: 'vip-membership',
    name: 'VIP Membership',
    description: "Service 3 days a week — A Rental's Best Friend (& value)! Limited time, only 5 slots available.",
    price: 20000, // cents
    duration: 55,
    category: 'membership',
    badge: 'Best Value'
  },
  {
    id: 'water-balance-customer-chems',
    name: 'Hot Tub Water Balance',
    description: "Complete water chemistry balancing using your own chemicals. 1-hour visit with full inspection and photo documentation.",
    price: 7500,
    duration: 60,
    category: 'maintenance',
    variant: 'Customer Chemicals'
  },
  {
    id: 'water-balance-spa-clean-chems',
    name: 'Hot Tub Water Balance',
    description: "Complete water chemistry balancing using Spa Clean's professional-grade chemicals. 1-hour visit with full inspection and photo documentation.",
    price: 9000,
    duration: 60,
    category: 'maintenance',
    variant: 'Spa Clean Chemicals',
    badge: 'Most Popular'
  },
  {
    id: 'drain-refill',
    name: 'Drain & Refill',
    description: "Full spa treatment from beginning to end. Complete drain, clean, and refill with fresh water chemistry balancing.",
    price: 26000,
    duration: 180,
    category: 'deep-service'
  },
  {
    id: 'deep-clean',
    name: "Deep Clean",
    tagline: "Nasty ol' tub.. Ewww... Let's clean it!",
    description: "The full restoration for neglected tubs. Green water, critters, buildup — we've seen it all and we'll make it shine.",
    price: 42500,
    duration: 180,
    category: 'deep-service',
    badge: 'Heavy Duty'
  }
];

module.exports = async (req, res) => {
  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const token = process.env.SQUARE_ACCESS_TOKEN;
  const locationId = process.env.SQUARE_LOCATION_ID || 'L14VYX37ECK3W';

  if (!token) {
    // No Square credentials configured — return fallback
    return res.json({ services: FALLBACK_SERVICES, source: 'fallback' });
  }

  try {
    const client = new Client({
      accessToken: token,
      environment: (process.env.SQUARE_ENVIRONMENT || 'production') === 'production'
        ? Environment.Production
        : Environment.Sandbox
    });

    // Fetch catalog items of type APPOINTMENTS_SERVICE
    const { result } = await client.catalogApi.searchCatalogItems({
      productTypes: ['APPOINTMENTS_SERVICE']
    });

    if (!result.items || result.items.length === 0) {
      return res.json({ services: FALLBACK_SERVICES, source: 'fallback' });
    }

    const services = result.items.map(item => {
      const variation = item.itemData?.variations?.[0];
      const serviceData = variation?.itemVariationData;
      return {
        id: item.id,
        name: item.itemData?.name || 'Service',
        description: item.itemData?.description || '',
        price: Number(serviceData?.priceMoney?.amount || 0),
        duration: serviceData?.serviceDuration ? Number(serviceData.serviceDuration) / 60000 : 60,
        category: 'service'
      };
    });

    return res.json({ services, source: 'square' });
  } catch (err) {
    console.error('Square API error:', err.message);
    return res.json({ services: FALLBACK_SERVICES, source: 'fallback' });
  }
};
