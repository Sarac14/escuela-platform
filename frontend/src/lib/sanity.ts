import { createClient, type QueryParams } from '@sanity/client';
import { createImageUrlBuilder } from '@sanity/image-url';

import {
  homeContent,
  requireSiteSettings,
  type HomeContent,
  type PortableTextBody,
  type RawHomePage,
  type RawSiteSettings,
  type SanityImage,
  type SiteSettings,
} from './format';

export type { SanityImage, SanityPhoto } from './format';

// Public identifiers: the dataset is read without a token.
const project = { projectId: 'gs26fnq8', dataset: 'production' };

const client = createClient({
  ...project,
  apiVersion: '2025-02-19',
  perspective: 'published',
  useCdn: false,
});

const imageBuilder = createImageUrlBuilder(project);

export interface NewsPost {
  title: string;
  slug: string;
  /** YYYY-MM-DD */
  publishedOn: string;
  image: SanityImage | null;
  excerpt: string | null;
  body: PortableTextBody | null;
}

const settingsQuery = `*[_id == "siteSettings"][0]{
  name, motto, foundedOn, district, address, phone, whatsapp, email, openingHours,
  instagramUrl, facebookUrl
}`;

const imageFields = 'asset, crop, hotspot, alt';

const homeQuery = `*[_id == "homePage"][0]{
  heroSlides[]{${imageFields}},
  introTitle,
  introText,
  introImage{${imageFields}},
  mission,
  vision,
  values,
  levels[]{title, grades, description, image{${imageFields}}},
  activities[]{title, description, photos[]{${imageFields}}},
  teamPhotos[]{${imageFields}, caption},
  admissionsText
}`;

const newsQuery = `*[_type == "newsPost" && defined(title) && defined(slug.current) && defined(publishedOn)]
  | order(publishedOn desc, _createdAt desc) {
    title,
    "slug": slug.current,
    publishedOn,
    "image": select(defined(image.asset) => image{asset, crop, hotspot, alt}),
    excerpt,
    body
  }`;

async function query<Result>(subject: string, groq: string, params: QueryParams = {}) {
  try {
    return await client.fetch<Result>(groq, params);
  } catch (cause) {
    const detail = cause instanceof Error ? cause.message : String(cause);
    throw new Error(`No se pudo conectar con Sanity para leer ${subject}: ${detail}`, { cause });
  }
}

const fetchSiteSettings = async () =>
  requireSiteSettings(await query<RawSiteSettings | null>('los ajustes del sitio', settingsQuery));

let cachedSettings: Promise<SiteSettings> | undefined;

/** Cached for the whole build; in development every reload asks again. */
export function getSiteSettings(): Promise<SiteSettings> {
  if (!import.meta.env.PROD) return fetchSiteSettings();
  return (cachedSettings ??= fetchSiteSettings());
}

/** The home page document may not exist yet: everything in it is optional. */
export async function getHomeContent(): Promise<HomeContent> {
  return homeContent(await query<RawHomePage | null>('la portada', homeQuery));
}

/** Published news, newest first. */
export function getNewsPosts(): Promise<NewsPost[]> {
  return query<NewsPost[]>('las noticias', newsQuery);
}

/**
 * URL of the image with the editor's crop. With a height it is also cut to that shape around the
 * hotspot; without one the whole cropped image is kept.
 */
export function imageUrl(image: SanityImage, width: number, height?: number): string {
  const url = imageBuilder.image(image).width(width).quality(85).auto('format');
  return (height ? url.height(height).fit('crop') : url).url();
}
