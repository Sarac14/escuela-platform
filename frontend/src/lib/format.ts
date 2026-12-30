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
const longDate = new Intl.DateTimeFormat('es-DO', { dateStyle: 'long', timeZone: 'UTC' });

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
      `Referencia de imagen no válida en Sanity: "${ref}". Vuelve a subir la imagen de la noticia.`,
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
