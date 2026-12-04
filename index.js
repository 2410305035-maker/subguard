const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 5000;
const DATA_FILE = path.join(__dirname, 'data.json');

app.use(cors());
app.use(express.json());

/**
 * Reads subscriptions array from local data.json.
 * Initializes an empty JSON array file if it does not exist.
 */
function readSubscriptions() {
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2), 'utf8');
    return [];
  }
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const parsed = JSON.parse(raw || '[]');
  return Array.isArray(parsed) ? parsed : [];
}

/**
 * Persists the subscriptions array back to data.json.
 */
function writeSubscriptions(subscriptions) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(subscriptions, null, 2) + '\n', 'utf8');
}

/**
 * Validates incoming subscription creation payload.
 */
function validateSubscription(body) {
  if (!body || typeof body !== 'object') {
    return 'Request body must be a JSON object.';
  }

  const { name, cost, billingCycle, nextRenewalDate, category } = body;

  if (typeof name !== 'string' || !name.trim()) {
    return 'Subscription name is required.';
  }

  const numericCost = Number(cost);
  if (!Number.isFinite(numericCost) || numericCost <= 0) {
    return 'Cost must be a positive number.';
  }

  if (billingCycle !== 'monthly' && billingCycle !== 'yearly') {
    return 'Billing cycle must be either "monthly" or "yearly".';
  }

  if (typeof nextRenewalDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(nextRenewalDate)) {
    return 'Next renewal date must be a valid YYYY-MM-DD date string.';
  }

  const [year, month, day] = nextRenewalDate.split('-').map(Number);
  const parsedDate = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.getUTCFullYear() !== year ||
    parsedDate.getUTCMonth() !== month - 1 ||
    parsedDate.getUTCDate() !== day
  ) {
    return 'Next renewal date is not a valid calendar date.';
  }

  if (typeof category !== 'string' || !category.trim()) {
    return 'Category is required.';
  }

  return null;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/subscriptions', (_req, res) => {
  try {
    const subscriptions = readSubscriptions();
    res.json(subscriptions);
  } catch (err) {
    console.error('Failed to read subscriptions:', err);
    res.status(500).json({ error: 'Failed to load subscriptions.' });
  }
});

app.post('/api/subscriptions', (req, res) => {
  const validationError = validateSubscription(req.body);
  if (validationError) {
    return res.status(400).json({ error: validationError });
  }

  try {
    const subscriptions = readSubscriptions();
    const newSubscription = {
      id: `sub-${crypto.randomUUID()}`,
      name: req.body.name.trim(),
      cost: Math.round(Number(req.body.cost) * 100) / 100,
      billingCycle: req.body.billingCycle,
      nextRenewalDate: req.body.nextRenewalDate,
      category: req.body.category.trim(),
    };

    subscriptions.push(newSubscription);
    writeSubscriptions(subscriptions);
    res.status(201).json(newSubscription);
  } catch (err) {
    console.error('Failed to save subscription:', err);
    res.status(500).json({ error: 'Failed to save subscription.' });
  }
});

app.delete('/api/subscriptions/:id', (req, res) => {
  const { id } = req.params;

  try {
    const subscriptions = readSubscriptions();
    const index = subscriptions.findIndex((sub) => sub.id === id);

    if (index === -1) {
      return res.status(404).json({ error: 'Subscription not found.' });
    }

    const [deleted] = subscriptions.splice(index, 1);
    writeSubscriptions(subscriptions);
    res.json({ message: 'Subscription cancelled.', deleted });
  } catch (err) {
    console.error('Failed to delete subscription:', err);
    res.status(500).json({ error: 'Failed to delete subscription.' });
  }
});

app.listen(PORT, () => {
  console.log(`SubGuard API server listening on port ${PORT}`);
});
