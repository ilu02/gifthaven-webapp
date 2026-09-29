import { collectionPhotos } from './collections';

function validatedPublicSiteUrl(value: string | undefined): string {
  if (!value) return '';
  try { const url = new URL(value); return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)) ? url.origin : ''; } catch { return ''; }
}

export const site = {
  name: 'GiftHeaven',
  location: 'Lusaka, Zambia',
  instagram: 'https://www.instagram.com/giftheaven.zm/',
  instagramHandle: '@giftheaven.zm',
  // Only a verified business number should be put in this public Vite variable.
  whatsappNumber: import.meta.env.VITE_WHATSAPP_NUMBER?.replace(/\D/g, '') ?? '',
  email: import.meta.env.VITE_CONTACT_EMAIL?.trim() ?? '',
  phone: import.meta.env.VITE_CONTACT_PHONE?.trim().replace(/[^+0-9]/g, '') ?? '',
  publicSiteUrl: validatedPublicSiteUrl(import.meta.env.VITE_SITE_URL || import.meta.env.VITE_PUBLIC_SITE_URL),
};

export type PortfolioItem = {
  id: string;
  title: string;
  category: string;
  description: string;
  image: string;
};

export const portfolio: PortfolioItem[] = [
  { id: 'birthday-black-gold', title: 'A celebration in black and gold', category: 'Birthdays', description: 'An indoor birthday table with black and gold accents, white flowers and a balloon backdrop.', image: '/images/birthday-black-gold.jpg' },
  { id: 'garden-picnic-ivory', title: 'Under the open sky', category: 'Picnics', description: 'A white picnic tent with soft cushions, a low table and an umbrella in a leafy garden.', image: '/images/garden-picnic-ivory.jpg' },
  { id: 'baby-shower-cream-gold', title: 'A little one to celebrate', category: 'Baby Showers', description: 'A baby shower table with cream and gold details, flowers and a balloon backdrop.', image: '/images/baby-shower-cream-gold.jpg' },
  { id: 'rooftop-birthday-lunch', title: 'Lunch above the city', category: 'Birthdays', description: 'A rooftop birthday lunch with red flowers, white table linens and a balloon backdrop.', image: '/images/rooftop-birthday-lunch.jpg' },
  { id: 'fiftieth-birthday-table', title: 'A golden milestone', category: 'Birthdays', description: 'An elegant fiftieth birthday table with gold and black details in a warmly lit venue.', image: '/images/fiftieth-birthday-table.jpg' },
  { id: 'burgundy-birthday-dinner', title: 'An evening to remember', category: 'Birthdays', description: 'A burgundy birthday dinner table with softly glowing lamps and a balloon backdrop.', image: '/images/burgundy-birthday-dinner.jpg' },
  { id: 'garden-picnic-pink', title: 'A little blush, a lot of joy', category: 'Picnics', description: 'A pink picnic setup with a white tent, flowers and a low table beneath a garden tree.', image: '/images/garden-picnic-pink.jpg' },
  ...collectionPhotos,
];

export const services = [
  { name: 'Birthday Setups', description: 'A celebration styled around you, from a beautiful birthday lunch to an intimate evening gathering.' },
  { name: 'Dinner Setups', description: 'Thoughtful tables, lovely details and the right atmosphere for sharing a special meal.' },
  { name: 'Baby Showers', description: 'Soft colours and personal touches to celebrate a little one on the way.' },
  { name: 'Picnics', description: 'Cosy cushions, charming tables and a little escape into the outdoors.' },
  { name: 'Table Setups', description: 'Bring your table together with coordinated place settings and carefully considered details.' },
  { name: 'Backdrops', description: 'A beautiful focal point for your celebration and the memories you take home.' },
  { name: 'Room Décor', description: 'Turn an everyday room into a space that feels like a lovely surprise.' },
  { name: 'Gift Packaging', description: 'Thoughtful presentation that makes the moment of giving feel even more special.' },
  { name: 'Custom Events', description: 'Have something different in mind? Share your idea and let us imagine the possibilities together.' },
];
