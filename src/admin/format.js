// Formatting helpers for the admin pages.
// Euros. Whole amounts show no cents (€420), others two (€918.50).
const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2 });
export const money = (n = 0) => (Number.isInteger(n || 0) ? whole : exact).format(n || 0);

export const dateTime = (ts) =>
  new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

export const date = (ts) => new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
