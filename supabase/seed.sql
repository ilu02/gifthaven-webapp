-- Public reference data only. No customer records or invented reviews.
-- The migration also installs these rows so db push works without --include-seed.
insert into public.services (name, slug, description, display_order) values
  ('Birthday Setup', 'birthday-setup', 'A celebration styled around you.', 10),
  ('Dinner Setup', 'dinner-setup', 'A thoughtful setting for a special meal.', 20),
  ('Baby Shower', 'baby-shower', 'A warm welcome for a little one.', 30),
  ('Picnic Setup', 'picnic-setup', 'A charming outdoor setting.', 40),
  ('Table Setup', 'table-setup', 'Place settings and table styling.', 50),
  ('Backdrop', 'backdrop', 'A focal point for your celebration.', 60),
  ('Balloons', 'balloons', 'Balloon styling for your chosen theme.', 70),
  ('Flowers', 'flowers', 'Floral touches for your event.', 80),
  ('Room Décor', 'room-decor', 'Transform a room for a special occasion.', 90),
  ('Gift Packaging', 'gift-packaging', 'Beautiful presentation for a gift.', 100),
  ('Full Event Setup', 'full-event-setup', 'A complete setup tailored to your event.', 110),
  ('Other', 'other', 'Tell us about another service you need.', 120)
on conflict (slug) do nothing;
