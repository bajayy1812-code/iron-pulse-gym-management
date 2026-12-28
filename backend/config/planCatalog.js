/**
 * Server-side source of truth for membership plan pricing.
 * The client selects a plan name; the server always looks up the price here.
 * Never trust a price or amount sent from the frontend.
 */
const PLAN_CATALOG = {
  Basic: {
    monthlyPrice: 999,
    features: ['Gym floor access', 'Locker room access'],
  },
  Standard: {
    monthlyPrice: 1999,
    features: ['Gym floor access', 'Group classes', 'Locker room access'],
  },
  Premium: {
    monthlyPrice: 2999,
    features: ['Gym floor access', 'Group classes', '1 trainer session/month', 'Diet plan'],
  },
  Elite: {
    monthlyPrice: 4999,
    features: ['Gym floor access', 'Unlimited classes', 'Dedicated trainer', 'Diet plan', 'Progress tracking'],
  },
};

const getPlanPrice = (planName, durationMonths = 1) => {
  if (typeof planName !== 'string' || !Object.hasOwn(PLAN_CATALOG, planName)) return null;
  const plan = PLAN_CATALOG[planName];
  if (!plan) return null;
  return plan.monthlyPrice * durationMonths;
};

module.exports = { PLAN_CATALOG, getPlanPrice };
