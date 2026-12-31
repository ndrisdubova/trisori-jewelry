export const COUNTRIES = [
  { code: 'XK', name: 'Kosovo', price: 3 },
  { code: 'AL', name: 'Albania', price: 6 },
];

export const DEFAULT_COUNTRY = 'XK';

export const countryOf = (code) => COUNTRIES.find((c) => c.code === code) ?? null;

export const deliveryFor = (code) => (countryOf(code) ?? countryOf(DEFAULT_COUNTRY)).price;

export const LOWEST_DELIVERY = Math.min(...COUNTRIES.map((c) => c.price));
