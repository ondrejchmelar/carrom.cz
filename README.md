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
| admin | `admin` v `data/roles.yaml` | všechno |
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
3. **Doména carrom.cz** – viz [Spuštění na carrom.cz](#spuštění-na-carromcz) níže.
4. **Přihlášení do adminu přes GitHub** – GitHub Pages neumí OAuth, proto běží malá přihlašovací služba
   [Sveltia CMS Authenticator](https://github.com/sveltia/sveltia-cms-auth) na Cloudflare Workers (zdarma):
   `https://carrom-cz.chmelar-o.workers.dev`. Je nastavená jako `base_url` v `public/admin/config.yml`
   a `public/admin/vysledky/config.yml`. GitHub OAuth app má callback `…workers.dev/callback`.
   Kód workeru je ve složce `auth/` (převzato ze sveltia-cms-auth, MIT); Cloudflare ho nasazuje z tohoto repa
   s Root directory `auth`. Client ID a povolené domény jsou v `auth/wrangler.toml`, client secret jen jako
   Secret `GITHUB_CLIENT_SECRET` v Cloudflare, nikdy v repu.
5. **Asistent** – repo secret `ANTHROPIC_API_KEY` (vlastní workspace s limitem $20/měsíc). Bez něj workflow nic nedělá.

## Spuštění na carrom.cz

Doména poběží přes Cloudflare (zdarma). GitHub Pages neumí přesměrování a staré adresy (`/cml/cml_2011.php` …)
musí vracet skutečné 301, jinak je Google zahodí. Přesměrování proto dělá Cloudflare, web dál hostuje GitHub Pages.
E-mail (`mx1/mx2.savana.cz`) zůstává na starém hostingu u Savany. Eurocup je nově součástí webu na `/eurocup/`,
Eurocup 2016 na `/eurocup2016/` (`eurocup.carrom.cz`, `eurocup2016.carrom.cz` a `en.carrom.cz` po spuštění jen přesměrovávají,
`opocnice.carrom.cz` na `/ligy/ol/`).

Spuštění má tři fáze. Hlavní myšlenka: **změna nameserverů nic nezmění.** Cloudflare do té doby obsahuje
přesně totéž co staré DNS (starý server, šedý mráček), takže nameservery jde u registrátora (Webglobe) přepnout
kdykoli a nikdo nic nepozná. Nový web zapneš až potom jedním příkazem, kdy se ti to hodí.

Všechno dělají skripty v `tools/launch/`. Každý jde spustit znovu: udělá jen to, co ještě chybí, a vypíše
`✔` hotovo, `→` mění, `!` upozornění, `✘` chyba.

| Příkaz | Co dělá | Mění něco? |
| --- | --- | --- |
| `npm run launch:status` | přehled: co je hotové a co by další krok změnil | ne |
| `npm run launch:prepare` | fáze 1: připraví Cloudflare | jen Cloudflare, nic viditelného |
| `npm run launch:check -- ns` | kontrola zvenku po změně nameserverů | ne |
| `npm run launch:go-live` | fáze 2: zapne nový web na carrom.cz | ano |
| `npm run launch:check` | kontrola zvenku po spuštění | ne |

### Fáze 1 – Předem (starý web běží, nic se nemění)

1. **API token Cloudflare** (jednou). Cloudflare → My Profile → API Tokens → *Create Token* → *Create Custom Token*,
   název `carrom-launch`, oprávnění:
   - Zone → **Zone** Read, **DNS** Edit, **Zone Settings** Edit, **Single Redirect** Edit
   - Account → **Account Filter Lists** Edit, **Mass URL Redirects** Edit, **Account Rulesets** Edit
   - Zone Resources: *Specific zone* `carrom.cz`; TTL třeba 60 dní.

   Token jen do terminálu, nikdy do repa: `export CLOUDFLARE_API_TOKEN=…` (platí do zavření okna).
   Když skriptu nějaké oprávnění chybí, vypíše u příslušného kroku chybu 403.
2. `npm run launch:status` – přečte Cloudflare a veřejné DNS a vypíše plán. Nic nemění.
3. `npm run launch:prepare` – provede plán:
   - všechny záznamy webu (`carrom.cz`, `www`, `en`, `eurocup`) dá na **DNS only** se starým serverem, MX a TXT nechá;
   - SSL/TLS **Full (strict)** a *Always Use HTTPS* (platí jen pro Proxied záznamy, tedy až po spuštění);
   - seznam **Bulk Redirects** nahradí aktuálními adresami z `data/redirects.yaml` a zapne jeho pravidlo;
   - vytvoří pravidla `en.carrom.cz` → `https://carrom.cz/en/` a `eurocup.carrom.cz` → `https://carrom.cz/eurocup/`
     (301 pro celou doménu; platí až po spuštění);
   - porovná ~20 běžných jmen (`www`, `mail`, `smtp`, `autodiscover`, `_dmarc` …) na starém DNS s Cloudflare
     a zjistí, jestli má doména **DNSSEC**.
4. Opravit, co skript označí `✘`:
   - **chybí záznam** → doplnit ho v Cloudflare → DNS ručně, jako *DNS only*. Porovnej i se
     seznamem DNS záznamů v Savaně: skript zná jen běžná jména.
   - **DNSSEC zapnutý** → ve Webglobe (registrátor) ho nejdřív vypnout (smazat KEYSET/DS u domény). Nameservery přepnout až hodinu poté,
     co `launch:status` přestane DS hlásit (DS má TTL 1 h). Jinak by carrom.cz i e-mail na hodiny přestaly fungovat.
5. **Nameservery** se mění ve Webglobe (registrátor domény), v Savaně je jen starý hosting, DNS a e-mail.
   Cloudflare nameservery vypíše `launch:status` (pro carrom.cz `harlan.ns.cloudflare.com`, `irma.ns.cloudflare.com`).

Po každé změně `data/redirects.yaml` stačí znovu `npm run launch:prepare` (go-live to udělá i sám).

### Fáze 2 – Přepnutí

**a) Nameservery (kdykoli).**

1. Ve Webglobe změnit nameservery (NSSET). Na webu, poště ani Eurocupu se nic nezmění.
2. `npm run launch:status`, dokud nehlásí `✔ carrom.cz je v Cloudflare aktivní` (minuty až hodiny; skript
   Cloudflare požádá o kontrolu sám, Cloudflare navíc pošle e-mail).
3. `npm run launch:check -- ns` – musí být vše `✔`: nameservery, **MX a DKIM** (e-mail), Eurocup, starý web.
   Kdyby MX nebo DKIM chyběly, hned je doplň v Cloudflare podle snímku ze Savany.

**b) Nový web (ty, kdykoli potom).** Nejlépe večer, počítej s 30–60 minutami u počítače.
Předtím musí být v `main` sloučené PR #2 (skripty, admin) a #3 (Eurocup na `/eurocup/`).

