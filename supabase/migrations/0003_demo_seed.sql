-- Demo data for a sample building-material distributor in Jaipur.
-- Only ever written into businesses flagged is_demo = true.

create or replace function public.seed_demo_data(bid uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  biz record;
  c record;
  p record;
  mv record;
  oid uuid;
  qid uuid;
  num text;
  i int;
  j int;
  n_items int;
  qty numeric;
  price numeric;
  inter boolean;
  st text;
  age int;
  created timestamptz;
  taxable numeric;
  tax numeric;
  cust_ids uuid[];
  prod_ids uuid[];
  statuses text[] := array['delivered','delivered','delivered','dispatched','confirmed','packed','pending','delivered','cancelled','delivered'];
begin
  select * into biz from public.businesses where id = bid;
  if not biz.is_demo then raise exception 'Demo data can only be loaded into a demo business'; end if;
  perform setseed(0.42);

  -- Catalogue ----------------------------------------------------------------
  insert into public.products(business_id, sku, name, brand, category, unit, hsn, gst_rate, price, cost_price, stock, reorder_level, aliases) values
  (bid,'CEM-UT-53','UltraTech OPC 53 Grade Cement 50kg','UltraTech','Cement','bag','2523',28,395,352,820,200,'{ultratech,opc,"opc 53","ultra tech",cement}'),
  (bid,'CEM-ACC-PPC','ACC Gold Water Shield PPC Cement 50kg','ACC','Cement','bag','2523',28,385,345,540,150,'{acc,"acc gold",ppc,cement}'),
  (bid,'CEM-AMB-PPC','Ambuja Plus PPC Cement 50kg','Ambuja','Cement','bag','2523',28,390,348,460,150,'{ambuja,"ambuja plus",ppc,cement}'),
  (bid,'CEM-BIR-A1','Birla A1 Premium Cement 50kg','Birla','Cement','bag','2523',28,380,340,300,120,'{birla,"birla a1",cement}'),
  (bid,'TMT-TAT-8','Tata Tiscon 550SD TMT Bar 8mm','Tata Tiscon','Steel','kg','7214',18,72,64,6500,1500,'{tata,tiscon,tmt,sariya,"8mm",rod,steel}'),
  (bid,'TMT-JSW-12','JSW Neosteel 550D TMT Bar 12mm','JSW','Steel','kg','7214',18,69,61,7800,2000,'{jsw,neosteel,tmt,sariya,"12mm",rod,steel}'),
  (bid,'TIL-KAJ-600','Kajaria Vitrified Floor Tile 600x600 Glossy (4 pcs)','Kajaria','Tiles','box','6907',18,720,610,240,60,'{kajaria,vitrified,"600x600","2x2",tile,floor}'),
  (bid,'TIL-SOM-WALL','Somany Ceramic Wall Tile 300x450 (6 pcs)','Somany','Tiles','box','6907',18,540,455,180,50,'{somany,wall,"300x450",tile,ceramic}'),
  (bid,'TIL-JOH-PARK','Johnson Parking Tile 400x400 Anti-skid (5 pcs)','Johnson','Tiles','box','6907',18,480,400,38,40,'{johnson,parking,"400x400",tile,"anti skid"}'),
  (bid,'PIP-SUP-1IN','Supreme uPVC Pipe 1 inch 6m','Supreme','Pipes','length','3917',18,410,350,160,40,'{supreme,upvc,pipe,"1 inch","1\""}'),
  (bid,'PIP-AST-075','Astral CPVC Pipe 3/4 inch 3m','Astral','Pipes','length','3917',18,285,238,220,60,'{astral,cpvc,pipe,"3/4","3/4 inch","pauna inch"}'),
  (bid,'PIP-FIN-SWR4','Finolex SWR Drainage Pipe 4 inch 3m','Finolex','Pipes','length','3917',18,620,530,24,30,'{finolex,swr,drainage,pipe,"4 inch"}'),
  (bid,'SAN-HIN-WC','Hindware Wall-Hung WC with Soft Seat','Hindware','Sanitaryware','pc','6910',18,8900,7400,14,4,'{hindware,wc,commode,toilet,"wall hung"}'),
  (bid,'SAN-CER-BAS','Cera Table-Top Wash Basin','Cera','Sanitaryware','pc','6910',18,2450,1980,26,6,'{cera,basin,"wash basin",washbasin}'),
  (bid,'SAN-JAQ-PIL','Jaquar Pillar Cock Continental','Jaquar','Sanitaryware','pc','8481',18,1850,1520,3,8,'{jaquar,tap,"pillar cock",faucet}'),
  (bid,'ADH-ROF-20','Roff Tile Adhesive NS3 20kg','Roff','Adhesives','bag','3214',18,520,440,140,40,'{roff,adhesive,"tile adhesive",ns3}'),
  (bid,'ADH-FEV-SH1','Fevicol SH Synthetic Resin 1kg','Pidilite','Adhesives','pc','3506',18,390,330,90,25,'{fevicol,sh,glue}'),
  (bid,'ADH-DRF-LW','Dr. Fixit LW+ Waterproofing 1L','Pidilite','Adhesives','pc','3824',18,230,190,120,30,'{"dr fixit",fixit,waterproofing,lw}'),
  (bid,'ELE-HAV-25','Havells Lifeline 2.5 sq mm Wire 90m','Havells','Electrical','coil','8544',18,2650,2240,48,12,'{havells,wire,"2.5","2.5 mm",lifeline,cable}'),
  (bid,'ELE-POL-15','Polycab Optima 1.5 sq mm Wire 90m','Polycab','Electrical','coil','8544',18,1780,1490,9,12,'{polycab,wire,"1.5","1.5 mm",cable}'),
  (bid,'ELE-ANC-SW6','Anchor Roma 6A One-Way Switch','Anchor','Electrical','pc','8536',18,45,36,600,150,'{anchor,roma,switch,"6a"}'),
  (bid,'ELE-PHI-LED9','Philips 9W LED Bulb Cool Day Light','Philips','Electrical','pc','8539',18,110,84,320,80,'{philips,led,bulb,"9w"}'),
  (bid,'HAR-GOD-LCK','Godrej Ultra Mortise Lock Set','Godrej','Hardware','pc','8301',18,1450,1190,22,6,'{godrej,lock,mortise}'),
  (bid,'HAR-SCR-BOX','Wood Screw 1.5 inch (Box of 200)','Nettlefolds','Hardware','box','7318',18,180,140,75,20,'{screw,screws,"wood screw"}'),
  (bid,'HAR-HNG-4','SS Butt Hinges 4 inch (Pair)','Hettich','Hardware','pair','8302',18,65,48,260,60,'{hinge,hinges,hettich,"4 inch"}'),
  (bid,'PNT-ASN-APX','Asian Paints Apex Ultima Exterior 20L','Asian Paints','Paints','bucket','3209',18,6850,5900,16,5,'{asian,apex,"apex ultima",paint,exterior}'),
  (bid,'PNT-BER-PRM','Berger Exterior Primer 10L','Berger','Paints','bucket','3209',18,1950,1620,20,6,'{berger,primer,paint}');

  -- Customers ----------------------------------------------------------------
  insert into public.customers(business_id, name, contact_person, phone, email, gstin, city, state, state_code, address, credit_limit, opening_balance, notes) values
  (bid,'Sharma Constructions','Rakesh Sharma','+91 98290 11223','rakesh@sharmaconstructions.in','08ABCPS1234K1Z2','Jaipur','Rajasthan','08','Plot 14, Malviya Nagar, Jaipur',500000,42000,'Large site contractor. Prefers UltraTech. Pays in 15 days.'),
  (bid,'Gupta Hardware & Sanitary','Manoj Gupta','+91 94140 55667','gupta.hardware@gmail.com','08AAFFG5678M1Z9','Jaipur','Rajasthan','08','Shop 7, Johari Bazaar, Jaipur',200000,0,'Retail counter. Buys tiles and sanitaryware weekly.'),
  (bid,'Patel Builders','Hitesh Patel','+91 98250 33445','accounts@patelbuilders.co.in','24AAGCP4321L1Z6','Ahmedabad','Gujarat','24','SG Highway, Ahmedabad',400000,0,'Inter-state customer. IGST applies.'),
  (bid,'Shree Balaji Traders','Suresh Agarwal','+91 99280 77889',null,'08AAPFB9988Q1Z3','Ajmer','Rajasthan','08','Kutchery Road, Ajmer',150000,18500,'Sub-dealer. Orders on WhatsApp in Hindi.'),
  (bid,'Verma Interiors','Neha Verma','+91 97830 22110','neha@vermainteriors.in',null,'Jaipur','Rajasthan','08','C-Scheme, Jaipur',100000,0,'Interior projects. Needs fittings and electricals.'),
  (bid,'Om Sai Developers','Anil Choudhary','+91 94600 44332','omsaidevelopers@gmail.com','08AADFO7766R1Z1','Kota','Rajasthan','08','Talwandi, Kota',600000,65000,'Housing project, 40 units. Bulk cement and steel.'),
  (bid,'Khan Electricals','Imran Khan','+91 98870 66554',null,null,'Jodhpur','Rajasthan','08','Sardarpura, Jodhpur',80000,0,'Electrical shop. Cash buyer.'),
  (bid,'Mehta Tile Studio','Kunal Mehta','+91 93520 99887','kunal@mehtatiles.in','08AAHFM3344P1Z8','Udaipur','Rajasthan','08','Hiran Magri, Udaipur',250000,0,'Tile showroom. Kajaria and Somany.');

  -- Customer-specific prices ---------------------------------------------------
  insert into public.customer_prices(business_id, customer_id, product_id, price)
  select bid, cc.id, pp.id, v.price from (values
    ('Sharma Constructions','CEM-UT-53',380),
    ('Sharma Constructions','TMT-JSW-12',67),
    ('Om Sai Developers','CEM-UT-53',378),
    ('Om Sai Developers','CEM-ACC-PPC',372),
    ('Om Sai Developers','TMT-TAT-8',70),
    ('Gupta Hardware & Sanitary','TIL-KAJ-600',690),
    ('Gupta Hardware & Sanitary','SAN-CER-BAS',2350),
    ('Mehta Tile Studio','TIL-KAJ-600',685),
    ('Mehta Tile Studio','TIL-SOM-WALL',515),
    ('Shree Balaji Traders','CEM-AMB-PPC',378)
  ) as v(cname, sku, price)
  join public.customers cc on cc.business_id = bid and cc.name = v.cname
  join public.products pp on pp.business_id = bid and pp.sku = v.sku;

  select array_agg(id order by name) into cust_ids from public.customers where business_id = bid;
  select array_agg(id order by sku) into prod_ids from public.products where business_id = bid;

  perform set_config('vs.stock_ok', 'on', true);

  -- Orders over the last ~80 days ----------------------------------------------
  for i in 1..26 loop
    age := case when i > 24 then 0 else greatest(1, 80 - i * 3 - floor(random() * 3)::int) end;
    created := now() - make_interval(days => age, hours => case when age = 0 then 0 else floor(random() * 8)::int end);
    select * into c from public.customers where business_id = bid order by random() limit 1;
    inter := coalesce(c.state_code, biz.state_code) <> biz.state_code;
    if age > 20 then st := case when random() < 0.08 then 'cancelled' else 'delivered' end;
    else st := statuses[1 + floor(random() * array_length(statuses, 1))::int];
    end if;
    if age <= 2 then st := case when random() < 0.5 then 'pending' else 'confirmed' end; end if;

    num := public.next_doc_number(bid, 'order');
    insert into public.orders(business_id, number, customer_id, status, place_of_supply, is_interstate, created_at, expected_delivery,
      payment_status, notes)
    values (bid, num, c.id, st, coalesce(c.state, biz.state), inter, created, (created + interval '2 days')::date, 'unpaid', null)
    returning id into oid;

    n_items := 1 + floor(random() * 3)::int;
    for j in 1..n_items loop
      select * into p from public.products where business_id = bid order by random() limit 1;
      if exists (select 1 from public.order_items where order_id = oid and product_id = p.id) then continue; end if;
      qty := case p.unit when 'bag' then (10 + floor(random() * 9)::int * 10) when 'kg' then (200 + floor(random() * 6)::int * 100)
             when 'box' then (5 + floor(random() * 6)::int * 5) when 'length' then (5 + floor(random() * 4)::int * 5)
             when 'coil' then (1 + floor(random() * 3)::int) when 'bucket' then (1 + floor(random() * 2)::int)
             else (2 + floor(random() * 10)::int) end;
      select coalesce((select cp.price from public.customer_prices cp where cp.customer_id = c.id and cp.product_id = p.id), p.price) into price;
      taxable := round(qty * price, 2);
      tax := round(taxable * p.gst_rate / 100, 2);
      insert into public.order_items(business_id, order_id, product_id, description, hsn, qty, unit, unit_price, discount_pct, gst_rate, taxable_amount, tax_amount, line_total, position)
      values (bid, oid, p.id, p.name, p.hsn, qty, p.unit, price, 0, p.gst_rate, taxable, tax, taxable + tax, j);
    end loop;

    update public.orders o set
      subtotal = t.taxable, discount_total = 0, taxable_total = t.taxable,
      cgst = case when inter then 0 else round(t.tax / 2, 2) end,
      sgst = case when inter then 0 else t.tax - round(t.tax / 2, 2) end,
      igst = case when inter then t.tax else 0 end,
      tax_total = t.tax, total = t.taxable + t.tax
    from (select sum(taxable_amount) taxable, sum(tax_amount) tax from public.order_items where order_id = oid) t
    where o.id = oid;

    -- Payments: older delivered orders mostly paid
    update public.orders set
      payment_status = case when st = 'delivered' and age > 25 then 'paid' when st = 'delivered' then 'partial' else 'unpaid' end,
      amount_paid = case when st = 'delivered' and age > 25 then total when st = 'delivered' then round(total * 0.5, 0) else 0 end
    where id = oid;

    -- Deduct stock for confirmed-or-later orders and keep the history
    if st in ('confirmed','packed','dispatched','delivered') then
      for mv in select oi.product_id, oi.qty, oi.order_id from public.order_items oi where oi.order_id = oid loop
        update public.products set stock = greatest(0, stock - mv.qty) where id = mv.product_id;
        insert into public.stock_movements(business_id, product_id, qty_change, balance_after, reason, ref_type, ref_id, note, created_at)
        select bid, mv.product_id, -mv.qty, pr.stock, 'order', 'order', oid, 'Order ' || num, created from public.products pr where pr.id = mv.product_id;
      end loop;
      update public.orders set stock_deducted = true, stock_deducted_at = created where id = oid;
    end if;
  end loop;

  -- A purchase receipt so history shows inward stock too
  update public.products set stock = stock + 200 where business_id = bid and sku = 'CEM-UT-53';
  insert into public.stock_movements(business_id, product_id, qty_change, balance_after, reason, note, created_at)
  select bid, id, 200, stock, 'purchase', 'Truck from UltraTech depot, Bill #UT-88213', now() - interval '6 days' from public.products where business_id = bid and sku = 'CEM-UT-53';

  perform set_config('vs.stock_ok', 'off', true);

  -- Quotations -------------------------------------------------------------------
  for i in 1..5 loop
    select * into c from public.customers where id = cust_ids[1 + ((i * 3) % array_length(cust_ids, 1))];
    inter := coalesce(c.state_code, biz.state_code) <> biz.state_code;
    num := public.next_doc_number(bid, 'quotation');
    insert into public.quotations(business_id, number, customer_id, status, valid_until, place_of_supply, is_interstate, created_at, notes)
    values (bid, num, c.id, (array['sent','draft','approved','sent','rejected'])[i], current_date + 7 - i, coalesce(c.state, biz.state), inter, now() - make_interval(days => i * 2), null)
    returning id into qid;
    for j in 1..(2 + (i % 3)) loop
      select * into p from public.products where id = prod_ids[1 + ((i * 7 + j * 5) % array_length(prod_ids, 1))];
      qty := case p.unit when 'bag' then 50 when 'kg' then 500 when 'box' then 20 when 'length' then 10 when 'coil' then 2 when 'bucket' then 2 else 6 end;
      select coalesce((select cp.price from public.customer_prices cp where cp.customer_id = c.id and cp.product_id = p.id), p.price) into price;
      taxable := round(qty * price, 2);
      tax := round(taxable * p.gst_rate / 100, 2);
      insert into public.quotation_items(business_id, quotation_id, product_id, description, hsn, qty, unit, unit_price, discount_pct, gst_rate, taxable_amount, tax_amount, line_total, position)
      values (bid, qid, p.id, p.name, p.hsn, qty, p.unit, price, 0, p.gst_rate, taxable, tax, taxable + tax, j);
    end loop;
    update public.quotations q set
      subtotal = t.taxable, discount_total = 0, taxable_total = t.taxable,
      cgst = case when inter then 0 else round(t.tax / 2, 2) end,
      sgst = case when inter then 0 else t.tax - round(t.tax / 2, 2) end,
      igst = case when inter then t.tax else 0 end,
      tax_total = t.tax, total = t.taxable + t.tax
    from (select sum(taxable_amount) taxable, sum(tax_amount) tax from public.quotation_items where quotation_id = qid) t
    where q.id = qid;
  end loop;

  -- Sample inbox for the AI Order Desk ----------------------------------------------
  insert into public.inbound_messages(business_id, channel, sender_name, sender_phone, customer_id, raw_text, file_name, status, is_sample, created_at)
  select bid, v.channel, v.sender, v.phone, (select id from public.customers where business_id = bid and name = v.cname), v.body, v.fname, 'new', true, now() - v.ago
  from (values
    ('whatsapp','Rakesh Sharma','+91 98290 11223','Sharma Constructions',
     E'Namaste bhai, kal site pe bhejna hai:\n100 bag ultratech opc 53\n600 kg 12mm JSW sariya\n10 tin dr fixit\nDelivery Malviya Nagar site, subah 10 baje tak', null, interval '12 minutes'),
    ('voice','Suresh Agarwal','+91 99280 77889','Shree Balaji Traders',
     E'Haan ji, Suresh bol raha hoon Ajmer se. Ambuja cement ke pachas bag chahiye, aur 20 box Kajaria 2x2 tile glossy wali. Aur haan, 5 Cera wash basin bhi bhej dena. Payment agle hafte.', null, interval '48 minutes'),
    ('document','Patel Builders','+91 98250 33445','Patel Builders',
     E'PURCHASE ORDER PB/2026/1187\nDeliver to: Patel Builders, SG Highway, Ahmedabad\n1. Astral CPVC pipe 3/4 inch - 40 lengths\n2. Supreme uPVC pipe 1 inch - 25 lengths\n3. Finolex SWR 4 inch pipe - 12 lengths\n4. Jaquar pillar cock - 6 nos\nPayment: 30 days', 'PO-PB-2026-1187.pdf', interval '2 hours'),
    ('image','Neha Verma','+91 97830 22110','Verma Interiors',
     E'[Handwritten list]\nHavells 2.5mm wire - 4 coil\nAnchor switch 6A - 40\nPhilips LED 9W - 30\nGodrej lock - 3\nmarble polish - 2 ltr', 'site-list-photo.jpg', interval '5 hours')
  ) as v(channel, sender, phone, cname, body, fname, ago);
end $$;

revoke all on function public.seed_demo_data(uuid) from public, anon, authenticated;

-- Reset demo data (only for demo businesses)
create or replace function public.reset_demo_data(bid uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member(bid) then raise exception 'Not allowed'; end if;
  if not (select is_demo from public.businesses where id = bid) then raise exception 'Only demo businesses can be reset'; end if;
  delete from public.inbound_messages where business_id = bid;
  update public.quotations set order_id = null where business_id = bid;
  update public.orders set stock_deducted = false where business_id = bid;
  delete from public.orders where business_id = bid;
  delete from public.quotations where business_id = bid;
  delete from public.customers where business_id = bid;
  delete from public.products where business_id = bid;
  delete from public.doc_counters where business_id = bid;
  perform public.seed_demo_data(bid);
end $$;

-- Function grants: signed-in users only
revoke execute on function public.next_doc_number(uuid, text) from public, anon;
revoke execute on function public.adjust_stock(uuid, numeric, text, text) from public, anon;
revoke execute on function public.set_order_status(uuid, text) from public, anon;
revoke execute on function public.convert_quotation(uuid) from public, anon;
revoke execute on function public.create_business(text, text, text, text, text, text, text, text, boolean) from public, anon;
revoke execute on function public.reset_demo_data(uuid) from public, anon;
grant execute on function public.next_doc_number(uuid, text) to authenticated;
grant execute on function public.adjust_stock(uuid, numeric, text, text) to authenticated;
grant execute on function public.set_order_status(uuid, text) to authenticated;
grant execute on function public.convert_quotation(uuid) to authenticated;
grant execute on function public.create_business(text, text, text, text, text, text, text, text, boolean) to authenticated;
grant execute on function public.reset_demo_data(uuid) to authenticated;
