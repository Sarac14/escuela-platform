import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  activitiesContent,
  admissionsContent,
  admissionsIntro,
  anchorIds,
  canonicalUrl,
  croppedSize,
  formatLongDate,
  hasSchoolContent,
  hasContactWay,
  hasContent,
  homeContent,
  levelsContent,
  mapSearchUrl,
  mosaicRows,
  newsArticleJsonLd,
  objectPosition,
  pageIndexable,
  pageLevels,
  portableTextToHtml,
  requireSiteSettings,
  schoolContent,
  schoolValues,
  schoolJsonLd,
  sectionTones,
  serializeJsonLd,
  sitemapEntries,
  sitemapXml,
  srcsetWidths,
  splitParagraphs,
  telHref,
  truncateWords,
  webUrl,
  whatsappHref,
  wrapIndex,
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

test('the map link searches for the encoded name and address', () => {
  assert.equal(
    mapSearchUrl('Escuela A&B', 'Av. Olímpica #1, Santiago'),
    'https://www.google.com/maps/search/?api=1&query=Escuela%20A%26B%2C%20Av.%20Ol%C3%ADmpica%20%231%2C%20Santiago',
  );
});

test('without an address there is no map link', () => {
  for (const address of [undefined, null, '', '  ']) {
    assert.equal(mapSearchUrl('Escuela', address), undefined);
  }
});

test('a description is cut between words', () => {
  assert.equal(truncateWords('uno dos tres', 20), 'uno dos tres');
  assert.equal(truncateWords('uno dos tres', 10), 'uno dos…');
  assert.equal(truncateWords('uno dos, tres', 10), 'uno dos…');
  assert.equal(truncateWords('abcdefghij', 5), 'abcd…');
  assert.equal(truncateWords('  uno\n\n dos ', 20), 'uno dos');
  assert.ok(truncateWords('palabra '.repeat(50)).length <= 155);
});

test('text is split into paragraphs by line breaks', () => {
  assert.deepEqual(splitParagraphs('uno\r\n\r\n  dos \ntres\n'), ['uno', 'dos', 'tres']);
  for (const text of [undefined, null, '', ' \n ']) {
    assert.deepEqual(splitParagraphs(text), []);
  }
});

const image = { asset: { _ref: 'image-a-1x1-jpg' } };

test('a missing home page gives empty content', () => {
  const empty = {
    heroSlides: [],
    introTitle: 'Nuestra escuela',
    introParagraphs: [],
    introImage: null,
    mission: [],
    vision: [],
    values: [],
    levels: [],
    activities: [],
    teamPhotos: [],
    admissionsParagraphs: [],
  };
  assert.deepEqual(homeContent(null), empty);
  assert.deepEqual(
    homeContent({
      heroSlides: null,
      introTitle: ' ',
      introImage: { alt: 'sin archivo' },
      mission: '',
      values: ['', '  ', null],
      levels: [{ title: ' ' }],
      activities: null,
    }),
    empty,
  );
});

test('images without an asset are skipped', () => {
  const content = homeContent({
    heroSlides: [{ alt: 'sin archivo' }, image, null],
    teamPhotos: [{ caption: 'sin archivo' }, { ...image, caption: 'Equipo' }],
  });
  assert.deepEqual(content.heroSlides, [image]);
  assert.deepEqual(content.teamPhotos, [{ ...image, caption: 'Equipo' }]);
});

test('levels and activities are cleaned up', () => {
  const content = homeContent({
    values: [' Respeto ', ''],
    levels: [{ title: ' Nivel ', grades: ' ', description: 'a\nb', image: null }],
    activities: [{ title: 'Feria', photos: [image, { alt: 'x' }, image, image, image] }],
  });
  assert.deepEqual(content.values, ['Respeto']);
  assert.deepEqual(content.levels, [
    { title: 'Nivel', grades: '', description: ['a', 'b'], image: null },
  ]);
  assert.equal(content.activities[0]?.photos.length, 3);
  assert.deepEqual(content.activities[0]?.description, []);
});

test('the carousel index wraps around at both ends', () => {
  assert.equal(wrapIndex(1, 3), 1);
  assert.equal(wrapIndex(3, 3), 0);
  assert.equal(wrapIndex(-1, 3), 2);
  assert.equal(wrapIndex(5, 0), 0);
});

