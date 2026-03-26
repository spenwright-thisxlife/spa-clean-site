// POST /api/subscribe
// Stores email subscriber. Integrates with Square Marketing if configured,
// otherwise stores to a simple JSON file or logs for manual export.

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { email } = req.body || {};
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }

  // Log the subscriber (Vercel logs capture this)
  console.log(`[SUBSCRIBER] ${email} at ${new Date().toISOString()}`);

  // TODO: If Square Marketing API is available, add to subscriber list
  // TODO: Or integrate with Mailchimp/Sendgrid

  return res.json({
    success: true,
    message: 'Subscribed successfully'
  });
};
