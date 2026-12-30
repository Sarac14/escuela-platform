import { toHTML } from '@portabletext/to-html';

export interface SiteSettings {
  name: string;
  motto?: string;
  /** YYYY-MM-DD */
  foundedOn?: string;
  district?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  openingHours?: string;
  instagramUrl?: string;
  facebookUrl?: string;
}

/** A settings document as GROQ returns it: any field may be missing. */
export type RawSiteSettings = { [Key in keyof SiteSettings]?: string | null };

export type PortableTextBody = Parameters<typeof toHTML>[0];

// UTC on both sides, so a date never moves a day with the time zone of the build.
const longDate = /* @__PURE__ */ new Intl.DateTimeFormat('es-DO', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

/** "2022-11-25" to "25 de noviembre de 2022". */
export function formatLongDate(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== isoDate) {
    throw new Error(`Fecha no válida en Sanity: "${isoDate}". Se esperaba AAAA-MM-DD.`);
  }
  return longDate.format(date);
}

const digitsOf = (phone: string | null | undefined) => phone?.replace(/\D/g, '') ?? '';

export function telHref(phone: string | null | undefined): string | undefined {
  const digits = digitsOf(phone);
  if (!digits) return undefined;
  return `tel:${phone?.trim().startsWith('+') ? '+' : ''}${digits}`;
}