test('the hotspot becomes a position inside the cropped image', () => {
  const hotspot = { x: 0.5, y: 0.25, width: 1, height: 1 };
  assert.equal(objectPosition(hotspot), '50% 25%');
  assert.equal(objectPosition(hotspot, { top: 0, bottom: 0, left: 0.2, right: 0.2 }), '50% 25%');
  assert.equal(objectPosition(hotspot, { top: 0.5, bottom: 0, left: 0, right: 0 }), '50% 0%');
  assert.equal(objectPosition(null), '50% 50%');
});

test('a missing school page gives empty content', () => {
  const empty = {
    introParagraphs: [],
    introImage: null,
    milestones: [],
    tributeName: '',
    tributeParagraphs: [],
    tributeImage: null,
    philosophyParagraphs: [],
    values: [],
    methodsParagraphs: [],
    methods: [],
    methodsPhotos: [],
  };
  assert.deepEqual(schoolContent(null), empty);
  assert.deepEqual(
    schoolContent({
      introText: ' ',
      introImage: { alt: 'sin archivo' },
      milestones: [{ date: '2022', title: ' ' }, null],
      tributeName: '  ',
      values: [{ description: 'sin nombre' }],
      methods: null,
      methodsPhotos: [{ alt: 'sin archivo' }, null],
    }),
    empty,
  );
  assert.equal(hasSchoolContent(schoolContent(null)), false);
});

test('a complete school page is cleaned up', () => {
  const content = schoolContent({
    introText: 'uno\ndos',
    introImage: image,
    milestones: [
      { date: '2022-11-25', title: ' Apertura ', description: 'a\nb', image },
      { date: ' Hoy ', title: 'Ahora', image: { alt: 'sin archivo' } },
    ],
    tributeName: ' Nombre ',
    tributeText: 'texto',
    tributeImage: image,
    philosophyText: 'idea',
    values: [{ title: ' Respeto ', description: 'cuidar' }],
    methodsText: 'así',
    methods: [{ title: ' Proyectos ' }],
    methodsPhotos: [image],
  });
  assert.deepEqual(content, {
    introParagraphs: ['uno', 'dos'],
    introImage: image,
    milestones: [
      {
        date: '25 de noviembre de 2022',
        isoDate: '2022-11-25',
        title: 'Apertura',
        description: ['a', 'b'],
        image,
      },
      { date: 'Hoy', isoDate: undefined, title: 'Ahora', description: [], image: null },
    ],
    tributeName: 'Nombre',
    tributeParagraphs: ['texto'],
    tributeImage: image,
    philosophyParagraphs: ['idea'],
    values: [{ title: 'Respeto', description: ['cuidar'] }],
    methodsParagraphs: ['así'],
    methods: [{ title: 'Proyectos', description: [] }],
    methodsPhotos: [image],
  });
  assert.equal(hasSchoolContent(content), true);
});

test('only three photos of the methods are kept, skipping those without a file', () => {
  const photos = [{ alt: 'x' }, image, image, image, image];
  assert.equal(schoolContent({ methodsPhotos: photos }).methodsPhotos.length, 3);
});

test('without values of its own the school page uses the names of the home page', () => {
  assert.deepEqual(schoolValues([], ['Respeto']), [{ title: 'Respeto', description: [] }]);
  const own = [{ title: 'Orden', description: ['a'] }];
  assert.deepEqual(schoolValues(own, ['Respeto']), own);
});

const photo = { asset: { _ref: 'image-abc-300x400-jpg' } };
const emptyLevels = {
  introParagraphs: [],
  introImage: null,
  levels: [],
  supportParagraphs: [],
  supports: [],
};
const emptyActivities = { introParagraphs: [], introImage: null, activities: [] };

test('a missing or empty levels page has no content', () => {
  assert.deepEqual(levelsContent(null), emptyLevels);
  assert.deepEqual(
    levelsContent({
      introText: '  ',
      introImage: { alt: 'sin archivo' },
      levels: [null, { grades: '1.º' }],
      supportText: null,
      supports: null,
    }),
    emptyLevels,
  );
  assert.equal(hasContent(levelsContent(null)), false);
});

