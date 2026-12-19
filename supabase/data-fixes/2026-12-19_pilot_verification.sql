-- Data correction for the 8 pilot leads in the CRM (organisations, evidence, suppliers). NOT APPLIED: needs the founder's approval.
-- Non-destructive: contains NO delete, drop or truncate. The old search-result evidence rows stay (they are flagged inferred = true and UNVERIFIED, so scoring
-- and drafting already ignore them); verified rows are ADDED beside them. The only UPDATEs are on the 5 organisations and 3 suppliers created on 19 Dec 2026, each with a
-- WHERE on its name, and the old values are restored by 2026-12-19_pilot_verification_rollback.sql (also without deletes). Touches no product, stock, order, review or customer table.
-- Facts come from pages read directly on 19 Dec 2026 (listed in each row's source_url).
begin;
update crm_organisations set name = 'Al Falah Educational Centre (SLMCC-UK)', domain = null, website = null, next_action = 'Find the centre''s own contact (the event was listed on Al Kawthar Academy''s site, whose address belongs to that academy)', updated_at = now() where name like 'Al Falah%';
update crm_organisations set segment = 'other', next_action = 'Low relevance (food gifts, not nikah as first noted). Revisit only as a gift packaging or partnership idea', updated_at = now() where name = 'Ibadah London';
update crm_organisations set next_action = 'Seller marketplace, not a stockist: decide whether to apply as a seller (Join as a Seller page)', updated_at = now() where name = 'Riwaya';
update crm_organisations set next_action = 'Ask when the next summit is and what sponsorship or exhibition costs; product in kind first. Any draft needs your approval', updated_at = now() where name = 'Apex Forum';
update crm_organisations set next_action = 'Find the mosque''s official contact for the huffaz graduation (none on the news page)', updated_at = now() where name = 'East London Mosque';

insert into crm_evidence (organisation_id, fact, source_url, inferred, signal, retrieved_on)
select o.id, e.fact, e.url, false, e.sig, date '2026-12-19' from crm_organisations o join (values
 ('Apex Forum', 'Organises the UK National Summit for imams and community leaders (Sun 26 Apr 2026, De Vere Grand Connaught Rooms, about 300 delegates). That event has passed.', 'https://www.tickettailor.com/events/eventssummitlimited/1957523', 'audience'),
 ('Apex Forum', 'Says sponsorship and exhibition spaces are available and asks commercial or promotional enquiries to info@apex-forum.com.', 'https://www.tickettailor.com/events/eventssummitlimited/1957523', 'contact_published'),
 ('Apex Forum', 'Based in London, UK (event held in London WC2B).', 'https://www.tickettailor.com/events/eventssummitlimited/1957523', 'uk_based'),
 ('East London Mosque', 'Held its annual Huffaz Graduation on 29 Jan 2025: eight students from London East Academy and Al Mizan School graduated.', 'https://www.eastlondonmosque.org.uk/news/elm-celebrates-young-huffaz-in-annual-graduation-ceremony', 'gifting_occasion'),
 ('East London Mosque', 'The graduation is described as annual and among the most important in the mosque''s calendar.', 'https://www.eastlondonmosque.org.uk/news/elm-celebrates-young-huffaz-in-annual-graduation-ceremony', 'recent_activity'),
 ('East London Mosque', 'Mosque in East London, UK.', 'https://www.eastlondonmosque.org.uk/news/elm-celebrates-young-huffaz-in-annual-graduation-ceremony', 'uk_based'),
 ('Al Falah Educational Centre (SLMCC-UK)', 'Held its 12th Hifdh Convocation on Sat 18 Apr 2026 at 5pm in Harrow, celebrating the graduation of 16 huffadh.', 'https://akacademy.org/events/al-falah-hifdh-convocation-2026/', 'gifting_occasion'),
 ('Al Falah Educational Centre (SLMCC-UK)', 'Located in Harrow, UK, and holds a yearly Hifdh convocation (12th edition in 2026).', 'https://akacademy.org/events/al-falah-hifdh-convocation-2026/', 'uk_based'),
 ('Riwaya', 'Describes itself as an online Islamic premium marketplace with hand-selected sellers; has a Join as a Seller page and a Contact Us page.', 'https://riwaya.co.uk/gifts/buy-islamic-gift-sets/limited-edition-hamper', null),
 ('Ibadah London', 'Sells Made in Britain halal dessert gift boxes on Not On The High Street (The After Iftar Dessert Gift Box, 50 pounds, shown as unavailable when read).', 'https://www.notonthehighstreet.com/ibadahlondon/product/the-after-iftar-dessert-gift-box', null)
) as e(name, fact, url, sig) on e.name = o.name
where not exists (select 1 from crm_evidence x where x.organisation_id = o.id and x.fact = e.fact);

insert into crm_contacts (organisation_id, role, email, address_status, is_individual, lawful_basis)
select id, 'Commercial and promotional enquiries', 'info@apex-forum.com', 'risky', false, 'Published by the organiser on its ticket page for commercial and promotional enquiries; business address, not an individual.'
from crm_organisations where name = 'Apex Forum' on conflict do nothing;

update suppliers set country = 'CN', website = 'https://womanscarf.com',
  product_fit = 'Shemagh and keffiyeh scarves. Page read 19 Dec 2026: Red and White Shemagh 140x140 cm jacquard, 150 g, 100% polyester (label says Made in China), MOQ 10, 5 to 7 day sample, 30% down on custom runs, 10 pieces in stock, list price 8.15 USD shown on the page (a published price, not a quotation). Contact contact@womanscarf.com. Polyester, so not a match for cotton shemaghs.'
  where name = 'Womanscarf.com';
update suppliers set name = 'Maison Bouchra Filali Lahlou (Casablanca)', country = 'MA', website = 'https://ma.bouchrafilalilahlou.com',
  product_fit = 'Couture house, not a wool manufacturer. Page read 19 Dec 2026: studies business orders for caftans, djellabas and kimonos from its own models or custom designs; no minimum stated (agreed per project); every piece is sold under the house name only; fabrics listed include silk, crepe, velvet, lace and brocade; no wool or heavyweight statement found. Poor fit for heavyweight winter wool djellabas unless they confirm otherwise.'
  where name like 'Moroccan caftan%';
update suppliers set product_fit = product_fit || ' Faire returned 403 to a direct read on 19 Dec 2026, so this is still unverified.' where name like 'Infinity Leather%' and product_fit not like '%Faire returned 403%';
commit;
