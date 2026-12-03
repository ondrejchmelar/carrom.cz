// The admin's "view site" address (site_url in public/admin/**/config.yml) follows the build's
// SITE_URL and BASE_PATH, so moving to carrom.cz needs no edit of the admin configs.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ADMIN_CONFIGS = ['admin/config.yml', 'admin/vysledky/config.yml'];

/** config.yml text with site_url set to the site root. */
export const withSiteUrl = (text, url) => text.replace(/^site_url:.*$/m, `site_url: ${url}`);

export default function adminSiteUrl() {
  let url;
  return {
    name: 'carrom-admin-site-url',
    hooks: {
      'astro:config:done': ({ config }) => { url = new URL(config.base.replace(/\/?$/, '/'), config.site).href; },
      'astro:build:done': ({ dir, logger }) => {
        for (const rel of ADMIN_CONFIGS) {
          const f = path.join(fileURLToPath(dir), rel);
          if (fs.existsSync(f)) fs.writeFileSync(f, withSiteUrl(fs.readFileSync(f, 'utf8'), url));
        }
        logger.info(`admin site_url: ${url}`);
      },
    },
  };
}