test('a complete levels page is cleaned up', () => {
  const content = levelsContent({
    introText: 'uno\ndos',
    introImage: photo,
    levels: [
      {
        title: ' Primero ',
        grades: ' 1.º a 3.º ',
        description: 'a\nb',
        highlights: [' Lectura ', '', null],
        photos: [photo],
      },
    ],
    supportText: 'apoyo',
    supports: [{ title: ' Orientación ', description: 'c' }],
  });
  assert.deepEqual(content, {
    introParagraphs: ['uno', 'dos'],
    introImage: photo,
    levels: [
      {
        title: 'Primero',
        grades: '1.º a 3.º',
        description: ['a', 'b'],
        highlights: ['Lectura'],
        photos: [photo],
      },
    ],
    supportParagraphs: ['apoyo'],
    supports: [{ title: 'Orientación', description: ['c'] }],
  });
  assert.equal(hasContent(content), true);
});

test('a level with half its data keeps three photos at most, only those with a file', () => {
  const [level] = levelsContent({
    levels: [{ title: 'A', photos: [{ alt: 'x' }, null, photo, photo, photo, photo] }],
  }).levels;
  assert.deepEqual(level, {
    title: 'A',
    grades: '',
    description: [],
    highlights: [],
    photos: [photo, photo, photo],
  });
});

test('without levels of its own the levels page uses those of the home page', () => {
  const home = [{ title: 'Primario', grades: '1.º', description: ['a'], image: photo }];
  assert.deepEqual(pageLevels([], home), [
    { title: 'Primario', grades: '1.º', description: ['a'], highlights: [], photos: [photo] },
  ]);
  assert.deepEqual(pageLevels([], [{ ...home[0]!, image: null }])[0]!.photos, []);
  const own = [{ title: 'B', grades: '', description: [], highlights: [], photos: [] }];
  assert.deepEqual(pageLevels(own, home), own);
});

test('a missing or empty activities page has no content', () => {
  assert.deepEqual(activitiesContent(null), emptyActivities);
  assert.deepEqual(
    activitiesContent({ introText: '', activities: [null, { period: 'mayo' }] }),
    emptyActivities,
  );
  assert.equal(hasContent(activitiesContent(null)), false);
});

test('activities are cleaned up and keep twelve photos at most', () => {
  const content = activitiesContent({
    introText: 'hola',
    introImage: photo,
    activities: [
      {
        title: ' Feria ',
        period: ' Mayo ',
        description: 'a\nb',
        photos: [{ alt: 'x' }, ...Array.from({ length: 15 }, () => photo)],
      },
      { title: 'Acto' },
    ],
  });
  assert.equal(content.activities[0]!.photos.length, 12);
  assert.deepEqual(
    { ...content.activities[0], photos: [] },
    { title: 'Feria', period: 'Mayo', description: ['a', 'b'], photos: [] },
  );
  assert.deepEqual(content.activities[1], {
    title: 'Acto',
    period: '',
    description: [],
    photos: [],
  });
  assert.equal(hasContent(content), true);
});

test('anchor ids come from the title, without accents, and never repeat', () => {
  assert.deepEqual(anchorIds(['Día de la Niñez', '¡Feria científica!', '***']), [
    'actividad-dia-de-la-ninez',
    'actividad-feria-cientifica',
    'actividad-sin-titulo',
  ]);
  assert.deepEqual(anchorIds(['Acto', 'Ácto', 'Acto 2', 'acto']), [
    'actividad-acto',
    'actividad-acto-2',
    'actividad-acto-2-2',
    'actividad-acto-3',
  ]);
});

test('every number of photos fills whole rows of the mosaic', () => {
  for (let count = 1; count <= 12; count += 1) {
    const rows = mosaicRows(count);
    assert.equal(
      rows.reduce((sum, size) => sum + size, 0),
      count,
    );
    assert.ok(rows.every((size) => size >= 1 && size <= 4));
    // Only a single photo is left on its own; from five on the sizes vary.
    if (count > 1) assert.ok(!rows.includes(1));
    if (count >= 5) assert.ok(new Set(rows).size > 1);
  }
  assert.deepEqual(mosaicRows(0), []);
});

