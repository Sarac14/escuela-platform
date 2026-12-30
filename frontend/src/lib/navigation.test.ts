import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isCurrentPath, navItems } from './navigation.ts';

test('home only matches the root path', () => {
  assert.equal(isCurrentPath('/', '/'), true);
  assert.equal(isCurrentPath('/niveles', '/'), false);
  assert.equal(isCurrentPath('/', '/niveles'), false);
});

test('a trailing slash is ignored', () => {
  assert.equal(isCurrentPath('/niveles/', '/niveles'), true);
  assert.equal(isCurrentPath('/niveles', '/niveles/'), true);
});

test('subroutes mark their section', () => {
  assert.equal(isCurrentPath('/noticias/algo', '/noticias'), true);
});

test('a shared prefix is not a match', () => {
  assert.equal(isCurrentPath('/niveles-x', '/niveles'), false);
});

test('menu routes are unique', () => {
  const hrefs = navItems.map((item) => item.href);
  assert.equal(new Set(hrefs).size, hrefs.length);
});

test('the .html of the build does not hide the current section', () => {
  assert.equal(isCurrentPath('/index.html', '/'), true);
  assert.equal(isCurrentPath('/niveles.html', '/niveles'), true);
  assert.equal(isCurrentPath('/noticias/acto.html', '/noticias'), true);
  assert.equal(isCurrentPath('/niveles.html', '/'), false);
});
