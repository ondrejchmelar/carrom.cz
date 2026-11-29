# Sveltia CMS uložená v repu

Admin nenačítá Sveltia CMS z CDN, ale odtud: kdyby někdo podvrhl soubor na CDN, běžel by s GitHub
tokenem editora, který smí zapisovat do repa. Tady je kopie z balíčku `@sveltia/cms` z npm, jen
`dist/sveltia-cms.js` a `dist/chunks/` (bez .map), plus licence.

Aktualizace dělá sama GitHub Action **Sveltia update** (3. dne v měsíci, nebo Actions → Sveltia update →
Run workflow): vezme nejnovější verzi starou aspoň 14 dní (`tools/update-sveltia.mjs`), otestuje admin
v prohlížeči (`tools/smoke-admin.mjs`) a když projde, zapíše ji rovnou do main a web nasadí. Když test
neprojde, nic se nezmění a přijde e-mail o neúspěšném běhu.

Ručně na novou verzi X.Y.Z:

```sh
npm pack @sveltia/cms@X.Y.Z && tar xzf sveltia-cms-X.Y.Z.tgz
mkdir -p public/admin/vendor/sveltia-cms-X.Y.Z
cp package/dist/sveltia-cms.js package/LICENSE.txt public/admin/vendor/sveltia-cms-X.Y.Z/
(cd package/dist && find chunks -type f ! -name '*.map' -exec install -D {} ../../public/admin/vendor/sveltia-cms-X.Y.Z/{} \;)
```

Pak změnit cestu v `public/admin/index.html` a `public/admin/vysledky/index.html` a starou složku smazat.
Sveltia si za běhu dotahuje z unpkg.com malé pomocné knihovny (datum, slug, náhledy) v pevných verzích;
proto je unpkg.com povolené v Content-Security-Policy obou stránek.
