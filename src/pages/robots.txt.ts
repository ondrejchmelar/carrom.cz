// robots.txt: everything may be indexed except the admin; points crawlers to the sitemap.
// (On the GitHub Pages preview it sits under /carrom.cz/, where crawlers don't read it; pages there are noindex anyway.)
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
  const sitemap = new URL(`${base}sitemap.xml`, site).href;
  const body = `User-agent: *\nDisallow: ${base}admin/\n\nSitemap: ${sitemap}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