test('admissions without a document are empty', () => {
  const content = admissionsContent(null);
  assert.deepEqual(content, {
    introParagraphs: [],
    introImage: null,
    dates: [],
    steps: [],
    requirements: [],
    questions: [],
  });
  assert.equal(hasContent(content), false);
});

test('complete admissions are cleaned up', () => {
  assert.deepEqual(
    admissionsContent({
      introText: 'a\nb',
      introImage: photo,
      dates: [{ title: ' Inscripción ', when: ' Agosto ' }],
      steps: [{ title: ' Visita ', description: 'c\nd' }],
      requirements: [{ title: ' Documentos ', items: [' Uno ', 'Dos'] }],
      questions: [{ question: ' ¿Cómo? ', answer: 'e\nf' }],
    }),
    {
      introParagraphs: ['a', 'b'],
      introImage: photo,
      dates: [{ title: 'Inscripción', when: 'Agosto' }],
      steps: [{ title: 'Visita', description: ['c', 'd'] }],
      requirements: [{ title: 'Documentos', items: ['Uno', 'Dos'] }],
      questions: [{ question: '¿Cómo?', answer: ['e', 'f'] }],
    },
  );
});

test('incomplete admissions entries are dropped', () => {
  const content = admissionsContent({
    introImage: { alt: 'sin archivo' },
    dates: [null, { title: 'Sin cuándo' }, { when: 'Agosto' }, { title: ' ', when: 'x' }],
    steps: [null, { description: 'sin título' }, { title: 'Solo título' }],
    requirements: [
      null,
      { title: 'Sin elementos' },
      { title: 'Vacíos', items: [' ', null] },
      { items: ['sin título'] },
    ],
    questions: [null, { question: '¿Sin respuesta?', answer: ' \n ' }, { answer: 'sola' }],
  });
  assert.deepEqual(content.dates, []);
  assert.deepEqual(content.steps, [{ title: 'Solo título', description: [] }]);
  assert.deepEqual(content.requirements, []);
  assert.deepEqual(content.questions, []);
  assert.equal(content.introImage, null);
});

test('the admissions intro falls back to the home page and then to a fixed text', () => {
  assert.deepEqual(admissionsIntro(['propio'], ['portada']), ['propio']);
  assert.deepEqual(admissionsIntro([], ['portada']), ['portada']);
  assert.deepEqual(admissionsIntro([], []), [
    'Escríbenos o llámanos y te explicamos cómo inscribir a tu hijo o hija.',
  ]);
});

test('a WhatsApp link can open with a message', () => {
  assert.equal(
    whatsappHref('+1 (809) 555-0000', 'Hola, ¿qué tal?'),
    'https://wa.me/18095550000?text=Hola%2C%20%C2%BFqu%C3%A9%20tal%3F',
  );
  assert.equal(whatsappHref('', 'Hola'), undefined);
});

test('a way of contact is anything a visitor can use', () => {
  const name = 'Escuela';
  assert.equal(hasContactWay({ name }), false);
  assert.equal(hasContactWay({ name, openingHours: '8 a 4', phone: 'x', instagramUrl: 'no' }), false);
  for (const way of [
    { phone: '809' },
    { whatsapp: '809' },
    { email: 'a@b.do' },
    { address: 'Calle' },
    { instagramUrl: 'https://instagram.com/x' },
    { facebookUrl: 'https://facebook.com/x' },
  ]) {
    assert.equal(hasContactWay({ name, ...way }), true);
  }
});

test('visible sections never share a background with the next one', () => {
  const tones = sectionTones([true, false, true, true, true, false, true]);
  assert.deepEqual(tones, [
    'bg-white',
    undefined,
    'bg-cream',
    'bg-surface',
    'bg-white',
    undefined,
    'bg-cream',
  ]);
});

const origin = 'https://escuelayolandasantana.edu.do';

test('a canonical address has no .html, no trailing slash and keeps the root', () => {
  const cases = [
    ['/', '/'],
    ['/index.html', '/'],
    ['/niveles.html', '/niveles'],
    ['/niveles/', '/niveles'],
    ['/noticias/index.html', '/noticias'],
    ['/noticias/regreso.html', '/noticias/regreso'],
    ['/noticias/año', '/noticias/a%C3%B1o'],
    ['/noticias/a%C3%B1o', '/noticias/a%C3%B1o'],
  ] as const;
  for (const [path, expected] of cases) {
    assert.equal(canonicalUrl(path, origin), origin + expected);
  }
});

