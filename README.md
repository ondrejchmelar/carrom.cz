# carrom.cz

Nový web České carromové asociace. Statický web v [Astro](https://astro.build), data jsou soubory YAML
a Markdown v tomto repozitáři, administrace je [Sveltia CMS](https://github.com/sveltia/sveltia-cms)
na `/admin/`, hosting je GitHub Pages.

## Jak to funguje

```
editor (admin /admin/)  ─┐
asistent (issue → PR)   ─┼─► commit do main ─► GitHub Actions: oprávnění → kontrola dat → testy → build ─► GitHub Pages
importy (SoL, starý web)─┘
```

- **Data** – `data/` (soutěže, ročníky s konečným pořadím, hráči, kluby, MČR, dokumenty, ligy) a `content/` (zprávy a stránky).
- **Počítá web sám** – body MČR od roku 2027, tabulku a playoff ligy PCL, konečné pořadí ligy, kdo má stránku hráče.
- **Kontroly** – `npm run check:data` (odkazy na hráče, ligové zápasy, MČR: rozdíly mezi zveřejněnými body a vzorcem),
  `npm test`, `node tools/check-scope.mjs` (kdo smí co měnit podle `data/roles.yaml`).

## Role

| Role | Kdo | Smí měnit |
| --- | --- | --- |
| admin | Ondrej | všechno |
| editor | `editors` v `data/roles.yaml` | `content/`, `data/`, `public/uploads/` |
| výsledky ligy | `results.<liga>` v `data/roles.yaml` | jen `data/leagues/<liga>-<rok>/` (admin na `/admin/vysledky/`) |
| asistent (Claude) | issue se štítkem `asistent` | jako editor, kód jen se štítkem `kód` |

Všichni potřebují GitHub účet a přístup do repozitáře (Settings → Collaborators). U osobního repozitáře mají
všichni spolupracovníci stejné právo zápisu, proto hranice rolí hlídá workflow **Web**:

- kontroluje všechny soubory změněné od posledního commitu, který kontrolou prošel (ne jen poslední push),
- kontrolu i `data/roles.yaml` bere z toho commitu, takže push nemůže sám sobě povolit víc,
- osobou je ten, kdo pushnul (přihlášení na GitHubu), ne autor zapsaný v commitu,
- noční přestavba staví jen poslední commit, který prošel.

Když někdo změní něco mimo svou roli, web se nezveřejní a admin dostane e-mail o neúspěšném běhu. Další push
admina tyto změny schválí (souhrn běhu vypíše, které commity to jsou), proto se nejdřív podívej, co neprošlo.
Úplně zabránit tomu, aby spolupracovník upravil samotný workflow, jde jen po převodu repozitáře do (bezplatné)
GitHub organizace s pravidly (rulesets) pro `.github/`, `tools/` a `data/roles.yaml`.

## Spuštění (jednou)

1. **GitHub Pages** – Settings → Pages → Source: *GitHub Actions*. První nasazení proběhne po sloučení do `main`.
   Web pak běží na `https://ondrejchmelar.github.io/carrom.cz/`.
2. **Admin** – otevřít `/admin/` a kliknout na *Sign in with GitHub* (účet musí být spolupracovníkem repa).
   Záložně jde *Sign in with Token* (Fine-grained token, jen repo `carrom.cz`, Contents: Read and write).
3. **Doména carrom.cz** (až bude web hotový). Doména poběží přes Cloudflare (zdarma), protože GitHub Pages
   neumí přesměrování a staré adresy (`/cml/cml_2011.php` …) musí vracet skutečné 301, jinak je Google zahodí.
   Pořadí je důležité: všechno, co jde připravit, se připraví, dokud na carrom.cz běží starý web.

   **Příprava (starý web pořád běží)**
   1. Cloudflare → *Add a domain* `carrom.cz` (plán Free). Cloudflare načte současné DNS záznamy:
      zkontroluj, že jsou mezi nimi **MX, SPF/TXT a DKIM** (e-mail běží dál u současného hostingu) a `eurocup`.
   2. Záznamy webu: `carrom.cz` A → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`,
      `www` CNAME → `ondrejchmelar.github.io` (bez `/carrom.cz`, web GitHub pozná podle vlastní domény v Pages).
      Zatím **DNS only** (šedý mráček).
   3. Přesměrování: `npm run redirects:cloudflare > redirects.csv`, v Cloudflare → *Bulk Redirects* →
      *Create Bulk Redirect List* → importovat CSV → *Continue to Redirect Rules* → *Save and Deploy*.
      Začnou platit, až budou záznamy webu Proxied (krok 7). Po změně `data/redirects.yaml` seznam znovu nahrát.
      Skript na stránce 404 zůstává jako záloha.

   **Přepnutí (v jeden den, v tomto pořadí)**
   4. Settings → Secrets and variables → Actions → Variables: `SITE_URL=https://carrom.cz`, `BASE_PATH=/`.
      Ve stejném commitu v `public/admin/config.yml` a `public/admin/vysledky/config.yml` nastavit
      `site_url: https://carrom.cz/`.
      Od tohoto nasazení náhled na github.io nefunguje správně, proto hned pokračuj.
   5. U registrátora domény změnit nameservery na ty od Cloudflare. Počkat, až Cloudflare hlásí doménu jako aktivní.
   6. GitHub → Settings → Pages → Custom domain `carrom.cz`, počkat na certifikát, zapnout *Enforce HTTPS*.
      Do té doby staré adresy přesměrovává jen skript na stránce 404.
   7. Teprve pak v Cloudflare přepnout oba záznamy webu na **Proxied** (oranžový mráček)
      a SSL/TLS nastavit na **Full (strict)**. Od teď platí přesměrování z kroku 3.

   **Po spuštění**
   8. V `auth/wrangler.toml` a `wrangler.toml` odebrat `ondrejchmelar.github.io` z `ALLOWED_DOMAINS`.
   9. Kontrola: `https://carrom.cz` i `www` přes HTTPS, stará adresa vrací 301, přihlášení do `/admin/`.
   10. Google Search Console: přidat doménu `carrom.cz` a odeslat `https://carrom.cz/sitemap.xml`.
   11. Počítadlo návštěv: v Cloudflare → Web Analytics přidat `carrom.cz` (u proxované domény stačí zapnout)
       a token doplnit do `data/settings.yaml` → `analytics` jako `{ host: carrom.cz, token: … }`.
4. **Přihlášení do adminu přes GitHub** – GitHub Pages neumí OAuth, proto běží malá přihlašovací služba
   [Sveltia CMS Authenticator](https://github.com/sveltia/sveltia-cms-auth) na Cloudflare Workers (zdarma):
   `https://carrom-cz.chmelar-o.workers.dev`. Je nastavená jako `base_url` v `public/admin/config.yml`
   a `public/admin/vysledky/config.yml`. GitHub OAuth app má callback `…workers.dev/callback`.
   Kód workeru je ve složce `auth/` (převzato ze sveltia-cms-auth, MIT); Cloudflare ho nasazuje z tohoto repa
   s Root directory `auth`. Client ID a povolené domény jsou v `auth/wrangler.toml`, client secret jen jako
   Secret `GITHUB_CLIENT_SECRET` v Cloudflare, nikdy v repu.
5. **Asistent** – repo secret `ANTHROPIC_API_KEY` (vlastní workspace s limitem $20/měsíc). Bez něj workflow nic nedělá.

## Vývoj

```sh
npm install
npm run dev          # http://localhost:4321
npm run check:data
npm test
npm run build
npm run check:dist   # hotový web: odkazy, přesměrování, sitemap, hreflang
```
