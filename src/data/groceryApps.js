// Location → grocery app routing. Each app knows how to build a search URL.
const q = (s) => encodeURIComponent(s);

export const LOCATIONS = [
  { id: 'india', flag: '🇮🇳', label: 'India' },
  { id: 'us', flag: '🇺🇸', label: 'United States' },
  { id: 'uk', flag: '🇬🇧', label: 'UK' },
  { id: 'canada', flag: '🇨🇦', label: 'Canada' },
  { id: 'australia', flag: '🇦🇺', label: 'Australia' },
  { id: 'uae', flag: '🇦🇪', label: 'UAE' },
  { id: 'other', flag: '🌍', label: 'Other' },
];

export const locationLabel = (id) => LOCATIONS.find((l) => l.id === id)?.label || 'Other';
export const isAbroad = (location) => !!location && location !== 'india';

export const GROCERY_APPS_BY_LOCATION = {
  india: [
    { id: 'blinkit', label: 'Blinkit', home: 'https://blinkit.com/', search: (s) => `https://blinkit.com/s/?q=${q(s)}` },
    { id: 'zepto', label: 'Zepto', home: 'https://www.zeptonow.com/', search: (s) => `https://www.zeptonow.com/search?query=${q(s)}` },
  ],
  us: [
    { id: 'instacart', label: 'Instacart', home: 'https://www.instacart.com/', search: (s) => `https://www.instacart.com/search?q=${q(s)}` },
    { id: 'walmart', label: 'Walmart', home: 'https://www.walmart.com/', search: (s) => `https://www.walmart.com/search?q=${q(s)}` },
    { id: 'amazonfresh', label: 'Amazon Fresh', home: 'https://www.amazon.com/alm/storefront?almBrandId=QW1hem9uIEZyZXNo', search: (s) => `https://www.amazon.com/s?k=${q(s)}&i=amazonfresh` },
  ],
  uk: [
    { id: 'tesco', label: 'Tesco', home: 'https://www.tesco.com/groceries/', search: (s) => `https://www.tesco.com/groceries/en-GB/search?query=${q(s)}` },
    { id: 'sainsburys', label: "Sainsbury's", home: 'https://www.sainsburys.co.uk/', search: (s) => `https://www.sainsburys.co.uk/gol-ui/SearchResults/${q(s)}` },
    { id: 'asda', label: 'ASDA', home: 'https://groceries.asda.com/', search: (s) => `https://groceries.asda.com/search/${q(s)}` },
  ],
  canada: [
    { id: 'loblaws', label: 'Loblaws', home: 'https://www.loblaws.ca/', search: (s) => `https://www.loblaws.ca/search?search-bar=${q(s)}` },
    { id: 'walmartca', label: 'Walmart Canada', home: 'https://www.walmart.ca/', search: (s) => `https://www.walmart.ca/search?q=${q(s)}` },
  ],
  australia: [
    { id: 'woolworths', label: 'Woolworths', home: 'https://www.woolworths.com.au/', search: (s) => `https://www.woolworths.com.au/shop/search/products?searchTerm=${q(s)}` },
    { id: 'coles', label: 'Coles', home: 'https://www.coles.com.au/', search: (s) => `https://www.coles.com.au/search/products?q=${q(s)}` },
  ],
  uae: [
    { id: 'carrefour', label: 'Carrefour', home: 'https://www.carrefouruae.com/', search: (s) => `https://www.carrefouruae.com/mafuae/en/search?keyword=${q(s)}` },
    { id: 'noonminutes', label: 'Noon Minutes', home: 'https://minutes.noon.com/', search: (s) => `https://minutes.noon.com/uae-en/search/?q=${q(s)}` },
  ],
  other: [
    { id: 'amazon', label: 'Amazon', home: 'https://www.amazon.com/', search: (s) => `https://www.amazon.com/s?k=${q(s)}` },
    { id: 'instacart', label: 'Instacart', home: 'https://www.instacart.com/', search: (s) => `https://www.instacart.com/search?q=${q(s)}` },
  ],
};

export const appsForLocation = (location) =>
  GROCERY_APPS_BY_LOCATION[location] || GROCERY_APPS_BY_LOCATION.india;

// Resolve the user's chosen app, falling back to the first app for their location.
export const resolveGroceryApp = (location, appId) => {
  const apps = appsForLocation(location);
  return apps.find((a) => a.id === appId) || apps[0];
};
