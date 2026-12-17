import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

test('Phase 7 migrations and admin-only operations in PostgreSQL', async (t) => {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(`set timezone='UTC';create role anon;create role authenticated;create role service_role bypassrls;
 create schema auth;create schema storage;create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth,public to anon,authenticated,service_role;grant execute on function auth.uid() to anon,authenticated,service_role;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;`);
  const dir = new URL('../../supabase/migrations/', import.meta.url);
  const files = (await readdir(dir))
    .filter((f) => f.endsWith('.sql') && !f.includes('restrict_rls_auto_enable')
      // pg_cron and pg_net are hosted Supabase extensions unavailable in PGlite.
      && !f.includes('google_calendar_scheduler_extensions')
      && !f.includes('relocate_calendar_pg_net'))
    .sort();
  for (const f of files) {
    if (f.includes('google_calendar_sync')) {
      // PGlite lacks Supabase Vault. Stub only its SQL surface so the schema,
      // trigger, and policy migration still run in real PostgreSQL.
      await db.exec(`create schema vault;create table vault.secrets(id uuid primary key default gen_random_uuid(),secret text);
        create view vault.decrypted_secrets as select id,secret decrypted_secret from vault.secrets;
        create function vault.create_secret(value text) returns uuid language plpgsql as $$declare result uuid;
          begin insert into vault.secrets(secret) values(value) returning id into result;return result;end$$;`);
      const sql = await readFile(new URL(f, dir), 'utf8');
      await db.exec(sql.replace('create extension if not exists supabase_vault with schema vault;', ''));
      continue;
    }
    if (f.includes('event_operations_crm'))
      await db.exec(`insert into public.enquiries(customer_name,email,phone,event_type,event_date,location,created_at,updated_at) values
   ('Synthetic First','TEST@example.test','0971234567','Dinner','2099-01-01','Test venue','2025-01-01','2025-01-02'),
   ('Synthetic Repeat','test@example.test','+260971234567','Dinner','2099-01-02','Test venue','2025-02-01','2025-02-02'),
   ('Synthetic Conflict','different@example.test','0971234567','Dinner','2099-01-03','Test venue','2025-03-01','2025-03-02');`);
    await db.exec(await readFile(new URL(f, dir), 'utf8'));
  }
  const admin = '00000000-0000-4000-8000-000000000001',
    other = '00000000-0000-4000-8000-000000000002';
  await db.query('insert into auth.users(id) values($1),($2)', [admin, other]);
  await db.query("insert into public.profiles(id,full_name) values($1,'Synthetic Admin')", [admin]);
  const query = async <T>(sql: string, args: unknown[] = []) => (await db.query<T>(sql, args)).rows;
  const role = async (name: string, uid = '') => {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
    if (name !== 'postgres') await db.exec(`set role ${name}`);
  };
  const tables = [
    'customers',
    'customer_notes',
    'event_tasks',
    'suppliers',
    'event_suppliers',
    'event_requirements',
    'checklist_templates',
    'google_calendar_connections',
    'google_oauth_states',
    'event_calendar_syncs',
    'google_calendar_audit',
  ];
  let eventId = '',
    customerId = '',
    taskId = '',
    supplierId = '';
  try {
    await t.test('safe backfill preserves enquiry data and only matches compatible contacts', async () => {
      const rows = await query<{
        id: string;
        customer_id: string;
        customer_name: string;
        updated_at: string;
      }>('select id,customer_id,customer_name,updated_at from public.enquiries order by created_at');
      assert.equal(rows[0].customer_id, rows[1].customer_id);
      assert.notEqual(rows[1].customer_id, rows[2].customer_id);
      assert.equal(new Date(rows[0].updated_at).toISOString(), '2025-01-02T00:00:00.000Z');
      eventId = rows[0].id;
      customerId = rows[0].customer_id;
    });
    await t.test(
      'anonymous enquiry submission links CRM server-side without accepting a chosen customer',
      async () => {
        await role('anon');
        const [service] = await query<{ id: string }>('select id from public.services limit 1');
        const payload = {
          service_ids: [service.id],
          customer_name: 'Synthetic New',
          email: 'new@example.test',
          phone: '0961234567',
          event_type: 'Dinner',
          event_date: '2099-01-01',
          location: 'Test venue',
          customer_id: customerId,
          operational_status: 'READY',
        };
        const [r] = await query<{ r: { enquiry_id: string } }>('select public.submit_enquiry($1::jsonb) r', [
          JSON.stringify(payload),
        ]);
        await role('postgres');
        const [e] = await query<{ customer_id: string; operational_status: string }>(
          'select customer_id,operational_status from public.enquiries where id=$1',
          [r.r.enquiry_id],
        );
        assert.notEqual(e.customer_id, customerId);
        assert.equal(e.operational_status, 'NOT_STARTED');
      },
    );
    await t.test('all operations tables have RLS and anonymous access is revoked', async () => {
      const rows = await query<{ relname: string; relrowsecurity: boolean }>(
        'select relname,relrowsecurity from pg_class where relname=any($1)',
        [tables],
      );
      assert.equal(rows.length, tables.length);
      assert.ok(rows.every((r) => r.relrowsecurity));
      await role('anon');
      assert.equal((await query('select business_timezone,calendar_reminders_minutes from public.business_settings')).length, 1);
      for (const table of [...tables, 'customer_summaries', 'event_task_summaries'])
        await assert.rejects(db.query(`select * from public.${table}`), /permission denied/);
      await assert.rejects(
        db.query('select public.apply_event_checklist($1,$2)', [eventId, eventId]),
        /permission denied/,
      );
    });
    await t.test(
      'non-admin cannot read or mutate CRM, tasks, suppliers, costs, requirements or templates',
      async () => {
        await role('authenticated', other);
        for (const table of [...tables.filter(table => !table.startsWith('google_') && table !== 'event_calendar_syncs'), 'customer_summaries', 'event_task_summaries'])
          assert.equal((await query(`select * from public.${table}`)).length, 0);
        for (const table of ['google_calendar_connections', 'google_oauth_states'])
          await assert.rejects(db.query(`select * from public.${table}`), /permission denied/);
        for (const table of ['event_calendar_syncs','google_calendar_audit'])
          assert.equal((await query(`select * from public.${table}`)).length, 0);
        const inputs = [
          ['customers', 'full_name', "'Blocked customer'"],
          ['customer_notes', 'customer_id,note', `'${customerId}','Blocked'`],
          ['event_tasks', 'enquiry_id,title', `'${eventId}','Blocked'`],
          ['suppliers', 'name', "'Blocked'"],
          ['event_suppliers', 'enquiry_id,supplier_id,purpose', `'${eventId}','${eventId}','Blocked'`],
          ['event_requirements', 'enquiry_id,category,description', `'${eventId}','Other','Blocked'`],
          ['checklist_templates', 'name,titles', "'Blocked',array['Task']"],
        ];
        for (const [table, cols, values] of inputs)
          await assert.rejects(db.query(`insert into public.${table}(${cols}) values(${values})`));
        for (const table of tables.filter(table => !table.startsWith('google_') && table !== 'event_calendar_syncs'))
          assert.equal((await query(`delete from public.${table} returning id`)).length, 0);
        assert.equal(
          (await query("update public.enquiries set operational_status='READY' returning id")).length,
          0,
        );
        await assert.rejects(
          db.query('select public.apply_event_checklist($1,$2)', [eventId, eventId]),
          /Admin access required/,
        );
      },
    );
    await t.test('admin notes, tasks, assignments, suppliers and requirements work', async () => {
      await role('authenticated', admin);
      await db.query("update public.enquiries set status='CONFIRMED' where id=$1", [eventId]);
      const queued = await query<{ sync_status: string }>('select sync_status from public.event_calendar_syncs where enquiry_id=$1', [eventId]);
      assert.equal(queued.length, 1);
      assert.equal(queued[0].sync_status, 'PENDING');
      await db.query("update public.enquiries set event_date='2099-01-10' where id=$1", [eventId]);
      assert.equal((await query('select id from public.event_calendar_syncs where enquiry_id=$1', [eventId])).length, 1);
      await assert.rejects(db.query("select public.calendar_vault_secret('00000000-0000-4000-8000-000000000001')"), /permission denied/);
      await db.query("insert into public.customer_notes(customer_id,note) values($1,'PRIVATE CRM NOTE')", [
        customerId,
      ]);
      const [task] = await query<{ id: string; created_by: string }>(
        "insert into public.event_tasks(enquiry_id,title,assigned_to,due_date,priority) values($1,'Confirm venue',$2,current_date-1,'HIGH') returning id,created_by",
        [eventId, admin],
      );
      taskId = task.id;
      assert.equal(task.created_by, admin);
      const [supplier] = await query<{ id: string }>(
        "insert into public.suppliers(name,notes) values('Synthetic florist','PRIVATE SUPPLIER') returning id",
      );
      supplierId = supplier.id;
      await db.query(
        "insert into public.event_suppliers(enquiry_id,supplier_id,purpose,quoted_cost,actual_cost) values($1,$2,'Flowers',500,450)",
        [eventId, supplierId],
      );
      await db.query(
        "insert into public.event_requirements(enquiry_id,category,description,quantity) values($1,'Flowers','PRIVATE REQUIREMENT',5)",
        [eventId],
      );
      await db.query("update public.event_requirements set status='READY' where enquiry_id=$1", [eventId]);
      await db.query("update public.event_suppliers set status='CONFIRMED' where enquiry_id=$1", [eventId]);
      await db.query('update public.suppliers set active=false where id=$1', [supplierId]);
      assert.equal((await query('select * from public.event_tasks')).length, 1);
    });
    await t.test('task completion timestamps are stable and reopening clears them', async () => {
      const [a] = await query<{ completed_at: string }>(
        "update public.event_tasks set status='DONE' where id=$1 returning completed_at",
        [taskId],
      );
      assert.ok(a.completed_at);
      const [b] = await query<{ completed_at: string }>(
        "update public.event_tasks set description='Edited' where id=$1 returning completed_at",
        [taskId],
      );
      assert.deepEqual(a.completed_at, b.completed_at);
      const [c] = await query<{ completed_at: string | null }>(
        "update public.event_tasks set status='TODO' where id=$1 returning completed_at",
        [taskId],
      );
      assert.equal(c.completed_at, null);
      await assert.rejects(
        db.query("update public.event_tasks set priority='EXTREME' where id=$1", [taskId]),
        /check constraint/,
      );
      await assert.rejects(
        db.query('update public.event_tasks set assigned_to=$2 where id=$1', [taskId, other]),
        /foreign key/,
      );
    });
    await t.test('reusable templates apply atomically and do not duplicate unchanged titles', async () => {
      const [template] = await query<{ id: string }>(
        "insert into public.checklist_templates(name,titles) values('Dinner',array['Confirm venue','Arrange transport']) returning id",
      );
      const [a] = await query<{ n: number }>('select public.apply_event_checklist($1,$2) n', [
        eventId,
        template.id,
      ]);
      assert.equal(a.n, 1);
      const [b] = await query<{ n: number }>('select public.apply_event_checklist($1,$2) n', [
        eventId,
        template.id,
      ]);
      assert.equal(b.n, 0);
      await db.query(
        "update public.checklist_templates set titles=array['Should roll back',''] where id=$1",
        [template.id],
      );
      await assert.rejects(
        db.query('select public.apply_event_checklist($1,$2)', [eventId, template.id]),
        /Invalid task title/,
      );
      assert.equal(
        (await query("select * from public.event_tasks where title='Should roll back'")).length,
        0,
      );
    });
    await t.test(
      'readiness is manual; completion synchronizes statuses without completing tasks',
      async () => {
        await db.query("update public.enquiries set operational_status='READY' where id=$1", [eventId]);
        await assert.rejects(
          db.query("update public.enquiries set operational_status='COMPLETED' where id=$1", [eventId]),
          /Complete the event/,
        );
        const [e] = await query<{ operational_status: string; completed_at: string }>(
          "update public.enquiries set status='COMPLETED' where id=$1 returning operational_status,completed_at",
          [eventId],
        );
        assert.equal(e.operational_status, 'COMPLETED');
        assert.ok(e.completed_at);
        assert.equal(
          (await query("select * from public.event_tasks where enquiry_id=$1 and status<>'DONE'", [eventId]))
            .length,
          2,
        );
        await db.query("update public.enquiries set status='CONFIRMED' where id=$1", [eventId]);
      },
    );
    await t.test('tracking and quotation projections exclude all private operations', async () => {
      const [e] = await query<{ tracking_token: string }>(
        'select tracking_token from public.enquiries where id=$1',
        [eventId],
      );
      const [q] = await query<{ id: string }>(
        'insert into public.quotations(enquiry_id) values($1) returning id',
        [eventId],
      );
      await db.query('select public.save_quotation_draft($1,$2::jsonb)', [
        q.id,
        JSON.stringify({
          items: [{ description: 'Public setup', quantity: 1, unit_price: 100 }],
          discount_amount: 0,
          tax_amount: 0,
          valid_until: '2099-12-31',
        }),
      ]);
      const [sent] = await query<{ public_token: string }>(
        'select public_token from public.send_quotation($1)',
        [q.id],
      );
      await role('service_role');
      for (const [fn, token] of [
        ['customer_tracking_snapshot', e.tracking_token],
        ['get_public_quotation', sent.public_token],
      ]) {
        const rows = await query(`select public.${fn}($1) payload`, [token]);
        const text = JSON.stringify(rows);
        for (const secret of [
          'PRIVATE CRM',
          'PRIVATE SUPPLIER',
          'PRIVATE REQUIREMENT',
          'quoted_cost',
          'actual_cost',
          'operational_status',
          'assigned_to',
          'customer_id',
          'event_tasks',
        ])
          assert.ok(!text.includes(secret), `${fn} leaked ${secret}`);
      }
    });
    await t.test('ambiguous contacts and names alone never merge customers', async () => {
      await role('postgres');
      const [a] = await query<{ customer_id: string }>(
        "insert into public.enquiries(customer_name,email,phone,event_type,event_date,location) values('Same Name','ambiguous-a@example.test','0951234567','Dinner','2099-01-01','Test venue') returning customer_id",
      );
      const [b] = await query<{ customer_id: string }>(
        "insert into public.enquiries(customer_name,email,phone,event_type,event_date,location) values('Same Name','ambiguous-b@example.test','0941234567','Dinner','2099-01-01','Test venue') returning customer_id",
      );
      const [c] = await query<{ customer_id: string }>(
        "insert into public.enquiries(customer_name,email,phone,event_type,event_date,location) values('Same Name','ambiguous-a@example.test','0941234567','Dinner','2099-01-01','Test venue') returning customer_id",
      );
      assert.equal(new Set([a.customer_id, b.customer_id, c.customer_id]).size, 3);
    });
    await t.test('deleting an admin preserves authored CRM notes and assigned tasks', async () => {
      await role('postgres');
      const disposable = '00000000-0000-4000-8000-000000000003';
      await db.query('insert into auth.users(id) values($1)', [disposable]);
      await db.query('insert into public.profiles(id) values($1)', [disposable]);
      await db.query("update public.enquiries set status='CONFIRMED' where id=$1", [eventId]);
      await role('authenticated', disposable);
      const [n] = await query<{ id: string }>(
        "insert into public.customer_notes(customer_id,note) values($1,'Keep after author deletion') returning id",
        [customerId],
      );
      const [task] = await query<{ id: string }>(
        "insert into public.event_tasks(enquiry_id,title,assigned_to) values($1,'Keep after assignee deletion',$2) returning id",
        [eventId, disposable],
      );
      await role('postgres');
      await db.query('delete from auth.users where id=$1', [disposable]);
      const [savedNote] = await query<{ author_id: string | null }>(
        'select author_id from public.customer_notes where id=$1',
        [n.id],
      );
      assert.equal(savedNote.author_id, null);
      const [savedTask] = await query<{ created_by: string | null; assigned_to: string | null }>(
        'select created_by,assigned_to from public.event_tasks where id=$1',
        [task.id],
      );
      assert.equal(savedTask.created_by, null);
      assert.equal(savedTask.assigned_to, null);
    });
    await t.test('non-admin cannot modify existing private records or read invoker aggregates', async () => {
      await role('authenticated', other);
      for (const [table, column, value] of [
        ['customers', 'full_name', "'Hijacked'"],
        ['customer_notes', 'note', "'Hijacked'"],
        ['event_tasks', 'status', "'DONE'"],
        ['suppliers', 'active', 'true'],
        ['event_suppliers', 'actual_cost', '0'],
        ['event_requirements', 'quantity', '999'],
        ['checklist_templates', 'name', "'Hijacked'"],
      ])
        assert.equal((await query(`update public.${table} set ${column}=${value} returning id`)).length, 0);
      assert.equal((await query('select * from public.customer_summaries')).length, 0);
      assert.equal((await query('select * from public.event_task_summaries')).length, 0);
    });
  } finally {
    await db.close();
  }
});
