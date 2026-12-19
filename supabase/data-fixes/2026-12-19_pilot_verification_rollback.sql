-- Reverses 2026-12-19_pilot_verification.sql without deleting anything: new evidence is neutralised (inferred = true, ignored by scoring and drafts),
-- the new contact is marked invalid (never used), and the original organisation and supplier text is restored.
begin;
update crm_evidence set inferred = true where retrieved_on = date '2026-12-19' and inferred = false;
update crm_contacts set address_status = 'invalid' where email = 'info@apex-forum.com';
update crm_organisations set name = 'Al Falah Educational Centre', domain = 'akacademy.org', website = 'https://akacademy.org', next_action = 'Open the convocation page and confirm date and contact' where name like 'Al Falah%';
update crm_organisations set segment = 'nikah_wedding', next_action = 'Open the listing and find their own website and contact' where name = 'Ibadah London';
update crm_organisations set next_action = 'Check whether they take trade or stockist enquiries' where name = 'Riwaya';
update crm_organisations set next_action = 'Open the event page and confirm sponsorship contact before any draft' where name = 'Apex Forum';
update crm_organisations set next_action = 'Open the news page, find the right contact for the huffaz graduation' where name = 'East London Mosque';
update suppliers set country = null, website = 'https://womanscarf.com', product_fit = 'Shemagh and keffiyeh scarves. UNVERIFIED search-result note: stated MOQ about 10, negotiable, 4 to 6 weeks lead time. No quote held.' where name = 'Womanscarf.com';
update suppliers set name = 'Moroccan caftan and djellaba maker (ma.bouchrafilalilahlou.com)', country = 'MA', product_fit = 'Djellabas and caftans, wholesale and custom. UNVERIFIED search-result note: 50 percent deposit then balance before dispatch. Wool weight and capacity unknown. No quote held.' where name like 'Maison Bouchra%';
update suppliers set product_fit = replace(product_fit, ' Faire returned 403 to a direct read on 19 Dec 2026, so this is still unverified.', '') where name like 'Infinity Leather%';
commit;