export function whatsappHref(
  phone: string | null | undefined,
  message?: string,
): string | undefined {
  const digits = digitsOf(phone);
  if (!digits) return undefined;
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

export function webUrl(value: string | null | undefined): string | undefined {
  return value && /^https?:\/\//i.test(value) ? value : undefined;
}

/** Fails without a document or a name, and drops the empty optional fields. */
export function requireSiteSettings(raw: RawSiteSettings | null): SiteSettings {
  if (!raw) {
    throw new Error(
      'Falta el documento "siteSettings" en Sanity. Créalo y publícalo antes de generar el sitio.',
    );
  }
  const filled = Object.fromEntries(
    Object.entries(raw).filter(([, value]) => typeof value === 'string' && value.trim() !== ''),
  ) as Partial<SiteSettings>;
  const { name } = filled;
  if (!name) {
    throw new Error(
      'El documento "siteSettings" de Sanity no tiene nombre. Rellénalo y publícalo.',
    );
  }
  return { ...filled, name };
}

/** Text is escaped and links with an unsafe scheme are dropped by the library. */
export function portableTextToHtml(body: PortableTextBody | null | undefined): string {
  return body ? toHTML(body) : '';
}

/** Fractions of each side that the editor cut away. */
export interface ImageCrop {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** Pixel size of a Sanity image once cropped, read from its asset reference. */
export function croppedSize(ref: string, crop?: ImageCrop | null) {
  const match = /^image-[^-]+-([1-9]\d*)x([1-9]\d*)-[a-z0-9]+$/i.exec(ref);
  if (!match) {
    throw new Error(
      `Referencia de imagen no válida en Sanity: "${ref}". Vuelve a subir la imagen.`,
    );
  }
  const width = Number(match[1]);
  const height = Number(match[2]);
  const { top = 0, bottom = 0, left = 0, right = 0 } = crop ?? {};
  // Rounded the same way as @sanity/image-url builds its `rect`.
  return {
    width: Math.round(width - right * width - Math.round(left * width)),
    height: Math.round(height - bottom * height - Math.round(top * height)),
  };
}

/** The candidate widths that do not enlarge an image `max` pixels wide; never empty. */
export function srcsetWidths(widths: number[], max: number): number[] {
  const fitting = widths.filter((width) => width <= max);
  if (fitting.length < widths.length && !fitting.includes(max)) fitting.push(max);
  return fitting;
}

export interface SanityImage {
  asset: { _ref: string };
  crop?: ImageCrop | null;
  hotspot?: { x: number; y: number; width: number; height: number } | null;
  alt?: string | null;
}

export interface SanityPhoto extends SanityImage {
  caption?: string | null;
}

/** An image field can be saved in Sanity before a file is uploaded to it. */
type RawImage<Image> = Partial<Image> | null;

type Text = string | null;
type List<Item> = (Item | null)[] | null;

interface RawLevel {
  title?: Text;
  grades?: Text;
  description?: Text;
  image?: RawImage<SanityImage>;
}

interface RawActivity {
  title?: Text;
  description?: Text;
  photos?: RawImage<SanityImage>[] | null;
}

export interface RawHomePage {
  heroSlides?: RawImage<SanityImage>[] | null;
  introTitle?: Text;
  introText?: Text;
  introImage?: RawImage<SanityImage>;
  mission?: Text;
  vision?: Text;
  values?: List<string>;
  levels?: List<RawLevel>;
  activities?: List<RawActivity>;
  teamPhotos?: RawImage<SanityPhoto>[] | null;
  admissionsText?: Text;
}

export interface Level {
  title: string;
  grades: string;
  description: string[];
  image: SanityImage | null;
}

export interface Activity {
  title: string;
  description: string[];
  photos: SanityImage[];
}

export interface HomeContent {
  heroSlides: SanityImage[];
  introTitle: string;
  introParagraphs: string[];
  introImage: SanityImage | null;
  mission: string[];
  vision: string[];
  values: string[];
  levels: Level[];
  activities: Activity[];
  teamPhotos: SanityPhoto[];
  admissionsParagraphs: string[];
}

export function splitParagraphs(text: string | null | undefined): string[] {
  return (text ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

const hasAsset = <Image extends SanityImage>(image: RawImage<Image> | undefined): image is Image =>
  Boolean(image?.asset);

const imageOrNull = (image: RawImage<SanityImage> | undefined) =>
  hasAsset<SanityImage>(image) ? image : null;

const images = <Image extends SanityImage>(list: RawImage<Image>[] | null | undefined) =>
  (list ?? []).filter(hasAsset<Image>);

/** The entries of a list that have a title, with that title trimmed. */
const titled = <Item extends { title?: Text }>(list: List<Item> | undefined) =>
  (list ?? []).flatMap((item) => {
    const title = item?.title?.trim();
    return item && title ? [{ ...item, title }] : [];
  });

/** The home page is optional as a whole, and so is each of its fields. */
export function homeContent(raw: RawHomePage | null): HomeContent {
  return {
    heroSlides: images(raw?.heroSlides),
    introTitle: raw?.introTitle?.trim() || 'Nuestra escuela',
    introParagraphs: splitParagraphs(raw?.introText),
    introImage: imageOrNull(raw?.introImage),
    mission: splitParagraphs(raw?.mission),
    vision: splitParagraphs(raw?.vision),
    values: (raw?.values ?? []).map((value) => value?.trim() ?? '').filter(Boolean),
    levels: titled(raw?.levels).map(({ title, grades, description, image }) => ({
      title,
      grades: grades?.trim() ?? '',
      description: splitParagraphs(description),
      image: imageOrNull(image),
    })),
    activities: titled(raw?.activities).map(({ title, description, photos }) => ({
      title,
      description: splitParagraphs(description),
      photos: images(photos).slice(0, 3),
    })),
    teamPhotos: images(raw?.teamPhotos),
    admissionsParagraphs: splitParagraphs(raw?.admissionsText),
  };
}

/** Cuts between words so that the result, ellipsis included, fits in `max` characters. */
export function truncateWords(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > 0 ? slice.slice(0, lastSpace) : slice.slice(0, max - 1);
  return `${cut.replace(/[.,;:]+$/, '')}…`;
}

export function mapSearchUrl(name: string, address: string | null | undefined): string | undefined {
  const place = address?.trim();
  if (!place) return undefined;
  const query = encodeURIComponent(`${name}, ${place}`);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

/** Position in a list of `count` items that goes round at both ends. */
export function wrapIndex(index: number, count: number): number {
  return count > 0 ? ((index % count) + count) % count : 0;
}

/** CSS `object-position` of the hotspot, measured on the image once cropped. */
export function objectPosition(hotspot: SanityImage['hotspot'], crop?: ImageCrop | null): string {
  const percent = (point: number, start: number, end: number) => {
    const inside = (point - start) / (1 - start - end);
    return `${Math.round(Math.min(1, Math.max(0, inside)) * 100)}%`;
  };
  const x = percent(hotspot?.x ?? 0.5, crop?.left ?? 0, crop?.right ?? 0);
  const y = percent(hotspot?.y ?? 0.5, crop?.top ?? 0, crop?.bottom ?? 0);
  return hotspot ? `${x} ${y}` : '50% 50%';
}

interface RawEntry {
  title?: Text;
  description?: Text;
}

interface RawMilestone extends RawEntry {
  date?: Text;
  image?: RawImage<SanityImage>;
}

export interface RawSchoolPage {
  introText?: Text;
  introImage?: RawImage<SanityImage>;
  milestones?: List<RawMilestone>;
  tributeName?: Text;
  tributeText?: Text;
  tributeImage?: RawImage<SanityImage>;
  philosophyText?: Text;
  values?: List<RawEntry>;
  methodsText?: Text;
  methods?: List<RawEntry>;
  methodsPhotos?: RawImage<SanityImage>[] | null;
}

export interface Entry {
  title: string;
  description: string[];
}

export interface Milestone extends Entry {
  /** As it is shown. */
  date: string;
  /** Only when Sanity holds a full date. */
  isoDate: string | undefined;
  image: SanityImage | null;
}

export interface SchoolContent {
  introParagraphs: string[];
  introImage: SanityImage | null;
  milestones: Milestone[];
  tributeName: string;
  tributeParagraphs: string[];
  tributeImage: SanityImage | null;
  philosophyParagraphs: string[];
  values: Entry[];
  methodsParagraphs: string[];
  methods: Entry[];
  methodsPhotos: SanityImage[];
}

const entries = (list: List<RawEntry> | undefined): Entry[] =>
  titled(list).map(({ title, description }) => ({
    title,
    description: splitParagraphs(description),
  }));

/** A full date is written out; anything else, such as a year, is shown as it was typed. */
function milestoneDate(value: Text | undefined) {
  const text = value?.trim() ?? '';
  const isoDate = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
  return { date: isoDate ? formatLongDate(isoDate) : text, isoDate };
}

/** The school page is optional as a whole, and so is each of its fields. */
export function schoolContent(raw: RawSchoolPage | null): SchoolContent {
  return {
    introParagraphs: splitParagraphs(raw?.introText),
    introImage: imageOrNull(raw?.introImage),
    milestones: titled(raw?.milestones).map(({ date, title, description, image }) => ({
      ...milestoneDate(date),
      title,
      description: splitParagraphs(description),
      image: imageOrNull(image),
    })),
    tributeName: raw?.tributeName?.trim() ?? '',
    tributeParagraphs: splitParagraphs(raw?.tributeText),
    tributeImage: imageOrNull(raw?.tributeImage),
    philosophyParagraphs: splitParagraphs(raw?.philosophyText),
    values: entries(raw?.values),
    methodsParagraphs: splitParagraphs(raw?.methodsText),
    methods: entries(raw?.methods),
    methodsPhotos: images(raw?.methodsPhotos).slice(0, 3),
  };
}

export function hasSchoolContent(content: SchoolContent): boolean {
  return hasContent(content);
}

/** The values of the school page, or the names that the home page lists. */
export function schoolValues(own: Entry[], homeNames: string[]): Entry[] {
  return own.length > 0 ? own : homeNames.map((title) => ({ title, description: [] }));
}

/** True when any field of a normalized page holds something. */
export function hasContent(content: object): boolean {
  return Object.values(content).some((value) => Boolean(value && value.length !== 0));
}

interface RawPageLevel {
  title?: Text;
  grades?: Text;
  description?: Text;
  highlights?: List<string>;
  photos?: RawImage<SanityImage>[] | null;
}

export interface RawLevelsPage {
  introText?: Text;
  introImage?: RawImage<SanityImage>;
  levels?: List<RawPageLevel>;
  supportText?: Text;
  supports?: List<RawEntry>;
}

export interface PageLevel {
  title: string;
  grades: string;
  description: string[];
  highlights: string[];
  photos: SanityImage[];
}

export interface LevelsContent {
  introParagraphs: string[];
  introImage: SanityImage | null;
  levels: PageLevel[];
  supportParagraphs: string[];
  supports: Entry[];
}

const texts = (list: List<string> | undefined) =>
  (list ?? []).map((value) => value?.trim() ?? '').filter(Boolean);

/** The levels page is optional as a whole, and so is each of its fields. */
export function levelsContent(raw: RawLevelsPage | null): LevelsContent {
  return {
    introParagraphs: splitParagraphs(raw?.introText),
    introImage: imageOrNull(raw?.introImage),
    levels: titled(raw?.levels).map(({ title, grades, description, highlights, photos }) => ({
      title,
      grades: grades?.trim() ?? '',
      description: splitParagraphs(description),
      highlights: texts(highlights),
      photos: images(photos).slice(0, 3),
    })),
    supportParagraphs: splitParagraphs(raw?.supportText),
    supports: entries(raw?.supports),
  };
}

/** The levels of the levels page, or those of the home page. */
export function pageLevels(own: PageLevel[], home: Level[]): PageLevel[] {
  if (own.length > 0) return own;
  return home.map(({ title, grades, description, image }) => ({
    title,
    grades,
    description,
    highlights: [],
    photos: image ? [image] : [],
  }));
}

interface RawPageActivity extends RawActivity {
  period?: Text;
}

export interface RawActivitiesPage {
  introText?: Text;
  introImage?: RawImage<SanityImage>;
  activities?: List<RawPageActivity>;
}

export interface PageActivity extends Activity {
  period: string;
}

export interface ActivitiesContent {
  introParagraphs: string[];
  introImage: SanityImage | null;
  activities: PageActivity[];
}

/** The activities page is optional as a whole, and so is each of its fields. */
export function activitiesContent(raw: RawActivitiesPage | null): ActivitiesContent {
  return {
    introParagraphs: splitParagraphs(raw?.introText),
    introImage: imageOrNull(raw?.introImage),
    activities: titled(raw?.activities).map(({ title, period, description, photos }) => ({
      title,
      period: period?.trim() ?? '',
      description: splitParagraphs(description),
      photos: images(photos).slice(0, 12),
    })),
  };
}

/** One id per title, in the same order; prefixed so that none matches another id of the page. */
export function anchorIds(titles: string[]): string[] {
  const used = new Set<string>();
  return titles.map((title) => {
    const slug = title
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const base = `actividad-${slug || 'sin-titulo'}`;
    let id = base;
    for (let copy = 2; used.has(id); copy += 1) id = `${base}-${copy}`;
    used.add(id);
    return id;
  });
}

/**
 * How many photos go in each row of a mosaic, for 1 to 12 photos. A row is always filled, and
 * the fewer photos it holds, the larger they are.
 */
export function mosaicRows(count: number): number[] {
  const rows = [
    [],
    [1],
    [2],
    [3],
    [2, 2],
    [2, 3],
    [2, 4],
    [3, 4],
    [2, 4, 2],
    [2, 3, 4],
    [3, 4, 3],
    [2, 3, 4, 2],
    [3, 4, 2, 3],
  ];
  return rows[count] ?? [];
}

export interface RawAdmissionsPage {
  introText?: Text;
  introImage?: RawImage<SanityImage>;
  dates?: List<{ title?: Text; when?: Text }>;
  steps?: List<RawEntry>;
  requirements?: List<{ title?: Text; items?: List<string> }>;
  questions?: List<{ question?: Text; answer?: Text }>;
}

export interface AdmissionDate {
  title: string;
  when: string;
}

export interface RequirementGroup {
  title: string;
  items: string[];
}

export interface Question {
  question: string;
  answer: string[];
}

export interface AdmissionsContent {
  introParagraphs: string[];
  introImage: SanityImage | null;
  dates: AdmissionDate[];
  steps: Entry[];
  requirements: RequirementGroup[];
  questions: Question[];
}

/** The admissions page is optional as a whole; an entry that is half written is left out. */
export function admissionsContent(raw: RawAdmissionsPage | null): AdmissionsContent {
  return {
    introParagraphs: splitParagraphs(raw?.introText),
    introImage: imageOrNull(raw?.introImage),
    dates: titled(raw?.dates).flatMap(({ title, when }) => {
      const text = when?.trim();
      return text ? [{ title, when: text }] : [];
    }),
    steps: entries(raw?.steps),
    requirements: titled(raw?.requirements).flatMap(({ title, items }) => {
      const list = texts(items);
      return list.length > 0 ? [{ title, items: list }] : [];
    }),
    questions: (raw?.questions ?? []).flatMap((item) => {
      const question = item?.question?.trim();
      const answer = splitParagraphs(item?.answer);
      return question && answer.length > 0 ? [{ question, answer }] : [];
    }),
  };
}

/** The presentation of the admissions page, the one of the home page, or a plain invitation. */
export function admissionsIntro(own: string[], home: string[]): string[] {
  if (own.length > 0) return own;
  if (home.length > 0) return home;
  return ['Escríbenos o llámanos y te explicamos cómo inscribir a tu hijo o hija.'];
}

/** Whether a visitor has any way to reach the school. */
export function hasContactWay(settings: SiteSettings): boolean {
  const { phone, whatsapp, email, address, instagramUrl, facebookUrl } = settings;
  return Boolean(
    telHref(phone) ||
      whatsappHref(whatsapp) ||
      email ||
      address ||
      webUrl(instagramUrl) ||
      webUrl(facebookUrl),
  );
}

const sectionBackgrounds = ['bg-white', 'bg-cream', 'bg-surface'] as const;

export type SectionTone = (typeof sectionBackgrounds)[number];

/** A background for each section that is shown, in order; the first one is always white. */
export function sectionTones(visible: boolean[]): (SectionTone | undefined)[] {
  let shown = 0;
  return visible.map((isVisible) =>
    isVisible ? sectionBackgrounds[shown++ % sectionBackgrounds.length] : undefined,
  );
}

/** The one address of a page: no ".html", no "index" and no trailing slash except at the root. */
export function canonicalUrl(pathname: string, origin: string | URL): string {
  const path = pathname.replace(/((^|\/)index)?\.html$/, '').replace(/\/+$/, '');
  return new URL(path || '/', origin).href;
}

/** JSON for a script element: no "<" can end it early. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

const withoutEmpty = (data: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(data).filter(([, value]) =>
      Array.isArray(value) ? value.length > 0 : Boolean(value),
    ),
  );

export function schoolJsonLd(settings: SiteSettings, { url, logo }: { url: string; logo: string }) {
  const { name, address, phone, email, foundedOn, motto, instagramUrl, facebookUrl } = settings;
  return withoutEmpty({
    '@context': 'https://schema.org',
    '@type': 'ElementarySchool',
    name,
    url,
    logo,
    address,
    telephone: phone,
    email,
    foundingDate: foundedOn,
    slogan: motto,
    sameAs: [webUrl(instagramUrl), webUrl(facebookUrl)].filter(Boolean),
  });
}

interface NewsArticle {
  headline: string;
  publishedOn: string;
  url: string;
  image?: string | undefined;
  publisher: { name: string; logo: string };
}

export function newsArticleJsonLd({ headline, publishedOn, url, image, publisher }: NewsArticle) {
  return withoutEmpty({
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline,
    datePublished: publishedOn,
    image,
    publisher: { '@type': 'Organization', ...publisher },
    mainEntityOfPage: url,
  });
}

/** Whether search engines may list each page; the pages and the sitemap both ask here. */
export const pageIndexable = {
  school: (school: SchoolContent) => hasSchoolContent(school),
  levels: (page: LevelsContent, home: Level[]) =>
    hasContent({ ...page, levels: pageLevels(page.levels, home) }),
  activities: (page: ActivitiesContent) => hasContent(page),
  news: (posts: unknown[]) => posts.length > 0,
  /** Admissions and contact. */
  contact: (settings: SiteSettings) => hasContactWay(settings),
};

export interface SitemapEntry {
  loc: string;
  lastmod?: string;
}

interface SitemapContent {
  settings: SiteSettings;
  home: HomeContent;
  school: SchoolContent;
  levels: LevelsContent;
  activities: ActivitiesContent;
  posts: { slug: string; publishedOn: string }[];
}

export function sitemapEntries(content: SitemapContent, origin: string | URL): SitemapEntry[] {
  const { settings, home, school, levels, activities, posts } = content;
  const reachable = pageIndexable.contact(settings);
  const pages: [string, boolean][] = [
    ['/', true],
    ['/la-escuela', pageIndexable.school(school)],
    ['/niveles', pageIndexable.levels(levels, home.levels)],
    ['/actividades', pageIndexable.activities(activities)],
    ['/noticias', pageIndexable.news(posts)],
    ['/admisiones', reachable],
    ['/contacto', reachable],
  ];
  return [
    ...pages.flatMap(([path, listed]) => (listed ? [{ loc: canonicalUrl(path, origin) }] : [])),
    ...posts.map(({ slug, publishedOn }) => ({
      loc: canonicalUrl(`/noticias/${slug}`, origin),
      lastmod: publishedOn,
    })),
  ];
}

const escapeXml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function sitemapXml(entries: SitemapEntry[]): string {
  const urls = entries.map(({ loc, lastmod }) => {
    const date = lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : '';
    return `  <url><loc>${escapeXml(loc)}</loc>${date}</url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}
