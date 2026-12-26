-- =============================================================================
-- DEMO SEED DATA — NOT REAL BUSINESS INFORMATION
-- =============================================================================
-- Everything below is demonstration data so the application can be developed
-- and tested before the business supplies real details. Every catalogue/price/
-- booking row has is_demo = true and the UI labels it as "Demo".
--   * No contact details, address, hours, reviews or photos are seeded: those
--     must come from the business. The site shows "not yet configured" states.
--   * Prices are illustrative placeholders, NOT the shop's prices.
-- Replace via the admin dashboard, or delete with:
--   delete from public.service_prices where is_demo; (etc.)
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Business settings (placeholders; is_public = readable by the website)
-- ---------------------------------------------------------------------------
insert into public.business_settings (key, value, is_public, description) values
  ('business.profile', jsonb_build_object(
      'name', 'The Gadgets Solutions',
      'name_verified', false,
      'tagline', 'Smartphone repair in Mysuru',
      'city', 'Mysuru',
      'region', 'Karnataka',
      'country', 'IN',
      'postal_code', null,
      'founded_year', null,
      'description', null
   ), true, 'Business identity. name_verified=false until confirmed by the owner.'),
  ('business.contact', jsonb_build_object(
      'phone', null, 'whatsapp', null, 'email', null, 'address', null,
      'maps_url', null, 'maps_embed_url', null, 'google_place_id', null,
      'google_profile_url', null, 'latitude', null, 'longitude', null
   ), true, 'Verified contact details. NULL = not yet provided (shown as unavailable).'),
  ('business.hours', 'null'::jsonb, true, 'Opening hours: [{day:"mon", open:"10:00", close:"20:00"}] or null if unknown.'),
  ('business.service_area', 'null'::jsonb, true, 'Service/pickup coverage description.'),
  ('features', jsonb_build_object(
      'pickup_enabled', false,
      'online_payments_enabled', false,
      'whatsapp_enabled', false,
      'ai_assistant_enabled', false,
      'customer_accounts_enabled', true
   ), true, 'Feature flags. Integrations also require server credentials.'),
  ('booking.reference_prefix', '"TGS"', false, 'Prefix for booking/repair references.'),
  ('booking.max_advance_days', '60', true, 'How far ahead customers may book.'),
  ('booking.time_slots', '[
      {"id":"slot-1","label":"10:00 AM – 12:00 PM"},
      {"id":"slot-2","label":"12:00 PM – 2:00 PM"},
      {"id":"slot-3","label":"2:00 PM – 4:00 PM"},
      {"id":"slot-4","label":"4:00 PM – 6:00 PM"},
      {"id":"slot-5","label":"6:00 PM – 8:00 PM"}
   ]', true, 'DEMO time slots — replace once real opening hours are known.'),
  ('site.demo_mode', 'true', true, 'When true, the website shows a "demo data" notice.'),
  ('pricing.disclaimer', '"Prices are indicative. The final quotation is confirmed after a technician physically inspects your device."', true, 'Shown wherever prices appear.'),
  ('inventory.low_stock_notify', 'true', false, 'Show low-stock alerts in the dashboard.')
on conflict (key) do nothing;

