import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

// Real PostgreSQL engine, with only the Supabase-owned auth/storage schemas
// supplied by the harness. Application migrations and RLS run unchanged.
test('tracking migration, capability isolation and role permissions', async t => {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create schema storage;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    grant usage on schema public to anon, authenticated, service_role;
    create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text);
    alter table storage.objects enable row level security;
  `);
  const initial = await readFile(new URL('../../supabase/migrations/20260923000000_initial_enquiries.sql', import.meta.url), 'utf8');
  await db.exec(initial);
  await db.exec(`insert into public.enquiries(customer_name, phone, event_type, event_date, location, notes)
    values ('Existing Test', '000000000', 'Dinner', current_date + 20, 'Test venue', 'PRIVATE NOTE');`);
  for (const name of ['20260924000000_quotations_events.sql', '20260924010000_save_quotation_draft.sql']) {
    const sql = await readFile(new URL(`../../supabase/migrations/${name}`, import.meta.url), 'utf8');
    await db.exec(sql);
  }
  const migration = await readFile(new URL('../../supabase/migrations/20260927000000_customer_tracking.sql', import.meta.url), 'utf8');
  await db.exec(migration);
  const authorLifecycle = await readFile(new URL('../../supabase/migrations/20260928000000_quotation_author_lifecycle.sql', import.meta.url), 'utf8');
  await db.exec(authorLifecycle);
  const tokenFix = await readFile(new URL('../../supabase/migrations/20260928010000_quotation_token_search_path.sql', import.meta.url), 'utf8');
  await db.exec(tokenFix);
  const settingsMigration = await readFile(new URL('../../supabase/migrations/20260929000000_business_settings.sql', import.meta.url), 'utf8');
  await db.exec(settingsMigration);
  await db.exec(await readFile(new URL('../../supabase/migrations/20260929185822_tracking_quotation_summary.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../../supabase/migrations/20260929221142_tracking_expiry_date.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../../supabase/migrations/20261003180950_event_operations_crm.sql', import.meta.url), 'utf8'));
  const admin = '00000000-0000-4000-8000-000000000001';
  const nonadmin = '00000000-0000-4000-8000-000000000002';
  await db.query('insert into auth.users(id) values ($1), ($2)', [admin, nonadmin]);
  await db.query("insert into public.profiles(id,role) values ($1,'admin')", [admin]);
  // Real internal notes remain entirely outside the tracking projection.
  await db.exec(`insert into public.enquiry_notes(enquiry_id,note)
    select id,'INTERNAL SECRET' from public.enquiries;`);
  const role = async (name: 'anon' | 'authenticated' | 'service_role' | 'postgres', uid = '') => {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
    if (name !== 'postgres') await db.exec(`set role ${name}`);
  };
  const query = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
  try {
    await t.test('business settings are public to read but admin-only to change', async () => {
      await role('anon');
      const [publicRow] = await query<{business_name: string}>('select business_name from public.business_settings');
      assert.equal(publicRow.business_name, 'GiftHeaven');
      await assert.rejects(db.query("update public.business_settings set phone='123456789'"), /permission denied/);
      await role('authenticated', nonadmin);
      assert.equal((await query('select business_name from public.business_settings')).length, 1);
      await assert.rejects(db.query('select updated_by from public.business_settings'), /permission denied/);
      assert.equal((await query("update public.business_settings set phone='123456789' returning id")).length, 0);
      await role('authenticated', admin);
      const [updated] = await query<{phone: string}>("update public.business_settings set phone='123456789' returning phone");
      assert.equal(updated.phone, '123456789');
    });
    await t.test('existing records get unique 256-bit tokens and readable references', async () => {
      const [row] = await query<{ tracking_token: string; reference: string; tracking_token_created_at: string }>('select tracking_token,reference,tracking_token_created_at from public.enquiries');
      assert.match(row.tracking_token, /^[a-f0-9]{64}$/);
      assert.match(row.reference, /^GH-E-\d{4}-\d{6,}$/);
      assert.ok(row.tracking_token_created_at);
    });
    const [{ id: serviceId }] = await query<{ id: string }>('select id from public.services limit 1');
    let first: { enquiry_id: string; upload_token: string; tracking_token: string; reference: string };
    let second: typeof first;
    await t.test('anonymous submission preserves existing workflow and returns server credentials', async () => {
      await role('anon');
      const request = { customer_name: 'Test Customer', email: 'customer@example.test', phone: '000000000', event_type: 'Dinner', event_date: '2099-10-24', location: 'Private venue', service_ids: [serviceId], notes: 'SUBMITTED PRIVATE TEXT' };
      const [a] = await query<{ result: typeof first }>('select public.submit_enquiry($1::jsonb) as result', [JSON.stringify({ ...request, tracking_token: 'attacker-chosen', reference: 'attacker-reference' })]);
      const [b] = await query<{ result: typeof first }>('select public.submit_enquiry($1::jsonb) as result', [JSON.stringify({ ...request, customer_name: 'Other Customer' })]);
      first = a.result; second = b.result;
      assert.match(first.tracking_token, /^[a-f0-9]{64}$/);
      assert.notEqual(first.tracking_token, second.tracking_token);
      assert.notEqual(first.reference, second.reference);
      assert.ok(first.upload_token && first.enquiry_id);
    });
    await t.test('anon cannot list enquiries, updates, notes, logs or call privileged RPCs', async () => {
      for (const table of ['enquiries', 'customer_updates', 'enquiry_notes', 'customer_update_deliveries', 'quotations', 'quotation_items']) {
        await assert.rejects(db.query(`select * from public.${table}`), /permission denied/);
      }
      await assert.rejects(db.query('select public.customer_tracking_snapshot($1)', [first.tracking_token]), /permission denied/);
      await assert.rejects(db.query('select public.regenerate_tracking_token($1)', [first.enquiry_id]), /permission denied/);
      await assert.rejects(db.query("insert into public.customer_updates(enquiry_id,message) values ($1,'unauthorized')", [first.enquiry_id]), /permission denied/);
    });
    await t.test('signed-in non-admin cannot read/write updates or rotate tokens', async () => {
      await role('authenticated', nonadmin);
      assert.equal((await query('select * from public.enquiries')).length, 0);
      assert.equal((await query('select * from public.customer_updates')).length, 0);
      assert.equal((await query('select * from public.quotations')).length, 0);
      await assert.rejects(db.query("insert into public.customer_updates(enquiry_id,message) values ($1,'unauthorized')", [first.enquiry_id]), /row-level security/);
      await assert.rejects(db.query("insert into public.quotations(enquiry_id,quote_number) values ($1,'')", [first.enquiry_id]), /row-level security/);
      await assert.rejects(db.query('select public.regenerate_tracking_token($1)', [first.enquiry_id]), /Admin access required/);
      await assert.rejects(db.query('select public.customer_tracking_snapshot($1)', [first.tracking_token]), /permission denied/);
    });
    await t.test('admin quotation is customer-safe and acceptance confirms only its enquiry', async () => {
      await role('authenticated', admin);
      const [draft] = await query<{id: string}>("insert into public.quotations(enquiry_id,quote_number) values ($1,'') returning id", [first.enquiry_id]);
      const payload = { items: [{ description: 'Dinner setup', quantity: 2, unit_price: 250 }], discount_amount: 0, tax_amount: 0, customer_note: 'For your celebration', terms: 'Approved terms', valid_until: '2099-12-31' };
      const [saved] = await query<{total: number}>('select q.total from public.save_quotation_draft($1,$2::jsonb) q', [draft.id, JSON.stringify(payload)]);
      assert.equal(Number(saved.total), 500);
      await role('service_role');
      const [draftTracking] = await query<{result: {quotation: unknown}}>('select public.customer_tracking_snapshot($1) result', [first.tracking_token]);
      assert.equal(draftTracking.result.quotation, null);
      await role('authenticated', admin);
      const [sent] = await query<{public_token: string;status: string}>('select q.public_token,q.status from public.send_quotation($1) q', [draft.id]);
      assert.match(sent.public_token, /^[a-f0-9]{64}$/);
      assert.equal(sent.status, 'SENT');
      await role('service_role');
      const [publicQuote] = await query<{result: Record<string,unknown>}>('select public.get_public_quotation($1) result', [sent.public_token]);
      assert.equal(publicQuote.result.status, 'VIEWED');
      const [trackingQuote] = await query<{result: {quotation: {status:string;path:string}}}>('select public.customer_tracking_snapshot($1) result', [first.tracking_token]);
      assert.equal(trackingQuote.result.quotation.status, 'VIEWED');
      assert.equal(trackingQuote.result.quotation.path, '/quote/' + sent.public_token);
      // A validity date is inclusive; midnight must not expire today's quote.
      await role('authenticated', admin);
      const [todayDraft] = await query<{id:string}>("insert into public.quotations(enquiry_id,valid_until) values ($1,current_date) returning id", [(await query<{id:string}>("select id from public.enquiries where customer_name='Existing Test'"))[0].id]);
      await db.query("insert into public.quotation_items(quotation_id,description,quantity,unit_price) values ($1,'Today',1,10)", [todayDraft.id]);
      await db.query('select public.send_quotation($1)', [todayDraft.id]);
      await role('service_role');
      const [todayTracking] = await query<{result:{quotation:{status:string}}}>('select public.customer_tracking_snapshot($1) result', [(await query<{tracking_token:string}>("select tracking_token from public.enquiries where customer_name='Existing Test'"))[0].tracking_token]);
      assert.equal(todayTracking.result.quotation.status, 'SENT');

      const serialized = JSON.stringify(publicQuote.result);
      for (const secret of ['INTERNAL SECRET', 'PRIVATE NOTE', first.tracking_token, sent.public_token, admin]) assert.ok(!serialized.includes(secret));
      const [accepted] = await query<{result: {status:string}}>("select public.respond_public_quotation($1,'ACCEPT') result", [sent.public_token]);
      assert.equal(accepted.result.status, 'ACCEPTED');
      const [confirmed] = await query<{status:string}>('select status from public.enquiries where id=$1', [first.enquiry_id]);
      assert.equal(confirmed.status, 'CONFIRMED');
      const [untouched] = await query<{status:string}>('select status from public.enquiries where id=$1', [second.enquiry_id]);
      assert.equal(untouched.status, 'NEW');
    });
    let visibleId: string;
    await t.test('admin CRUD supports future types, enforces author, keeps private updates hidden', async () => {
      await role('authenticated', admin);
      const [row] = await query<{ id: string; created_by: string }>("insert into public.customer_updates(enquiry_id,message,update_type,created_by) values ($1,'Visible update','FUTURE_TYPE',$2) returning id,created_by", [first.enquiry_id, nonadmin]);
      visibleId = row.id;
      assert.equal(row.created_by, admin);
      await db.query("update public.customer_updates set message='Edited visible update' where id=$1", [visibleId]);
      await db.query("insert into public.customer_updates(enquiry_id,message,visible_to_customer) values ($1,'HIDDEN SECRET',false),($2,'OTHER CUSTOMER',true)", [first.enquiry_id, second.enquiry_id]);
      assert.equal((await query('select * from public.customer_updates')).length, 3);
      await assert.rejects(db.query("insert into public.customer_updates(enquiry_id,message) values ($1,'   ')", [first.enquiry_id]), /check constraint/);
    });
    await t.test('service snapshot only returns matching safe enquiry and visible messages', async () => {
      await role('service_role');
      const [row] = await query<{ result: Record<string, unknown> }>('select public.customer_tracking_snapshot($1) result', [first.tracking_token]);
      assert.equal(row.result.reference, first.reference);
      assert.deepEqual(Object.keys(row.result).sort(), ['eventDate','eventTime','eventType','guestCount','location','quotation','reference','status','updates'].sort());
      const serialized = JSON.stringify(row.result);
      for (const privateValue of ['PRIVATE', 'SECRET', 'OTHER CUSTOMER', 'customer@example.test', '000000000', first.tracking_token, first.upload_token, admin]) assert.ok(!serialized.includes(privateValue));
      const updates = row.result.updates as { id: string; message: string }[];
      assert.equal(updates.length, 1); assert.equal(updates[0].message, 'Edited visible update');
      for (const invalid of ['', first.reference, first.enquiry_id, 'a'.repeat(64)]) {
        const [invalidRow] = await query<{ result: null }>('select public.customer_tracking_snapshot($1) result', [invalid]);
        assert.equal(invalidRow.result, null);
      }
      const [other] = await query<{ result: { reference: string; updates: {message: string}[] } }>('select public.customer_tracking_snapshot($1) result', [second.tracking_token]);
      assert.equal(other.result.reference, second.reference); assert.equal(other.result.updates[0].message, 'OTHER CUSTOMER');
    });
    await t.test('normal status changes keep links; rotation revokes only this enquiry link', async () => {
      await role('authenticated', admin);
      await db.query("update public.enquiries set status='CANCELLED' where id=$1", [first.enquiry_id]);
      const [unchanged] = await query<{tracking_token: string}>('select tracking_token from public.enquiries where id=$1', [first.enquiry_id]);
      assert.equal(unchanged.tracking_token, first.tracking_token);
      const [rotated] = await query<{result: {tracking_token: string}}>('select public.regenerate_tracking_token($1) result', [first.enquiry_id]);
      assert.notEqual(rotated.result.tracking_token, first.tracking_token);
      await assert.rejects(db.query("update public.enquiries set reference='other' where id=$1", [first.enquiry_id]), /cannot be changed/);
      await role('service_role');
      const [old] = await query<{result: null}>('select public.customer_tracking_snapshot($1) result', [first.tracking_token]);
      assert.equal(old.result, null);
      const [current] = await query<{result: {status: string;updates: unknown[]}}>('select public.customer_tracking_snapshot($1) result', [rotated.result.tracking_token]);
      assert.equal(current.result.status, 'CANCELLED'); assert.equal(current.result.updates.length, 1);
      const [other] = await query<{result: {reference: string}}>('select public.customer_tracking_snapshot($1) result', [second.tracking_token]);
      assert.equal(other.result.reference, second.reference);
    });
    await t.test('admin can delete updates without changing enquiry or internal notes', async () => {
      await role('authenticated', admin);
      await db.query('delete from public.customer_updates where id=$1', [visibleId]);
      assert.equal((await query('select id from public.enquiries where id=$1', [first.enquiry_id])).length, 1);
      await role('postgres');
      assert.equal((await query('select * from public.enquiry_notes')).length, 1);
    });
    await t.test('email claims are unique and cannot be forged by clients', async () => {
      await role('authenticated', admin);
      const [update] = await query<{ id: string }>("insert into public.customer_updates(enquiry_id,message) values ($1,'Email test') returning id", [first.enquiry_id]);
      await assert.rejects(db.query("insert into public.customer_update_deliveries(update_id,status) values ($1,'ACCEPTED')", [update.id]), /permission denied/);
      await role('service_role');
      await db.query('insert into public.customer_update_deliveries(update_id) values ($1)', [update.id]);
      await assert.rejects(db.query('insert into public.customer_update_deliveries(update_id) values ($1)', [update.id]), /duplicate key/);
      await db.query("update public.customer_update_deliveries set status='ACCEPTED' where update_id=$1", [update.id]);
      await role('authenticated', admin);
      const [delivery] = await query<{status: string}>('select status from public.customer_update_deliveries where update_id=$1', [update.id]);
      assert.equal(delivery.status, 'ACCEPTED');
    });
    await t.test('reference sequence supports more than six digits', async () => {
      await role('postgres');
      await db.exec("select setval('private.enquiry_reference_sequence', 999999)");
      const [row] = await query<{reference: string}>("insert into public.enquiries(customer_name,phone,event_type,event_date,location) values ('Boundary Test','000000000','Dinner',current_date+20,'Test venue') returning reference");
      assert.match(row.reference, /-1000000$/);
    });
    await t.test('deleting an author account preserves updates with a null author', async () => {
      await role('postgres');
      await db.query('delete from auth.users where id=$1', [admin]);
      const rows = await query<{created_by: string | null}>('select created_by from public.customer_updates');
      assert.ok(rows.length > 0);
      assert.ok(rows.every(row => row.created_by === null));
    });
  } finally { await db.close(); }
});
