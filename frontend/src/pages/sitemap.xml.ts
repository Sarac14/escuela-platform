import type { APIRoute } from 'astro';

import { sitemapEntries, sitemapXml } from '../lib/format';
import {
  getActivitiesContent,
  getHomeContent,
  getLevelsContent,
  getNewsPosts,
  getSchoolContent,
  getSiteSettings,
} from '../lib/sanity';

export const GET: APIRoute = async ({ site }) => {
  const [settings, home, school, levels, activities, posts] = await Promise.all([
    getSiteSettings(),
    getHomeContent(),
    getSchoolContent(),
    getLevelsContent(),
    getActivitiesContent(),
    getNewsPosts(),
  ]);
  const content = { settings, home, school, levels, activities, posts };
  return new Response(sitemapXml(sitemapEntries(content, site!)), {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