test('JSON-LD cannot close its script element', () => {
  const json = serializeJsonLd({ name: '</script><!--' });
  assert.equal(json.includes('<'), false);
  assert.deepEqual(JSON.parse(json), { name: '</script><!--' });
});

const publisher = { name: 'Escuela', logo: 'https://example.com/logo.png' };

test('the school data leaves out what is empty', () => {
  const data = schoolJsonLd(
    { name: 'Escuela', instagramUrl: 'javascript:alert(1)' },
    { url: origin, logo: publisher.logo },
  );
  assert.deepEqual(data, {
    '@context': 'https://schema.org',
    '@type': 'ElementarySchool',
    name: 'Escuela',
    url: origin,
    logo: publisher.logo,
  });
});

test('the school data holds every setting that exists', () => {
  const data = schoolJsonLd(
    {
      name: 'Escuela',
      motto: 'Lema',
      foundedOn: '2000-01-02',
      address: 'Calle 1',
      phone: '809-000-0000',
      email: 'a@example.com',
      instagramUrl: 'https://instagram.com/x',
      facebookUrl: 'https://facebook.com/x',
    },
    { url: origin, logo: publisher.logo },
  );
  assert.equal(data.slogan, 'Lema');
  assert.equal(data.foundingDate, '2000-01-02');
  assert.equal(data.address, 'Calle 1');
  assert.equal(data.telephone, '809-000-0000');
  assert.equal(data.email, 'a@example.com');
  assert.deepEqual(data.sameAs, ['https://instagram.com/x', 'https://facebook.com/x']);
});

test('a news article omits a missing image', () => {
  const article = {
    headline: 'Regreso',
    publishedOn: '2026-12-20',
    url: 'https://example.com/noticias/regreso',
    publisher,
  };
  const data = newsArticleJsonLd(article);
  assert.equal('image' in data, false);
  assert.equal(data.datePublished, '2026-12-20');
  assert.equal(data.mainEntityOfPage, article.url);
  assert.deepEqual(data.publisher, { '@type': 'Organization', ...publisher });
  assert.equal(newsArticleJsonLd({ ...article, image: 'x.jpg' }).image, 'x.jpg');
});

const paths = (entries: { loc: string }[]) => entries.map(({ loc }) => loc.slice(origin.length));

test('empty pages are left out of the sitemap', () => {
  const entries = sitemapEntries(
    {
      settings: { name: 'Escuela' },
      home: homeContent(null),
      school: schoolContent(null),
      levels: levelsContent(null),
      activities: activitiesContent(null),
      posts: [],
    },
    origin,
  );
  assert.deepEqual(paths(entries), ['/']);
  assert.equal(pageIndexable.news([]), false);
});

test('filled pages and every news post are in the sitemap', () => {
  const entries = sitemapEntries(
    {
      settings: { name: 'Escuela', address: 'Calle 1' },
      home: homeContent({ levels: [{ title: 'Primario' }] }),
      school: schoolContent({ introText: 'Hola' }),
      levels: levelsContent(null),
      activities: activitiesContent({ introText: 'Hola' }),
      posts: [{ slug: 'regreso', publishedOn: '2026-12-20' }],
    },
    origin,
  );
  assert.deepEqual(paths(entries), [
    '/',
    '/la-escuela',
    '/niveles',
    '/actividades',
    '/noticias',
    '/admisiones',
    '/contacto',
    '/noticias/regreso',
  ]);
  assert.equal(entries.at(-1)?.lastmod, '2026-12-20');
});

test('the sitemap XML is escaped', () => {
  const xml = sitemapXml([{ loc: 'https://example.com/?b=1&c=<2>', lastmod: '2026-12-20' }]);
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
  assert.ok(
    xml.includes(
      '<loc>https://example.com/?b=1&amp;c=&lt;2&gt;</loc><lastmod>2026-12-20</lastmod>',
    ),
  );
});
