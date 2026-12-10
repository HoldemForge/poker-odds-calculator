// Language menu in the top bar: close it on a click outside or on Escape. Opening and closing work without this file.
(function () {
  function openMenus() { return document.querySelectorAll('details.lang-menu[open]'); }
  document.addEventListener('click', function (e) {
    openMenus().forEach(function (d) { if (!d.contains(e.target)) d.removeAttribute('open'); });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    openMenus().forEach(function (d) { d.removeAttribute('open'); d.querySelector('summary').focus(); });
  });
})();