-- ---------------------------------------------------------------------------
-- Brands (the nine brands requested in the brief)
-- ---------------------------------------------------------------------------
insert into public.phone_brands (slug, name, sort_order, is_demo) values
  ('apple', 'Apple iPhone', 1, true),
  ('samsung', 'Samsung', 2, true),
  ('oneplus', 'OnePlus', 3, true),
  ('vivo', 'Vivo', 4, true),
  ('oppo', 'Oppo', 5, true),
  ('xiaomi', 'Xiaomi', 6, true),
  ('redmi', 'Redmi', 7, true),
  ('realme', 'Realme', 8, true),
  ('google-pixel', 'Google Pixel', 9, true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- Models (demo selection). tier 1–4 drives the illustrative demo prices only.
-- ---------------------------------------------------------------------------
create temporary table demo_models (brand text, slug text, name text, series text, year int, tier int, sort int);
insert into demo_models values
  ('apple', 'iphone-16-pro-max', 'iPhone 16 Pro Max', 'iPhone 16', 2024, 4, 1),
  ('apple', 'iphone-16-pro', 'iPhone 16 Pro', 'iPhone 16', 2024, 4, 2),
  ('apple', 'iphone-16', 'iPhone 16', 'iPhone 16', 2024, 3, 3),
  ('apple', 'iphone-15-pro', 'iPhone 15 Pro', 'iPhone 15', 2023, 4, 4),
  ('apple', 'iphone-15', 'iPhone 15', 'iPhone 15', 2023, 3, 5),
  ('apple', 'iphone-14', 'iPhone 14', 'iPhone 14', 2022, 3, 6),
  ('apple', 'iphone-13', 'iPhone 13', 'iPhone 13', 2021, 3, 7),
  ('apple', 'iphone-12', 'iPhone 12', 'iPhone 12', 2020, 2, 8),
  ('apple', 'iphone-11', 'iPhone 11', 'iPhone 11', 2019, 2, 9),
  ('samsung', 'galaxy-s24-ultra', 'Galaxy S24 Ultra', 'Galaxy S', 2024, 4, 1),
  ('samsung', 'galaxy-s24', 'Galaxy S24', 'Galaxy S', 2024, 3, 2),
  ('samsung', 'galaxy-s23', 'Galaxy S23', 'Galaxy S', 2023, 3, 3),
  ('samsung', 'galaxy-a55', 'Galaxy A55', 'Galaxy A', 2024, 2, 4),
  ('samsung', 'galaxy-a35', 'Galaxy A35', 'Galaxy A', 2024, 2, 5),
  ('samsung', 'galaxy-a15', 'Galaxy A15', 'Galaxy A', 2023, 1, 6),
  ('samsung', 'galaxy-m34', 'Galaxy M34', 'Galaxy M', 2023, 1, 7),
  ('oneplus', 'oneplus-12', 'OnePlus 12', 'Number', 2024, 3, 1),
  ('oneplus', 'oneplus-12r', 'OnePlus 12R', 'Number', 2024, 2, 2),
  ('oneplus', 'oneplus-11', 'OnePlus 11', 'Number', 2023, 2, 3),
  ('oneplus', 'nord-ce-4', 'Nord CE 4', 'Nord', 2024, 1, 4),
  ('vivo', 'vivo-v30', 'Vivo V30', 'V', 2024, 2, 1),
  ('vivo', 'vivo-t3', 'Vivo T3', 'T', 2024, 1, 2),
  ('vivo', 'vivo-y28', 'Vivo Y28', 'Y', 2024, 1, 3),
  ('oppo', 'reno-11', 'Reno 11', 'Reno', 2024, 2, 1),
  ('oppo', 'f25-pro', 'F25 Pro', 'F', 2024, 1, 2),
  ('oppo', 'oppo-a79', 'Oppo A79', 'A', 2023, 1, 3),
  ('xiaomi', 'xiaomi-14', 'Xiaomi 14', 'Number', 2024, 3, 1),
  ('xiaomi', 'xiaomi-13-pro', 'Xiaomi 13 Pro', 'Number', 2023, 3, 2),
  ('redmi', 'redmi-note-13-pro', 'Redmi Note 13 Pro', 'Note', 2024, 1, 1),
  ('redmi', 'redmi-note-13', 'Redmi Note 13', 'Note', 2024, 1, 2),
  ('redmi', 'redmi-13c', 'Redmi 13C', 'Number', 2023, 1, 3),
  ('realme', 'realme-12-pro-plus', 'Realme 12 Pro+', 'Number', 2024, 2, 1),
  ('realme', 'narzo-70', 'Narzo 70', 'Narzo', 2024, 1, 2),
  ('realme', 'realme-c67', 'Realme C67', 'C', 2023, 1, 3),
  ('google-pixel', 'pixel-9-pro', 'Pixel 9 Pro', 'Pixel 9', 2024, 4, 1),
  ('google-pixel', 'pixel-9', 'Pixel 9', 'Pixel 9', 2024, 3, 2),
  ('google-pixel', 'pixel-8a', 'Pixel 8a', 'Pixel 8', 2024, 2, 3),
  ('google-pixel', 'pixel-8', 'Pixel 8', 'Pixel 8', 2023, 3, 4);

insert into public.phone_models (brand_id, slug, name, series, release_year, sort_order, is_demo)
select b.id, d.slug, d.name, d.series, d.year, d.sort, true
from demo_models d join public.phone_brands b on b.slug = d.brand
on conflict (brand_id, slug) do nothing;

-- ---------------------------------------------------------------------------
-- Repair services (descriptions are generic and make no business claims)
-- ---------------------------------------------------------------------------
insert into public.repair_services
  (slug, name, component, short_description, description, symptoms, procedure_steps, default_duration_minutes, requires_inspection, icon, sort_order, is_demo)
values
  ('display-repair', 'Display Replacement', 'screen',
   'Cracked glass, dead pixels, lines or an unresponsive touchscreen.',
   'A damaged display affects visibility, touch response and can let dust and moisture in. We assess the panel and digitiser and replace the display assembly with the part grade you choose.',
   array['Cracked or shattered glass', 'Black spots, lines or flickering', 'Touch not responding in areas', 'Blank screen while the phone still rings', 'Display bleeding or discolouration'],
   array['Check-in and visual inspection', 'Confirm the fault and the part grade with you', 'Carefully open the device and replace the display assembly', 'Reseal and test touch, brightness, True Tone/auto-brightness and sensors', 'Final quality check before handover'],
   null, false, 'smartphone', 1, true),
  ('battery-replacement', 'Battery Replacement', 'battery',
   'Fast drain, sudden shutdowns, swelling or slow charging.',
   'Lithium-ion batteries wear with every charge cycle. A worn or swollen battery can cause shutdowns and should be replaced by a technician. Never use a swollen phone — bring it in.',
   array['Battery drains quickly', 'Phone shuts down unexpectedly', 'Battery health is low', 'Back panel or screen lifting (swelling)', 'Phone heats up while charging'],
   array['Battery health and charging diagnostics', 'Safe removal of the old battery', 'Fit the replacement battery and adhesive', 'Calibration and charge/discharge test', 'Quality check'],
   null, false, 'battery-charging', 2, true),
  ('charging-port-repair', 'Charging Port Repair', 'charging_port',
   'Loose cable, intermittent charging or no charging at all.',
   'Charging problems can come from debris, a worn port, a damaged flex cable or a board-level fault. We clean and test before recommending a replacement.',
   array['Cable feels loose', 'Charges only at an angle', 'Not charging at all', 'Not detected by a computer', 'Moisture detected warning'],
   array['Inspect and clean the port', 'Test with known-good cable and charger', 'Replace the port or flex if required', 'Test charging speed and data connection', 'Quality check'],
   null, false, 'plug-zap', 3, true),
  ('camera-repair', 'Camera Repair', 'camera',
   'Blurry photos, cracked lens, focus problems or a black camera.',
   'Camera issues range from a cracked lens cover to a failed camera module. We identify which camera and component is at fault before quoting.',
   array['Blurry or hazy photos', 'Cracked camera lens glass', 'Camera app shows black screen', 'Focus hunting or shaking', 'Flash not working'],
   array['Test every camera and the flash', 'Identify lens vs. module fault', 'Replace lens glass or camera module', 'Test focus, stabilisation and video', 'Quality check'],
   null, false, 'camera', 4, true),
  ('back-glass-replacement', 'Back Glass Replacement', 'back_panel',
   'Cracked or shattered rear glass panel.',
   'Cracked back glass can cut fingers and weaken the phone''s resistance to dust and water. We replace the rear panel and check wireless charging afterwards where applicable.',
   array['Cracked rear glass', 'Sharp edges on the back', 'Wireless charging stopped after a drop'],
   array['Inspect frame and internal components', 'Remove damaged glass', 'Fit new back panel', 'Test wireless charging and cameras', 'Quality check'],
   null, false, 'layers', 5, true),
  ('speaker-repair', 'Speaker Repair', 'speaker',
   'Low, distorted or no sound from the loudspeaker.',
   'Loudspeaker faults can be caused by dirt in the mesh, liquid exposure or a failed speaker unit.',
   array['No sound from media or ringtone', 'Crackling or distorted audio', 'Very low volume'],
   array['Audio diagnostics', 'Clean the speaker mesh', 'Replace the speaker unit if required', 'Test audio at all volume levels', 'Quality check'],
   null, false, 'volume-2', 6, true),
  ('microphone-repair', 'Microphone Repair', 'microphone',
   'Callers can''t hear you, or voice recordings are muffled.',
   'Phones have several microphones. We test each one to find the faulty microphone, flex or port.',
   array['Callers can''t hear you', 'Muffled voice notes', 'Assistant does not hear commands'],
   array['Test all microphones', 'Clean microphone ports', 'Replace the microphone or flex', 'Test calls and recording', 'Quality check'],
   null, false, 'mic', 7, true),
  ('earpiece-repair', 'Earpiece Repair', 'earpiece',
   'You can''t hear callers unless on speaker.',
   'The earpiece speaker sits at the top of the display. Faults are often caused by debris or a failed unit.',
   array['Can''t hear during calls', 'Crackling call audio', 'Call audio only works on speaker'],
   array['Call audio diagnostics', 'Clean the earpiece mesh', 'Replace the earpiece speaker if required', 'Test proximity sensor and call audio', 'Quality check'],
   null, false, 'ear', 8, true),
  ('water-damage-repair', 'Water Damage Inspection & Repair', 'water_damage',
   'Inspection and treatment after liquid exposure.',
   'Liquid damage gets worse over time due to corrosion. Power the phone off and bring it in as soon as possible. The outcome cannot be known until the device is opened and inspected; we will explain findings before any repair.',
   array['Phone was dropped in water or liquid', 'Fogging under the camera or screen', 'Random behaviour after getting wet', 'Phone will not turn on after exposure'],
   array['Do not charge the phone; power it off', 'Disassembly and corrosion inspection', 'Cleaning of affected components', 'Diagnosis and quotation for parts if needed', 'Testing after treatment'],
   null, true, 'droplets', 9, true),
  ('motherboard-repair', 'Motherboard Repair', 'motherboard',
   'Board-level diagnosis for no power, boot loops and component faults.',
   'Board-level faults require careful diagnosis. Whether a board can be repaired depends on the fault found during inspection.',
   array['Phone does not power on', 'Stuck in a boot loop', 'Overheating with no clear cause', 'Several functions failed at once'],
   array['Power and current diagnostics', 'Microscope inspection of the board', 'Explain findings and options', 'Component-level repair if feasible and approved', 'Extended testing'],
   null, true, 'cpu', 10, true),
  ('network-signal-repair', 'Network & Signal Issues', 'network',
   'No service, weak signal, SIM not detected or Wi-Fi problems.',
   'Signal problems can be caused by settings, a SIM tray, an antenna or a board-level fault. We start with non-invasive checks.',
   array['No service or SIM not detected', 'Weak signal compared to other phones', 'Wi-Fi or Bluetooth not turning on', 'Calls dropping'],
   array['Settings, SIM and carrier checks', 'Inspect SIM tray and reader', 'Test antennas and connections', 'Diagnosis and quotation', 'Testing on network'],
   null, true, 'signal', 11, true),
  ('power-button-repair', 'Power Button Repair', 'buttons',
   'Stuck, unresponsive or loose power/side button.',
   'Button faults usually come from a worn switch or flex cable.',
   array['Power button not clicking', 'Button stuck or loose', 'Phone turns off by itself when pressed lightly'],
   array['Button and flex diagnostics', 'Replace the button flex or switch', 'Test all button functions', 'Quality check'],
   null, false, 'power', 12, true),
  ('volume-button-repair', 'Volume Button Repair', 'buttons',
   'Volume buttons not working, stuck or loose.',
   'Volume button problems are usually caused by a worn flex cable or switch.',
   array['Volume buttons not responding', 'Volume changes by itself', 'Buttons feel stuck'],
   array['Button and flex diagnostics', 'Replace the volume flex', 'Test buttons and mute switch', 'Quality check'],
   null, false, 'volume-1', 13, true),
  ('fingerprint-sensor-repair', 'Fingerprint Sensor Issues', 'sensors',
   'Fingerprint not recognised or the sensor is missing in settings.',
   'Fingerprint sensors are often paired to the phone''s board, and in-display sensors may be affected by screen replacement. We explain what is possible for your model before work starts.',
   array['Fingerprint not recognised', 'Sensor option missing in settings', 'Sensor stopped working after screen damage'],
   array['Sensor diagnostics', 'Check whether the sensor is board-paired', 'Repair or replace where supported', 'Enrol and test', 'Quality check'],
   null, true, 'fingerprint', 14, true),
  ('face-recognition-repair', 'Face Recognition Issues', 'sensors',
   'Face unlock not available or not working, where repair is supported.',
   'Face recognition hardware is closely tied to the phone''s board. Some faults can be repaired and some cannot; this is only confirmed after inspection.',
   array['Face unlock not available', 'Move iPhone a little lower/higher message', 'Face unlock stopped working after a drop or water exposure'],
   array['Diagnostics of the sensor array', 'Explain whether repair is possible', 'Repair where supported and approved', 'Test enrolment and unlocking'],
   null, true, 'scan-face', 15, true),
  ('software-troubleshooting', 'Software Troubleshooting', 'software',
   'Slow phone, crashes, update failures or boot problems.',
   'Many problems are software related. We diagnose and resolve software issues, and always discuss data backup before anything that could erase your data.',
   array['Phone is slow or freezing', 'Apps crashing', 'Update failed', 'Stuck on logo'],
   array['Discuss backup first', 'Diagnose the software issue', 'Update, repair or restore with your consent', 'Test and hand over'],
   null, false, 'settings', 16, true),
  ('data-recovery-assessment', 'Data Recovery Assessment', 'data',
   'Assessment of whether data can be recovered from a damaged phone.',
   'Data recovery is not always possible, especially on encrypted devices. We assess the device and tell you honestly what may be achievable before any paid work. No recovery outcome is guaranteed.',
   array['Phone won''t turn on and data isn''t backed up', 'Water-damaged phone with important photos', 'Broken screen preventing backup'],
   array['Assessment of the device condition', 'Explain realistic options and risks', 'Proceed only with your approval', 'Hand over recovered data securely if successful'],
   null, true, 'hard-drive', 17, true)
on conflict (slug) do nothing;

-- Repair options (part grades) for display and battery.
insert into public.repair_options (service_id, slug, name, part_grade, description, sort_order, is_demo)
select s.id, o.slug, o.name, o.grade::public.part_grade, o.descr, o.sort, true
from public.repair_services s
join (values
  ('display-repair', 'premium-compatible', 'Premium compatible display', 'premium', 'High-quality aftermarket display.', 1),
  ('display-repair', 'oem-grade', 'OEM-grade display', 'oem', 'Display matching original specifications.', 2),
  ('battery-replacement', 'standard', 'Standard replacement battery', 'compatible', 'New replacement battery cell.', 1)
) as o(service, slug, name, grade, descr, sort) on o.service = s.slug
on conflict (service_id, slug) do nothing;

-- ---------------------------------------------------------------------------
-- Availability matrix: which services each model supports (demo).
-- ---------------------------------------------------------------------------
insert into public.model_repair_services (model_id, service_id, is_available, is_demo)
select m.id, s.id, true, true
from public.phone_models m
join public.phone_brands b on b.id = m.brand_id
cross join public.repair_services s
where m.is_demo and s.is_demo
  -- Face ID only on iPhones; no fingerprint sensor on these iPhones.
  and not (s.slug = 'face-recognition-repair' and b.slug <> 'apple')
  and not (s.slug = 'fingerprint-sensor-repair' and b.slug = 'apple')
on conflict (model_id, service_id) do nothing;

-- ---------------------------------------------------------------------------
-- DEMO prices (illustrative only). Services that need inspection have no
-- price and show "Contact us for a quotation".
-- ---------------------------------------------------------------------------
create temporary table demo_price_base (service text, option text, t1 int, t2 int, t3 int, t4 int, minutes int, warranty int);
insert into demo_price_base values
  ('display-repair', 'premium-compatible', 2500, 4500, 8000, 14000, 90, 90),
  ('display-repair', 'oem-grade', 3800, 6800, 12000, 21000, 90, 180),
  ('battery-replacement', 'standard', 1200, 1800, 2800, 4200, 60, 90),
  ('charging-port-repair', null, 800, 1200, 1800, 2500, 60, 90),
  ('camera-repair', null, 1500, 2500, 4500, 8000, 90, 90),
  ('back-glass-replacement', null, 1000, 1800, 3000, 5000, 120, 30),
  ('speaker-repair', null, 700, 1000, 1500, 2200, 45, 90),
  ('microphone-repair', null, 600, 900, 1300, 1900, 45, 90),
  ('earpiece-repair', null, 700, 1000, 1500, 2200, 45, 90),
  ('power-button-repair', null, 600, 900, 1300, 1800, 60, 90),
  ('volume-button-repair', null, 600, 900, 1300, 1800, 60, 90),
  ('software-troubleshooting', null, 499, 499, 699, 699, 60, 0);

insert into public.service_prices (model_repair_service_id, repair_option_id, price_paise, duration_minutes, warranty_days, is_demo)
select mrs.id,
       o.id,
       (case dm.tier when 1 then p.t1 when 2 then p.t2 when 3 then p.t3 else p.t4 end)::bigint * 100,
       p.minutes,
       p.warranty,
       true
from demo_price_base p
join public.repair_services s on s.slug = p.service
left join public.repair_options o on o.service_id = s.id and o.slug = p.option
join public.model_repair_services mrs on mrs.service_id = s.id
join public.phone_models m on m.id = mrs.model_id
join public.phone_brands b on b.id = m.brand_id
join demo_models dm on dm.slug = m.slug and dm.brand = b.slug
on conflict (model_repair_service_id, repair_option_id) do nothing;

-- ---------------------------------------------------------------------------
-- FAQs (general guidance; no business-specific promises)
-- ---------------------------------------------------------------------------
insert into public.faqs (question, answer, category, sort_order, is_demo) values
  ('Is the price shown online final?', 'No. Online prices are indicative. The final quotation is confirmed after a technician physically inspects your phone, and no paid work starts without your approval.', 'pricing', 1, true),
  ('Do I need an account to book a repair?', 'No. You can book as a guest with your name and mobile number. An account lets you see all your bookings, quotations, invoices and warranties in one place.', 'booking', 2, true),
  ('How do I track my repair?', 'Use the Track Repair page with your booking reference and the mobile number you used when booking.', 'tracking', 3, true),
  ('Should I back up my phone before a repair?', 'Yes, whenever possible. Most hardware repairs do not affect your data, but a backup protects you in case the device has underlying faults.', 'general', 4, true),
  ('What should I do if my phone got wet?', 'Switch it off, do not charge it, and do not use heat to dry it. Bring it in for inspection as soon as possible — corrosion gets worse over time.', 'general', 5, true),
  ('My battery is swollen. Is it safe to use?', 'No. Stop using and charging the phone, keep it away from heat, and bring it in. Do not attempt to press or remove a swollen battery yourself.', 'safety', 6, true),
  ('Which part grades are available?', 'Available part grades depend on your model and current stock. The estimator shows the options configured for your phone, and the technician will confirm availability.', 'pricing', 7, true)
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Demo customers & bookings (obviously fictitious; 90000 0000x numbers)
-- ---------------------------------------------------------------------------
insert into public.customers (full_name, phone, is_demo) values
  ('Demo Customer One', '+919000000001', true),
  ('Demo Customer Two', '+919000000002', true),
  ('Demo Customer Three', '+919000000003', true);

insert into public.bookings (reference, customer_id, contact_name, contact_phone, brand_id, model_id, service_id,
                             issue_description, preferred_date, preferred_slot, service_method, status,
                             idempotency_key, source, is_demo)
select v.ref, c.id, c.full_name, c.phone, m.brand_id, m.id, s.id, v.issue,
       (now() at time zone 'Asia/Kolkata')::date + v.days, 'slot-2', 'in_store', v.status::public.booking_status,
       gen_random_uuid(), 'demo-seed', true
from (values
  ('TGS-DEMO-0001', '+919000000001', 'iphone-13', 'display-repair', 'DEMO: screen cracked after a drop, touch works.', 1, 'pending'),
  ('TGS-DEMO-0002', '+919000000002', 'galaxy-a55', 'battery-replacement', 'DEMO: battery drains by afternoon.', 2, 'confirmed'),
  ('TGS-DEMO-0003', '+919000000003', 'pixel-8', 'charging-port-repair', 'DEMO: charges only at an angle.', 0, 'converted')
) as v(ref, phone, model, service, issue, days, status)
join public.customers c on c.phone = v.phone and c.is_demo
join public.phone_models m on m.slug = v.model
join public.repair_services s on s.slug = v.service
on conflict (reference) do nothing;

-- One demo repair job so tracking can be exercised end-to-end locally:
-- reference TGS-DEMO-0003 + phone 9000000003.
insert into public.repair_jobs (reference, booking_id, customer_id, model_id, service_id, status, expected_completion_date, is_demo)
select b.reference, b.id, b.customer_id, b.model_id, b.service_id, 'device_received',
       (now() at time zone 'Asia/Kolkata')::date + 1, true
from public.bookings b where b.reference = 'TGS-DEMO-0003'
on conflict (reference) do nothing;

update public.repair_jobs set status = 'diagnosis_in_progress' where reference = 'TGS-DEMO-0003';

insert into public.repair_notes (repair_job_id, body, is_customer_visible)
select j.id, 'DEMO: Port cleaned; testing charging with a known-good cable.', true
from public.repair_jobs j where j.reference = 'TGS-DEMO-0003';
insert into public.repair_notes (repair_job_id, body, is_customer_visible)
select j.id, 'DEMO INTERNAL: flex shows slight corrosion — not visible to customer.', false
from public.repair_jobs j where j.reference = 'TGS-DEMO-0003';

-- Demo inventory
insert into public.inventory (sku, name, category, part_grade, purchase_cost_paise, selling_price_paise, quantity, min_stock, supplier, is_demo) values
  ('DEMO-DSP-IP13-PRM', 'DEMO iPhone 13 display (premium)', 'display', 'premium', 450000, 800000, 3, 2, 'Demo Supplier', true),
  ('DEMO-BAT-A55', 'DEMO Galaxy A55 battery', 'battery', 'compatible', 90000, 180000, 1, 2, 'Demo Supplier', true),
  ('DEMO-PRT-PX8', 'DEMO Pixel 8 charging port flex', 'charging_port', 'compatible', 60000, 180000, 5, 2, 'Demo Supplier', true)
on conflict (sku) do nothing;
