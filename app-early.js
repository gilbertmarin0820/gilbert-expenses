  // ═══════════════════════════════════════════════════════════
  // COMMA-TOLERANT NUMBER PARSING
  //
  // Amount inputs render with thousands separators ("12,500.00"),
  // so every parseFloat/parseInt in the app must ignore commas.
  // Rather than touch 240+ call sites, both globals are wrapped
  // once here — before any app code runs. Non-string arguments
  // and every other behaviour pass straight through unchanged.
  //
  // This also fixes a long-standing footgun: native
  // parseFloat("1,234.56") returns 1, silently.
  // ═══════════════════════════════════════════════════════════
  (function () {
    var _pf = window.parseFloat, _pi = window.parseInt;
    // v43: a comma is a thousands separator ONLY when exactly three digits
    // follow it ("12,500.00" -> 12500). A lone comma followed by 1-2 digits
    // at the end with no dot is read as a decimal comma ("12,5" -> 12.5).
    // Anything else is left for the native parser (which stops at the comma).
    var strip = function (v) {
      if (typeof v !== 'string' || v.indexOf(',') === -1) return v;
      var t = v.trim();
      if (/^[-+]?\d+,\d{1,2}$/.test(t)) return t.replace(',', '.');
      return v.replace(/,(?=\d{3}(?!\d))/g, '');
    };
    window.parseFloat = function (v) { return _pf(strip(v)); };
    window.parseInt   = function (v, r) { return _pi(strip(v), r); };
  })();

  // ═══════════════════════════════════════════════════════════
  // STORAGE-FULL GUARD
  //
  // Nearly every save in this app is wrapped in a bare
  // `try { setItem(...) } catch(e) {}`, so a full origin quota
  // used to be COMPLETELY SILENT: the user keeps entering
  // expenses, every one of them is dropped, and nothing on
  // screen says so. (saveWalletQRs was the one exception.)
  //
  // Hooking setItem once here, before any app code runs, covers
  // all ~51 call sites without touching them. The write still
  // throws exactly as before — existing catches behave the same
  // — but the user now finds out. Latched so it fires once per
  // session instead of on every keystroke.
  //
  // NOTE: the sync auto-upload hook later in the file does
  // `localStorage.setItem.bind(localStorage)`, which picks up
  // THIS wrapper. The two layer correctly; leave this one first.
  // ═══════════════════════════════════════════════════════════
  // Installs `impl` as localStorage.<name>, returning the original. Patches
  // Storage.prototype rather than the instance: defining a property directly
  // on a Storage object is treated as a STORAGE WRITE by some engines, so the
  // method never actually gets replaced and the wrapper silently does nothing.
  // The prototype is shared with sessionStorage, hence the `this` check.
  window.__patchStorage = function (name, make) {
    var proto = Object.getPrototypeOf(localStorage) || Storage.prototype;
    var orig  = proto[name];
    var bound = function () { return orig.apply(localStorage, arguments); };
    var impl  = make(bound);
    proto[name] = function () {
      if (this !== localStorage) return orig.apply(this, arguments);
      return impl.apply(this, arguments);
    };
    return bound;
  };

  (function () {
    try {
      var warned = false;
      window.__patchStorage('setItem', function (origSet) {
        return function (k, v) {
          try {
            origSet(k, v);
          } catch (e) {
            // v43: only a real quota error means "storage full". A
            // SecurityError (blocked storage) or anything else is rethrown
            // without the misleading banner.
            var isQuota = e && (e.name === 'QuotaExceededError' ||
                                e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
                                e.code === 22 || e.code === 1014);
            if (isQuota && !warned) {
              warned = true;
              var msg = '\u26A0 Storage full \u2014 changes are NOT being saved. '
                      + 'Export a backup now, then remove old QR images or clear chat history.';
              // showToast isn't defined this early; queue for the app to flush.
              if (typeof window.showToast === 'function') window.showToast(msg, true);
              else window.__storageFullMsg = msg;
              try { if (typeof window.__onStorageFull === 'function') window.__onStorageFull(); } catch (e2) {}
              console.error('[storage] quota exceeded on key', k, e);
            }
            throw e; // preserve existing behaviour for every caller
          }
        };
      });
    } catch (e) { /* storage unavailable (private mode) — app handles that already */ }
  })();


  // v43: display density, applied before first paint (no layout jump).
  try {
    var dn = localStorage.getItem('va_density');
    document.documentElement.setAttribute('data-density',
      (dn === 'compact' || dn === 'spacious') ? dn : 'comfortable');
  } catch (e) { document.documentElement.setAttribute('data-density', 'comfortable'); }
  try {
    var t = localStorage.getItem('va_theme');
    var m = document.querySelector('meta[name="theme-color"]');
    if (t === 'amoled') {
      document.documentElement.setAttribute('data-theme', 'amoled');
      if (m) m.setAttribute('content', '#000000');
    } else {
      var light = t === 'light' ||
        (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
      if (light) {
        document.documentElement.setAttribute('data-theme', 'light');
        if (m) m.setAttribute('content', '#f2f4f8');
      }
    }
  } catch(e) {}
