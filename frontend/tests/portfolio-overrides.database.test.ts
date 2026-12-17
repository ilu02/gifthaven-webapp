import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { applyPortfolioOverrides } from '../src/data/portfolioOverrides.ts';

test('portfolio metadata is public to read and admin-only to change', async () => {
  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    await db.exec(`create role anon; create role authenticated; create schema auth; create schema storage;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      grant usage on schema auth, public to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;`);
    for (const filename of ['20260923000000_initial_enquiries.sql', '20261009193645_gallery_portfolio_overrides.sql']) {
      await db.exec(await readFile(new URL(`../../supabase/migrations/${filename}`, import.meta.url), 'utf8'));
    }
    const admin = '00000000-0000-4000-8000-000000000001';
    const other = '00000000-0000-4000-8000-000000000002';
    await db.query('insert into auth.users(id) values ($1),($2)', [admin, other]);
    await db.query("insert into public.profiles(id,role) values ($1,'admin')", [admin]);
    const role = async (name: 'anon' | 'authenticated' | 'postgres', uid = '') => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [uid]);
      if (name !== 'postgres') await db.exec(`set role ${name}`);
    };
    const insert = "insert into public.portfolio_photo_overrides(photo_id,title,category,description) values ('photo-1','A picnic','Picnics','Garden table')";
    await role('anon');
    assert.equal((await db.query('select * from public.portfolio_photo_overrides')).rows.length, 0);
    await assert.rejects(db.query(insert), /permission denied/);
    await role('authenticated', other);
    await assert.rejects(db.query(insert), /row-level security/);
    await role('authenticated', admin);
    await db.query(insert);
    await db.query("update public.portfolio_photo_overrides set category='Backdrops' where photo_id='photo-1'");
    await role('anon');
    const rows = await db.query<{ category: string }>('select category from public.portfolio_photo_overrides');
    assert.equal(rows.rows[0].category, 'Backdrops');
    await role('authenticated', other);
    assert.equal((await db.query("update public.portfolio_photo_overrides set category='Birthdays' where photo_id='photo-1'")).affectedRows, 0);
    const merged = applyPortfolioOverrides([{ id: 'photo-1', title: 'Old', category: 'Birthdays', description: 'Old', image: '/old.jpg' }], [{ photo_id: 'photo-1', title: 'New', category: 'Picnics', description: 'New description' }]);
    assert.equal(merged[0].category, 'Picnics');
    assert.equal(merged[0].image, '/old.jpg');
  } finally {
    await db.close();
  }
});
