// Položka menu „Přehled“ otevře stránku přehledu (Sveltia v menu neumí odkaz).
// Admin se otevírá na první položce menu, takže přehled je zároveň úvodní stránka.
(function () {
  function openOverview() { if (location.hash.indexOf('#/collections/prehled') === 0) location.replace('prehled/'); }
  window.addEventListener('hashchange', openOverview);
  openOverview();
})();
