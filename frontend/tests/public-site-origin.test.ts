import assert from 'node:assert/strict';
import test from 'node:test';
import { resolvePublicSiteOrigin } from '../src/utils/publicSiteOrigin.ts';

test('immutable Vercel previews share links on their current deployment', () => {
  assert.equal(
    resolvePublicSiteOrigin('https://older-preview.vercel.app', 'https://current-preview.vercel.app'),
    'https://current-preview.vercel.app',
  );
});

test('canonical domains and local fallback keep their configured behavior', () => {
  assert.equal(resolvePublicSiteOrigin('https://giftheaven.zm', 'https://current-preview.vercel.app'), 'https://giftheaven.zm');
  assert.equal(resolvePublicSiteOrigin('', 'http://127.0.0.1:5173'), 'http://127.0.0.1:5173');
});