`npm run launch:go-live` udělá v tomto pořadí (tři kroky na GitHubu klikneš ty, skript řekne kdy a počká na Enter):

1. zkontroluje, že je zóna aktivní, a znovu synchronizuje přesměrování;
2. **ty:** GitHub → Settings → Secrets and variables → Actions → Variables: `SITE_URL=https://carrom.cz`, `BASE_PATH=/`,
   pak Actions → **Web** → *Run workflow*. Skript počká, až nasazený web bude postavený pro carrom.cz
   (od teď náhled na github.io nefunguje správně, proto hned pokračuj);
3. v Cloudflare přepne `carrom.cz` na adresy GitHub Pages (4× A `185.199.108–111.153`, 4× AAAA `2606:50c0:8000–8003::153`)
   a `www` na CNAME `ondrejchmelar.github.io`, zatím **DNS only**, a počká, až to uvidí veřejné DNS (do 5 min);
4. **ty:** GitHub → Settings → Pages → *Custom domain* `carrom.cz` → Save. Skript počká na certifikát (obvykle 5–30 min),
   pak **ty:** zaškrtnout *Enforce HTTPS*;
5. přepne `carrom.cz`, `www` a `en` na **Proxied** (oranžový mráček) a `eurocup` z původního serveru na zástupnou adresu
   (`192.0.2.1`, `100::`, Proxied), takže přesměrovává na `/eurocup/`. Od teď platí přesměrování starých adres;
