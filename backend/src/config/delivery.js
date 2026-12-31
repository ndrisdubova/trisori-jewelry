export const COUNTRIES = {
  XK: { name: 'Kosova', price: 3 },
  AL: { name: 'Shqipëria', price: 6 },
};

export const COUNTRY_CODES = Object.keys(COUNTRIES);

export const deliveryFor = (code) => COUNTRIES[code]?.price ?? COUNTRIES.XK.price;

export const countryName = (code) => COUNTRIES[code]?.name ?? '';
