/* A small, independent boot guard that can run even when hashed app modules fail. */
(function () {
  'use strict';
  var key = 'thaniye:asset-reload-at:v1';
  var cooldown = 120000;
  var reloading = false;
  function mayReload() {
    if (navigator.onLine === false || document.hidden) return false;
    if (new URLSearchParams(location.search).get('thaniye-admin') === '1') return false;
    // Never auto-refresh a modal or while someone is typing or editing.
    if (document.querySelector('dialog[open], [role="dialog"][aria-modal="true"]')) return false;
    var active = document.activeElement;
    if (active && active.matches('input, textarea, select, [contenteditable="true"]')) return false;
    try {
      var last = Number(sessionStorage.getItem(key) || '0');
      var now = Date.now();
      if (last && now - last < cooldown) return false;
      sessionStorage.setItem(key, String(now));
      return sessionStorage.getItem(key) === String(now);
    } catch (_) { return false; } // No storage means no safe automatic loop guard.
  }
  function refresh() {
    if (reloading) return;
    reloading = true;
    try { sessionStorage.setItem(key, String(Date.now())); } catch (_) {}
    location.reload(); // keep the current route, query and saved auth
  }
  function showRecovery() {
    if (reloading) return;
    var dialog = document.querySelector('dialog[open]');
    var host = dialog || document.body;
    if (!host) {
      document.addEventListener('DOMContentLoaded', showRecovery, { once: true });
      return;
    }
    var current = document.getElementById('thaniye-load-recovery');
    if (current) {
      if (current.parentElement !== host) host.appendChild(current);
      return;
    }
    var notice = document.createElement('aside');
    notice.id = 'thaniye-load-recovery';
    notice.className = 'thaniye-load-recovery';
    notice.setAttribute('role', 'alert');
    var title = document.createElement('strong');
    title.textContent = 'Let’s reload Thaniye';
    var detail = document.createElement('p');
    detail.textContent = navigator.onLine === false
      ? 'Check your internet connection, then refresh. Unsaved entries may need to be entered again.'
      : 'Some website files could not load. Refresh to get the latest website. Unsaved entries may need to be entered again.';
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Refresh website';
    button.addEventListener('click', refresh);
    notice.append(title, detail, button);
    host.appendChild(notice);
  }
  function recover() {
    if (reloading) return;
    if (mayReload()) refresh(); else showRecovery();
  }
  function isImportLoadError(error) {
    var message = String(error && error.message || error || '');
    return /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|unable to preload css/i.test(message);
  }
  window.addEventListener('vite:preloadError', function (event) {
    // Do not suppress the rejection: callers must still handle failed imports.
    if (isImportLoadError(event.payload)) recover();
  });
  window.addEventListener('error', function (event) {
    var target = event.target;
    if (!target || !target.tagName) return;
    var script = target.tagName === 'SCRIPT';
    var style = target.tagName === 'LINK' && /^(modulepreload|stylesheet)$/.test(target.rel || '');
    if (!script && !style) return;
    try {
      var url = new URL(script ? target.src : target.href, location.href);
      if (url.origin === location.origin && /^\/assets\/.+\.(js|mjs|css)$/i.test(url.pathname)) recover();
    } catch (_) {}
  }, true);
}());
