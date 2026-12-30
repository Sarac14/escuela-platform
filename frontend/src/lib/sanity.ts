import { createClient, type QueryParams } from '@sanity/client';
import { createImageUrlBuilder } from '@sanity/image-url';

import {
  activitiesContent,
  admissionsContent,
  homeContent,
  levelsContent,
  requireSiteSettings,
  schoolContent,
  type ActivitiesContent,
  type AdmissionsContent,
  type HomeContent,
  type LevelsContent,
  type PortableTextBody,
  type RawActivitiesPage,
  type RawAdmissionsPage,
  type RawHomePage,
  type RawLevelsPage,
  type RawSchoolPage,
  type RawSiteSettings,
  type SanityImage,
  type SchoolContent,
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

const schoolQuery = `*[_id == "schoolPage"][0]{
  introText,
  introImage{${imageFields}},
  milestones[]{date, title, description, image{${imageFields}}},
  tributeName,
  tributeText,
  tributeImage{${imageFields}},
  philosophyText,
  values[]{title, description},
  methodsText,
  methods[]{title, description},
  methodsPhotos[]{${imageFields}}
}`;

const levelsQuery = `*[_id == "levelsPage"][0]{
  introText,
  introImage{${imageFields}},
  levels[]{title, grades, description, highlights, photos[]{${imageFields}}},
  supportText,
  supports[]{title, description}
}`;

const activitiesQuery = `*[_id == "activitiesPage"][0]{
  introText,
  introImage{${imageFields}},
  activities[]{title, period, description, photos[]{${imageFields}}}
}`;

const admissionsQuery = `*[_id == "admissionsPage"][0]{
  introText,
  introImage{${imageFields}},
  dates[]{title, when},
  steps[]{title, description},
  requirements[]{title, items},
  questions[]{question, answer}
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

const fetchHomeContent = async () =>
  homeContent(await query<RawHomePage | null>('la portada', homeQuery));

let cachedHome: Promise<HomeContent> | undefined;

/**
 * The home page document may not exist yet: everything in it is optional.
 * Cached like the settings, as the layout reads it on every page.
 */
export function getHomeContent(): Promise<HomeContent> {
  if (!import.meta.env.PROD) return fetchHomeContent();
  return (cachedHome ??= fetchHomeContent());
}

/** The school page document may not exist yet either. */
export async function getSchoolContent(): Promise<SchoolContent> {
  return schoolContent(await query<RawSchoolPage | null>('la página La escuela', schoolQuery));
}

/** Optional document, like the ones above. */
export async function getLevelsContent(): Promise<LevelsContent> {
  return levelsContent(await query<RawLevelsPage | null>('la página Niveles', levelsQuery));
}

/** Optional document, like the ones above. */
export async function getActivitiesContent(): Promise<ActivitiesContent> {
  return activitiesContent(
    await query<RawActivitiesPage | null>('la página Actividades', activitiesQuery),
  );
}

/** Optional document, like the ones above. */
export async function getAdmissionsContent(): Promise<AdmissionsContent> {
  return admissionsContent(
    await query<RawAdmissionsPage | null>('la página Admisiones', admissionsQuery),
  );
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

export const shareImageSize = { width: 1200, height: 630 };

/** JPG for link previews, cut around the hotspot within the editor's crop. */
export function shareImageUrl(image: SanityImage): string {
  const { width, height } = shareImageSize;
  return imageBuilder
    .image(image)
    .width(width)
    .height(height)
    .fit('crop')
    .format('jpg')
    .quality(85)
    .url();
}
