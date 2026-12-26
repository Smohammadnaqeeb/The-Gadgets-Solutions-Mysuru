-- =============================================================================
-- 0012 Verified business profile (supplied by the business owner, 2026-12-27)
-- =============================================================================
-- Data-only migration: updates the central business_settings rows. It does
-- not touch customers, bookings, repairs or demo catalogue data. Everything
-- here remains editable by the owner in Admin → Settings.
--
-- NOT set (not supplied, so not invented): email, WhatsApp number, map embed,
-- Google Place ID, coordinates, founding year, description.
-- Demo mode is left ON (demo prices/services are still in place).
-- =============================================================================

insert into public.business_settings (key, value, is_public, description) values
  ('business.profile', jsonb_build_object(
      'name', 'The Gadgets Solutions',
      'name_verified', true,
      'tagline', 'Smartphone repair in Mysuru',
      'city', 'Mysuru',
      'region', 'Karnataka',
      'country', 'IN',
      'postal_code', '570029',
      'founded_year', null,
      'description', null
   ), true, 'Business identity (verified by the owner on 2026-12-27).'),
  ('business.contact', jsonb_build_object(
      'phone', '+917090520418',
      'whatsapp', null,
      'email', null,
      'address', 'No. 45/1, Bannur Road, opposite Teresian College, Shakti Nagar, Shakthinagar, Mysuru, Karnataka 570029, India',
      'maps_url', 'https://share.google/QIucv3ZOx8I07AzaR',
      'maps_embed_url', null,
      'google_place_id', null,
      'google_profile_url', null,
      'latitude', null,
      'longitude', null
   ), true, 'Contact details supplied by the owner on 2026-12-27. Email and WhatsApp not provided.'),
  ('business.hours', '[
      {"day":"mon","open":"09:00","close":"22:00"},
      {"day":"tue","open":"09:00","close":"22:00"},
      {"day":"wed","open":"09:00","close":"22:00"},
      {"day":"thu","open":"09:00","close":"22:00"},
      {"day":"fri","open":"09:00","close":"22:00"},
      {"day":"sat","open":"09:00","close":"22:00"},
      {"day":"sun","open":"09:00","close":"22:00"}
   ]'::jsonb, true, 'Opening hours supplied by the owner: every day, 9 AM to 10 PM.')
on conflict (key) do update
  set value = excluded.value,
      description = excluded.description,
      is_public = true,
      updated_at = now();
