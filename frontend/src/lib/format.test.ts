import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  croppedSize,
  formatLongDate,
  portableTextToHtml,
  requireSiteSettings,
  srcsetWidths,
  telHref,
  webUrl,
  whatsappHref,
} from './format.ts';

const block = (text: string, extra: Record<string, unknown> = {}) => ({
  _type: 'block',
  _key: text,
  style: 'normal',
  markDefs: [],
  children: [{ _type: 'span', _key: `${text}-span`, text, marks: [] }],
  ...extra,
});

const linkBlock = (href: string) =>
  block('enlace', {
    markDefs: [{ _type: 'link', _key: 'l1', href }],
    children: [{ _type: 'span', _key: 's1', text: 'enlace', marks: ['l1'] }],
  });

test('a date is written in Spanish without shifting a day', () => {
  const previous = process.env.TZ;
  for (const zone of ['America/Santo_Domingo', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
    process.env.TZ = zone;
    assert.equal(formatLongDate('2022-11-25'), '25 de noviembre de 2022');
    assert.equal(formatLongDate('2026-01-01'), '1 de enero de 2026');
  }
  if (previous === undefined) delete process.env.TZ;
  else process.env.TZ = previous;
});

test('an invalid date fails instead of being printed', () => {
  assert.throws(() => formatLongDate('25/11/2022'), /Fecha no válida/);
  assert.throws(() => formatLongDate('2022-02-30'), /Fecha no válida/);
});

test('phone and WhatsApp links keep only the digits', () => {
  assert.equal(telHref('+1 (809) 467-7671'), 'tel:+18094677671');
  assert.equal(whatsappHref('+1 (809) 467-7671'), 'https://wa.me/18094677671');
});

test('an empty number produces no link', () => {
  for (const value of [undefined, null, '', '  ']) {
    assert.equal(telHref(value), undefined);
    assert.equal(whatsappHref(value), undefined);
  }
});

test('only web addresses are accepted as external links', () => {
  assert.equal(webUrl('https://instagram.com/x'), 'https://instagram.com/x');
  assert.equal(webUrl('javascript:alert(1)'), undefined);
  assert.equal(webUrl('instagram'), undefined);
  assert.equal(webUrl(''), undefined);
  assert.equal(webUrl(undefined), undefined);
});

test('settings without a document or a name fail with a clear message', () => {
  assert.throws(() => requireSiteSettings(null), /siteSettings/);
  assert.throws(() => requireSiteSettings({ name: null }), /nombre/);
  assert.throws(() => requireSiteSettings({ name: '  ' }), /nombre/);
});

test('empty settings fields are removed', () => {
  assert.deepEqual(
    requireSiteSettings({
      name: 'Escuela',
      motto: '',
      district: null,
      phone: ' ',
      email: 'a@b.do',
    }),
    { name: 'Escuela', email: 'a@b.do' },
  );
});

test('headings, lists and https links become HTML', () => {
  const html = portableTextToHtml([
    block('Título', { style: 'h2' }),
    block('uno', { listItem: 'bullet', level: 1 }),
    linkBlock('https://example.com/a'),
  ]);
  assert.match(html, /<h2>Título<\/h2>/);
  assert.match(html, /<ul><li>uno<\/li><\/ul>/);
  assert.match(html, /<a href="https:\/\/example\.com\/a">enlace<\/a>/);
});

test('a javascript: link keeps the text but is not a link', () => {
  const html = portableTextToHtml([linkBlock('javascript:alert(1)')]);
  assert.equal(html, '<p>enlace</p>');
});

test('HTML in the text is escaped', () => {
  const html = portableTextToHtml([block('<script>alert("x")</script>')]);
  assert.doesNotMatch(html, /<script/);
  assert.match(html, /&lt;script&gt;/);
});

test('an empty body produces no HTML', () => {
  assert.equal(portableTextToHtml(undefined), '');
  assert.equal(portableTextToHtml(null), '');
  assert.equal(portableTextToHtml([]), '');
});

test('the size of an uncropped image comes from its reference', () => {
  assert.deepEqual(croppedSize('image-abc123-800x1200-jpg'), { width: 800, height: 1200 });
  assert.deepEqual(croppedSize('image-abc123-800x1200-png', null), { width: 800, height: 1200 });
});

test('the crop of the editor changes the size', () => {
  const crop = { top: 0.1, bottom: 0.15, left: 0.25, right: 0 };
  assert.deepEqual(croppedSize('image-abc123-2000x1000-jpg', crop), { width: 1500, height: 750 });
});

test('an unexpected image reference fails with a clear message', () => {
  for (const ref of ['file-abc-pdf', 'image-abc-jpg', 'image-abc-0x100-jpg', '']) {
    assert.throws(() => croppedSize(ref), /Referencia de imagen no válida/);
  }
});

test('no width larger than the original is requested', () => {
  assert.deepEqual(srcsetWidths([400, 640, 960], 2000), [400, 640, 960]);
  assert.deepEqual(srcsetWidths([400, 640, 960], 900), [400, 640, 900]);
  assert.deepEqual(srcsetWidths([400, 640, 960], 640), [400, 640]);
  assert.deepEqual(srcsetWidths([400, 640, 960], 300), [300]);
});
