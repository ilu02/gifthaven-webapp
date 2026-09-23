export const site = {
  name: 'GiftHeaven',
  location: 'Lusaka, Zambia',
  instagram: 'https://www.instagram.com/giftheaven.zm/',
  instagramHandle: '@giftheaven.zm',
  // Add the business owner's verified international number before enabling WhatsApp.
  whatsappNumber: '',
  email: '',
};

export type PortfolioItem = {
  id: string;
  title: string;
  category: string;
  description: string;
  crop: string;
};

export const portfolio: PortfolioItem[] = [
  { id: 'pink', title: 'A little blush, a lot of joy', category: 'Birthday styling', description: 'A pink and ivory table with gold place settings, flowers and a birthday backdrop.', crop: '256 311 239 246' },
  { id: 'picnic', title: 'Under the open sky', category: 'Garden picnics', description: 'A low picnic table, soft cushions and a white tent in a leafy garden.', crop: '4 305 241 252' },
  { id: 'gold', title: 'Golden little details', category: 'Table settings', description: 'White plates, gold accents and delicate lamps on a garden table.', crop: '256 610 239 279' },
  { id: 'candlelight', title: 'An evening to remember', category: 'Dinner setups', description: 'A burgundy dinner table with softly glowing lamps and a balloon backdrop.', crop: '5 940 239 283' },
  { id: 'garden', title: 'Gather in the garden', category: 'Outdoor celebrations', description: 'A long white and gold table set beneath leafy garden trees.', crop: '5 608 239 281' },
  { id: 'roses', title: 'Say it with roses', category: 'Romantic details', description: 'Red roses and pink place settings create a warm, intimate dinner table.', crop: '256 1279 239 277' },
  { id: 'backdrop', title: 'A beautiful beginning', category: 'Backdrops & styling', description: 'A white floral backdrop, garden aisle and elegant gold-framed seating.', crop: '505 940 239 283' },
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
