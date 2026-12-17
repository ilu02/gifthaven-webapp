export const EVENT_TYPES = ['Birthday', 'Dinner', 'Baby Shower', 'Picnic', 'Engagement', 'Surprise', 'Other'] as const;
export const VENUE_TYPES = ['Indoor', 'Outdoor', 'Not sure yet'] as const;
export const EVENT_STYLES = ['Elegant', 'Romantic', 'Minimal', 'Colourful', 'Luxury', 'Kids', 'Surprise Me', 'Other'] as const;
export const BUDGETS = ['Under K1,000', 'K1,000 - K2,500', 'K2,500 - K5,000', 'K5,000 - K10,000', 'K10,000+', 'Not sure yet'] as const;

// Used only while Supabase is not connected. Connected forms use active rows
// returned by getActiveServices(), including their IDs and display order.
export const PREVIEW_SERVICES = [
  'Birthday Setup', 'Dinner Setup', 'Baby Shower', 'Picnic Setup',
  'Table Setup', 'Backdrop', 'Balloons', 'Flowers', 'Room Décor',
  'Gift Packaging', 'Full Event Setup', 'Other',
] as const;