6. zkontroluje web zvenku (jako `npm run launch:check`).

Mezi kroky 3 a 5 běží nový web, ale HTTPS může hlásit neplatný certifikát a staré adresy přesměrovává jen skript
na stránce 404. Když se skript přeruší nebo certifikát do hodiny nepřijde, spusť `npm run launch:go-live` znovu:
pokračuje tam, kde skončil. Admin `site_url` se nastavuje při buildu sám podle `SITE_URL`.

**Návrat na starý web** (kdyby se něco pokazilo): v Cloudflare → DNS dát `carrom.cz` zpět A `62.109.154.16`
a AAAA `2001:1ab0:7e1e:151:62:109:154:16`, `www` CNAME `carrom.cz`, `eurocup` A/AAAA zpět na starý server, vše *DNS only*; smazat proměnné
`SITE_URL` a `BASE_PATH` a v GitHub Pages odebrat Custom domain. Do 5 minut běží starý web.

<details><summary>Ručně, bez skriptu</summary>

Stejné kroky v prohlížeči: GitHub → Settings → Secrets and variables → Actions → Variables (`SITE_URL`, `BASE_PATH`)
→ Actions → Web → *Run workflow*; Cloudflare → DNS (záznamy z kroku 3, DNS only); GitHub → Settings → Pages →
Custom domain `carrom.cz`, po certifikátu *Enforce HTTPS*; Cloudflare → DNS → `carrom.cz`, `www`, `en` na Proxied.
</details>

### Fáze 3 – Potom

1. **Napsat Claudovi**, ať odebere `ondrejchmelar.github.io` z `ALLOWED_DOMAINS` v `auth/wrangler.toml` a `wrangler.toml`.
2. **Počítadlo návštěv**: Cloudflare → Web Analytics → *Add a site* `carrom.cz` → token dát do `data/settings.yaml`
   → `analytics` jako `{ host: carrom.cz, token: … }` (nebo ho poslat Claudovi). Současný token počítá jen github.io.
3. **Google Search Console**: přidat doménu `carrom.cz` (ověřovací TXT záznam vložit v Cloudflare → DNS)
   a odeslat `https://carrom.cz/sitemap.xml`.
4. **Ověřená doména na GitHubu** (ochrana proti převzetí domény cizím repem): GitHub → Settings (profil) → Pages →
   *Add a domain* `carrom.cz` → TXT záznam vložit v Cloudflare → *Verify*.
5. Přihlásit se jednou na `https://carrom.cz/admin/` přes GitHub.
6. Za 2–3 týdny znovu `npm run launch:check` (mimo jiné hlídá, že GitHub obnovuje svůj certifikát; Full (strict)
   ho potřebuje). API token pak smazat, nebo ho nechat pro `launch:prepare` po změnách `data/redirects.yaml`.
7. Starý hosting u Savany **nerušit**: běží na něm e-mail. Web ani Eurocup už ho nepotřebují (levnější tarif řešíme zvlášť).
8. **DNSSEC znovu zapnout** (bylo zapnuté u Webglobe, před přepnutím se vypnulo): po aktivaci zóny Cloudflare → DNS → Settings →
   *Enable DNSSEC*, DS záznam, který Cloudflare ukáže, vložit ve Webglobe k doméně (KEYSET/DS). Na web nemá vliv.
9. SPF/DMARC doplnit jen s hodnotou od Savany, nehádat.

## Vývoj

```sh
npm install
npm run dev          # http://localhost:4321
npm run check:data
npm test
npm run build
npm run check:dist   # hotový web: odkazy, přesměrování, sitemap, hreflang
```
