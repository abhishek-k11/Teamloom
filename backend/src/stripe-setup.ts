import 'dotenv/config';
import * as fs from 'fs';
import * as path from 'path';
import Stripe from 'stripe';

/**
 * Creates the paid plans in your Stripe account and saves their IDs in .env.
 * Safe to run again: it reuses what it created before.
 */
const PLANS = [
  { id: 'pro', name: 'Teamloom Pro', amount: 2900, env: 'STRIPE_PRICE_ID_PRO' },
  { id: 'enterprise', name: 'Teamloom Enterprise', amount: 9900, env: 'STRIPE_PRICE_ID_ENTERPRISE' },
];
const ENV_FILE = path.join(__dirname, '..', '.env');

function saveToEnv(values: Record<string, string>): void {
  let text = fs.readFileSync(ENV_FILE, 'utf8');
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  for (const [key, value] of Object.entries(values)) {
    const line = new RegExp(`^${key}=.*$`, 'm');
    text = line.test(text)
      ? text.replace(line, `${key}=${value}`)
      : `${text.trimEnd()}${eol}${key}=${value}${eol}`;
  }
  fs.writeFileSync(ENV_FILE, text);
}

async function main(): Promise<void> {
  const key = process.env.STRIPE_SECRET_KEY ?? '';
  if (!key) {
    throw new Error('Add your Stripe secret key to backend/.env as STRIPE_SECRET_KEY first.');
  }
  if (key.startsWith('pk_')) {
    throw new Error('That is the publishable key (pk_). Use the secret key (sk_test_).');
  }
  if (!/^(sk|rk)_test_/.test(key) && !process.argv.includes('--live')) {
    throw new Error('This is a live key, which takes real money. Use a test key (sk_test_), or add --live.');
  }

  const stripe = new Stripe(key);
  const ids: Record<string, string> = {};
  const products: { product: string; prices: string[] }[] = [];

  for (const plan of PLANS) {
    const lookupKey = `teamloom_${plan.id}_monthly`;
    const found = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
    const price =
      found.data[0] ??
      (await stripe.prices.create({
        currency: 'usd',
        unit_amount: plan.amount,
        recurring: { interval: 'month' },
        lookup_key: lookupKey,
        product_data: { name: plan.name },
      }));
    ids[plan.env] = price.id;
    products.push({ product: price.product as string, prices: [price.id] });
    console.log(`${found.data[0] ? 'Found' : 'Created'} ${plan.name}: ${price.id}`);
  }

  let portal = process.env.STRIPE_PORTAL_CONFIGURATION_ID;
  if (!portal) {
    const configuration = await stripe.billingPortal.configurations.create({
      business_profile: { headline: 'Manage your Teamloom plan' },
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: 'at_period_end' },
        subscription_update: {
          enabled: true,
          default_allowed_updates: ['price'],
          // Charge the difference at once; Stripe's default would wait a month
          proration_behavior: 'always_invoice',
          products,
        },
      },
    });
    portal = configuration.id;
    console.log(`Created the billing portal: ${portal}`);
  }
  ids.STRIPE_PORTAL_CONFIGURATION_ID = portal;

  if (fs.existsSync(ENV_FILE)) {
    saveToEnv(ids);
    console.log('Saved to backend/.env. Restart the backend to use it.');
  } else {
    console.log('Add these to your environment:');
    for (const [name, value] of Object.entries(ids)) console.log(`  ${name}=${value}`);
  }
}

main().catch((err: Error) => {
  console.error(`Stripe setup failed: ${err.message}`);
  process.exit(1);
});
