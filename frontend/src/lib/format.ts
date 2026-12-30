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

export function whatsappHref(phone: string | null | undefined): string | undefined {
  const digits = digitsOf(phone);
  return digits ? `https://wa.me/${digits}` : undefined;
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

/**
 * The sections that get the tinted background, so that tinted and white ones alternate. `anchor`
 * is always tinted when present; without it the first section is white.
 */
export function sectionTones<Id extends string>(ids: Id[], anchor: Id): Set<Id> {
  const at = ids.indexOf(anchor);
  const parity = at === -1 ? 1 : at % 2;
  return new Set(ids.filter((_, index) => index % 2 === parity));
}
