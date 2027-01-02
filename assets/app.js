/* ============================================================
   کوکوبوک — هستهٔ مشترک همهٔ صفحات (داده، سبد، علاقه‌مندی، هدر/فوتر)
   ============================================================ */
(function () {
  'use strict';

  var BASE_NOVELS = window.KB_NOVELS || [];
  var GENRES = window.KB_GENRES || [];
  var DEFAULT_BANNERS = window.KB_BANNERS || [];
  var DEFAULT_BLOG = window.KB_BLOG || [];
  var GENRE_MAP = {};
  GENRES.forEach(function (g) { GENRE_MAP[g.key] = g; });

  var PER_PAGE = 20;
  var COVER_COUNT = 1504; // per-book cover thumbnails: assets/covers/000.webp … 999.webp + 1000.webp … 1503.webp (240×360, eager-loaded)

  /* ---------- storage ---------- */
  function lsGet(key, fb) {
    try { var v = localStorage.getItem(key); return v === null ? fb : JSON.parse(v); }
    catch (e) { return fb; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function lsDel(key) { try { localStorage.removeItem(key); } catch (e) {} }

  /* ---------- language (FA default, EN toggle stored in localStorage kb_lang) ---------- */
  var LANG_KEY = 'kb_lang';
  var LANG = (function () { var v = lsGet(LANG_KEY, 'fa'); return v === 'en' ? 'en' : 'fa'; })();
  var I18N_EN = window.KB_I18N_EN || {};
  var I18N_RULES = [];
  (function () {
    var raw = window.KB_I18N_RULES || [];
    for (var i = 0; i < raw.length; i++) { try { I18N_RULES.push([new RegExp(raw[i][0], raw[i][2] || ''), raw[i][1]]); } catch (e) {} }
  })();
  function isEn() { return LANG === 'en'; }
  function lang() { return LANG; }
  function hasFa(s) { return /[\u0600-\u06FF]/.test(String(s == null ? '' : s)); }
  /* tr(): translate one Persian string through the dictionary / regex rules (no-op in FA mode) */
  function tr(s) {
    if (LANG !== 'en' || s == null) return s;
    var k = String(s).trim();
    if (!k) return s;
    if (Object.prototype.hasOwnProperty.call(I18N_EN, k)) return I18N_EN[k];
    for (var i = 0; i < I18N_RULES.length; i++) if (I18N_RULES[i][0].test(k)) return k.replace(I18N_RULES[i][0], I18N_RULES[i][1]);
    return s;
  }
  /* t(): inline bilingual switch for strings built in code — t('فارسی', 'English') */
  function t(fa, en) { return LANG === 'en' ? (en === undefined ? tr(fa) : en) : fa; }
  /* en(): write only the English text in code; in FA mode the matching Persian comes from the dictionary */
  var I18N_FA = {};
  (function () { for (var k in I18N_EN) if (Object.prototype.hasOwnProperty.call(I18N_EN, k)) { if (!Object.prototype.hasOwnProperty.call(I18N_FA, I18N_EN[k])) I18N_FA[I18N_EN[k]] = k; } })();
  function en(s) {
    if (LANG === 'en') return s;
    var str = String(s == null ? '' : s);
    var m = str.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var core = m[2];
    if (Object.prototype.hasOwnProperty.call(I18N_FA, core)) return m[1] + I18N_FA[core] + m[3];
    return str;
  }
  function chev() { return LANG === 'en' ? '›' : '‹'; }
  function listSep() { return LANG === 'en' ? ', ' : '، '; }

  /* ---------- digits & prices ---------- */
  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function faDigits(s) { var v = String(s == null ? '' : s); return LANG === 'en' ? enDigits(v) : v.replace(/\d/g, function (d) { return FA_DIGITS[+d]; }); }
  function enDigits(s) { return String(s == null ? '' : s).replace(/[۰-۹]/g, function (d) { return String(FA_DIGITS.indexOf(d)); }).replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }); }
  function comma(n) { return Math.round(+n || 0).toLocaleString('en-US'); }
  function num(n) { return faDigits(comma(n)); }
  function price(n) { return LANG === 'en' ? comma(n) + ' Toman' : num(n) + ' تومان'; }
  function pct(n) { return LANG === 'en' ? (Math.round(+n || 0) + '%') : faDigits(n) + '٪'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  /* فقط رنگ hex ساده (برای style امن) */
  function safeColor(c, fb) {
    c = String(c == null ? '' : c).trim();
    return /^#[0-9a-fA-F]{3,8}$/.test(c) ? c : (fb || '#475569');
  }
  /* گرادیان دو رنگ hex؛ هر چیز دیگری به پیش‌فرض برمی‌گردد */
  function safeGrad(g) {
    var parts = String(g == null ? '' : g).split(',');
    if (parts.length === 2) {
      var a = parts[0].trim(), b = parts[1].trim();
      if (/^#[0-9a-fA-F]{3,8}$/.test(a) && /^#[0-9a-fA-F]{3,8}$/.test(b)) return a + ',' + b;
    }
    return '#1c61e7,#4f8cff';
  }
  /* آدرس تصویر امن: https/http، data:image معتبر یا مسیر نسبی بدون کاراکتر خطرناک */
  function safeUrl(u) {
    u = String(u == null ? '' : u).trim();
    if (!u || u.length > 500) return '';
    if (/[\s"'()<>\\`]/.test(u)) return '';
    if (/^data:image\/(png|jpe?g|gif|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(u)) return u;
    if (/^https?:\/\/[^\s]+$/i.test(u)) return u;
    if (/^[A-Za-z0-9._\/-]+$/.test(u)) return u;
    return '';
  }
  /* اعداد تعداد کالا در سبد: عدد صحیح بین ۱ تا ۲۰ */
  function normQty(q) {
    q = parseInt(q, 10);
    if (!(q >= 1)) q = 1;
    return Math.min(20, q);
  }
  function qs(name, url) {
    var u = url || window.location.search;
    try { return new URLSearchParams(u).get(name); } catch (e) { return null; }
  }
  function isUnsafeKey(k) { return k === '__proto__' || k === 'constructor' || k === 'prototype'; }
  function parseQueryStr(s) {
    var o = Object.create(null);
    if (!s) return o;
    s.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = i === -1 ? kv : kv.slice(0, i);
      var v = i === -1 ? '' : kv.slice(i + 1);
      try {
        var dk = decodeURIComponent(k.replace(/\+/g, ' '));
        if (isUnsafeKey(dk)) return;
        o[dk] = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch (e) { if (!isUnsafeKey(k)) o[k] = v; }
    });
    return o;
  }

  /* ---------- routing: standalone .html pages OR hash routes (#/shop) inside the mini-app ---------- */
  var routerMode = false;
  var lastRoute = null;
  var PAGES = { home: 'index.html', shop: 'shop.html', product: 'product.html', cart: 'cart.html', blog: 'blog.html', auth: 'auth.html', admin: 'admin.html' };
  function href(page, params) {
    var qsStr = '';
    if (params) {
      var parts = [];
      Object.keys(params).forEach(function (k) {
        var v = params[k];
        if (v === undefined || v === null || v === '') return;
        parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
      });
      qsStr = parts.join('&');
    }
    if (routerMode) {
      var path = page === 'home' ? '#/' : '#/' + page;
      return path + (qsStr ? '?' + qsStr : '');
    }
    var base = PAGES[page] || 'index.html';
    return base + (qsStr ? '?' + qsStr : '');
  }
  function go(page, params, opts) {
    opts = opts || {};
    if (routerMode) {
      /* در مینی‌اپ ناوبری کاملاً درون‌صفحه‌ای است (بدون تغییر مکان پنجره) */
      navigateTo(page, params || {});
    } else {
      var url = href(page, params);
      if (opts.replace) window.location.replace(url); else window.location.href = url;
    }
  }
  function parseRouteStr(h) {
    h = String(h || '').replace(/^#\/?/, '');
    var qi = h.indexOf('?');
    var path = qi === -1 ? h : h.slice(0, qi);
    var qstr = qi === -1 ? '' : h.slice(qi + 1);
    var name = path || 'home';
    if (name === 'index') name = 'home';
    if (!window.KBViews || !window.KBViews[name]) name = 'home';
    return { name: name, params: parseQueryStr(qstr) };
  }
  function parseHashRoute() { return parseRouteStr(location.hash || ''); }
  function navigateTo(name, params) {
    if (!window.KBViews) return;
    if (!window.KBViews[name]) name = 'home';
    var root = document.getElementById('view');
    if (!root) return;
    lastRoute = { mode: 'router', name: name, params: params || {} };
    root.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'view-wrap';
    root.appendChild(wrap);
    if (window.KB && window.KB.__homeTimer) { clearInterval(window.KB.__homeTimer); window.KB.__homeTimer = null; }
    try { window.scrollTo(0, 0); } catch (e) {}
    window.KBViews[name](wrap, params || {});
    updateBadges();
  }
  function dispatchRoute() {
    var r = parseHashRoute();
    navigateTo(r.name, r.params);
  }
  function startRouter() {
    routerMode = true;
    window.addEventListener('hashchange', dispatchRoute);
    /* همهٔ لینک‌های داخلی (#/...) را خودمان مدیریت می‌کنیم؛ بدون اتکا به ناوبری پنجره */
    document.addEventListener('click', function (ev) {
      if (ev.defaultPrevented) return;
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a) return;
      var h = a.getAttribute('href') || '';
      if (h.indexOf('#/') !== 0) return;
      ev.preventDefault();
      var r = parseRouteStr(h);
      navigateTo(r.name, r.params);
    });
    var init = parseHashRoute();
    navigateTo(init.name, init.params);
  }
  function startStandalone(name, params) {
    routerMode = false;
    var root = document.getElementById('view');
    if (!root || !window.KBViews || !window.KBViews[name]) return;
    if (!params) params = parseQueryStr((location.search || '').replace(/^\?/, ''));
    lastRoute = { mode: 'standalone', name: name, params: params || {} };
    root.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'view-wrap';
    root.appendChild(wrap);
    window.KBViews[name](wrap, params, { standalone: true });
    updateBadges();
  }

  /* re-render the current view in the active language (keeps scroll + typed form values) */
  function rerender() {
    var y = 0; try { y = window.pageYOffset || window.scrollY || 0; } catch (e) {}
    var keep = {};
    try {
      var els = document.querySelectorAll('#view input[id], #view textarea[id], #view select[id]');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (!el.id) continue;
        if (el.type === 'checkbox' || el.type === 'radio') keep['c:' + el.id] = el.checked;
        else keep['v:' + el.id] = el.value;
      }
      var rad = document.querySelectorAll('#view input[type=radio][name]:checked');
      for (var r = 0; r < rad.length; r++) keep['r:' + rad[r].name] = rad[r].value;
    } catch (e) {}
    try {
      if (!lastRoute) { window.location.reload(); return; }
      if (lastRoute.mode === 'router') navigateTo(lastRoute.name, lastRoute.params || {});
      else startStandalone(lastRoute.name, lastRoute.params || {});
      var els2 = document.querySelectorAll('#view input[id], #view textarea[id], #view select[id]');
      for (var j = 0; j < els2.length; j++) {
        var e2 = els2[j];
        if (!e2.id) continue;
        if (e2.type === 'checkbox') { if (keep['c:' + e2.id] !== undefined && e2.checked !== keep['c:' + e2.id]) { e2.checked = keep['c:' + e2.id]; try { e2.dispatchEvent(new Event('change', { bubbles: true })); } catch (er) {} } }
        else if (e2.type === 'radio') { var rv = keep['r:' + e2.name]; if (rv && e2.value === rv) e2.checked = true; }
        else if (keep['v:' + e2.id] !== undefined && e2.value !== keep['v:' + e2.id]) { e2.value = keep['v:' + e2.id]; try { e2.dispatchEvent(new Event('input', { bubbles: true })); } catch (er2) {} }
      }
      try { window.scrollTo(0, y); } catch (e) {}
    } catch (e) { try { window.location.reload(); } catch (e2) {} }
  }

  /* ---------- automatic DOM translation (EN mode): dictionary + regex rules ---------- */
  var EN_SKIP_TAGS = { SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1, INPUT: 1, TITLE: 1 };
  var EN_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  function convDigits(s) {
    return String(s).replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/\u066C/g, ',').replace(/\u066B/g, '.').replace(/\u066A/g, '%').replace(/\u060C/g, ',').replace(/\u061B/g, ';').replace(/\u061F/g, '?');
  }
  function hasFaWord(s) { return /[\u0600-\u06FF]/.test(String(s).replace(/[۰-۹٠-٩٬٫٪،؛؟«»\u066C\u066B\u066A\u060C\u061B\u061F]/g, '')); }
  function translateText(raw) {
    if (raw == null) return raw;
    var lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
    var core = raw.trim();
    if (!core) return raw;
    if (!hasFa(core)) {
      /* symbol-only strings such as ‹ can still have a dictionary entry (e.g. ‹ → ›) */
      if (Object.prototype.hasOwnProperty.call(I18N_EN, core)) return lead + I18N_EN[core] + trail;
      return raw;
    }
    var out = tr(core);
    if (out !== core) return lead + out + trail;
    if (!hasFaWord(core)) { var c = convDigits(core); return c === core ? raw : lead + c + trail; }
    return raw;
  }
  function translateAttr(cur) {
    if (cur == null) return cur;
    var core = cur.trim();
    if (!core) return cur;
    if (!hasFa(core)) return Object.prototype.hasOwnProperty.call(I18N_EN, core) ? I18N_EN[core] : cur;
    var out = tr(core);
    if (out !== core) return out;
    if (!hasFaWord(core)) { var c = convDigits(core); return c === core ? cur : c; }
    return cur;
  }
  function i18nSkip(el) {
    while (el && el.nodeType === 1) {
      if (el.getAttribute && (el.getAttribute('lang') === 'fa' || (el.hasAttribute && el.hasAttribute('data-no-i18n')))) return true;
      if (EN_SKIP_TAGS[el.nodeName]) return true;
      el = el.parentNode;
    }
    return false;
  }
  function i18nNode(node) {
    if (!node || node.nodeType !== 3) return;
    if (i18nSkip(node.parentNode)) return;
    var raw = node.nodeValue;
    var out = translateText(raw);
    if (out !== raw) node.nodeValue = out;
  }
  function i18nAttr(el, name) {
    if (!el || el.nodeType !== 1 || !el.hasAttribute(name)) return;
    /* check ancestors only, so attributes of <input>/<textarea> (their placeholder etc.) still translate */
    if (i18nSkip(el.parentNode)) return;
    var cur = el.getAttribute(name);
    var out = translateAttr(cur);
    if (out !== cur) el.setAttribute(name, out);
  }
  function i18nTree(rootNode) {
    if (!rootNode || LANG !== 'en') return;
    if (rootNode.nodeType === 3) { i18nNode(rootNode); return; }
    if (rootNode.nodeType !== 1 && rootNode.nodeType !== 9 && rootNode.nodeType !== 11) return;
    if (rootNode.nodeType === 1) {
      if (i18nSkip(rootNode)) return;
      for (var a = 0; a < EN_ATTRS.length; a++) i18nAttr(rootNode, EN_ATTRS[a]);
    }
    var list = [];
    try {
      var walker = document.createTreeWalker(rootNode, 4, null, false);
      var n;
      while ((n = walker.nextNode())) list.push(n);
    } catch (e) {}
    for (var i = 0; i < list.length; i++) i18nNode(list[i]);
    var all = rootNode.querySelectorAll ? rootNode.querySelectorAll('[placeholder],[title],[aria-label],[alt]') : [];
    for (var j = 0; j < all.length; j++) for (var k = 0; k < EN_ATTRS.length; k++) i18nAttr(all[j], EN_ATTRS[k]);
  }
  var enObserver = null;
  function i18nStart() {
    if (LANG !== 'en' || !document.body) return;
    i18nTree(document.body);
    if (enObserver || typeof MutationObserver !== 'function') return;
    enObserver = new MutationObserver(function (muts) {
      if (LANG !== 'en') return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'childList') {
          for (var j = 0; j < m.addedNodes.length; j++) {
            var an = m.addedNodes[j];
            if (an.nodeType === 3) i18nNode(an); else if (an.nodeType === 1) i18nTree(an);
          }
        } else if (m.type === 'characterData') i18nNode(m.target);
        else if (m.type === 'attributes') i18nAttr(m.target, m.attributeName);
      }
    });
    try { enObserver.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: EN_ATTRS }); } catch (e) {}
  }

  /* ---------- page title + document language + switcher ---------- */
  function titleTo(s) {
    return String(s == null ? '' : s).split('|').map(function (p) {
      var lead = p.match(/^\s*/)[0], trail = p.match(/\s*$/)[0], core = p.trim();
      if (!core || !hasFa(core)) return p;
      var out = tr(core);
      return out !== core ? lead + out + trail : p;
    }).join('|');
  }
  var rawTitle = (typeof document !== 'undefined' && document.title) ? document.title : '';
  var titleDesc = null;
  try {
    var td = Object.getOwnPropertyDescriptor(Document.prototype, 'title');
    if (td && td.set && td.get) {
      titleDesc = td;
      Object.defineProperty(document, 'title', {
        configurable: true,
        get: function () { return td.get.call(document); },
        set: function (v) { rawTitle = String(v == null ? '' : v); td.set.call(document, LANG === 'en' ? titleTo(rawTitle) : rawTitle); }
      });
    }
  } catch (e) { titleDesc = null; }
  function applyTitle() {
    if (titleDesc && titleDesc.set) { try { titleDesc.set.call(document, LANG === 'en' ? titleTo(rawTitle) : rawTitle); } catch (e) {} }
  }
  function applyDocumentLang() {
    var html = document.documentElement;
    if (!html) return;
    html.setAttribute('lang', LANG === 'en' ? 'en' : 'fa');
    html.setAttribute('dir', LANG === 'en' ? 'ltr' : 'rtl');
  }
  function setLang(lng) {
    lng = lng === 'en' ? 'en' : 'fa';
    if (lng === LANG) return;
    LANG = lng;
    try { localStorage.setItem(LANG_KEY, JSON.stringify(lng)); } catch (e) {}
    applyDocumentLang();
    applyTitle();
    rerender();
    if (LANG === 'en') i18nStart();
    var tgl = document.getElementById('langToggle');
    if (tgl) tgl.setAttribute('data-lang', LANG);
    try { window.dispatchEvent(new CustomEvent('kb:langchange', { detail: { lang: LANG } })); } catch (e2) {}
  }
  function toggleLang() { setLang(LANG === 'en' ? 'fa' : 'en'); }
  function langToggleHtml(id) {
    return '<button type="button" class="lang-toggle" id="' + (id || 'langToggle') + '" data-lang="' + LANG + '" title="' + t('تغییر زبان', 'Switch language') + '" aria-label="' + t('تغییر زبان', 'Switch language') + '">' +
      '<span class="lt-seg lt-fa' + (LANG === 'fa' ? ' active' : '') + '">فا</span><i class="lt-sep">|</i><span class="lt-seg lt-en' + (LANG === 'en' ? ' active' : '') + '">EN</span></button>';
  }

  /* ---------- icons ---------- */
  var ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.4-4.5-10.1-9.1C.1 8.9 1.6 5 5.2 4.3 7.4 3.9 9.6 4.8 12 7c2.4-2.2 4.6-3.1 6.8-2.7 3.6.7 5.1 4.6 3.4 7.5C19.5 16.5 12 21 12 21z"/></svg>',
    heartO: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5s-7-4.3-9.5-8.8C.5 8.8 1.9 5.4 5.1 4.7 7.2 4.3 9.3 5.1 12 7.7c2.7-2.6 4.8-3.4 6.9-3 3.2.7 4.6 4.1 2.7 7C19 16.2 12 20.5 12 20.5z"/></svg>',
    cart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.4 12.2a1.8 1.8 0 0 0 1.8 1.5h8.6a1.8 1.8 0 0 0 1.8-1.5L21 7H6"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 6-6 6 6 6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    chevDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 12.5h9l1-12.5M10 11v5M14 11v5"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L20 8l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6.5h11v10h-11zM13.5 10h4l3 3.2v3.3h-7M6 20a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 6 20zM17.5 20a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6z"/></svg>',
    shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7.5 3v5.5c0 4.6-3.1 8.2-7.5 9.5-4.4-1.3-7.5-4.9-7.5-9.5V6z"/><path d="m8.7 12 2.3 2.3 4.3-4.4"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 9.5h19M6.5 15h4"/></svg>',
    wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h12A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-12A2.5 2.5 0 0 1 3 16.5z"/><path d="M16 11.5h4v3h-4a1.5 1.5 0 0 1 0-3z"/></svg>',
    box: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8 12 3.5 20.5 8v8L12 20.5 3.5 16zM3.5 8l8.5 4.5L20.5 8M12 12.5v8"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c.5-3.5 3-5.5 6.5-5.5s6 2 6.5 5.5M16 5.3a3 3 0 0 1 0 5.6M18 14.8c2.1.5 3.3 2.2 3.5 5.2"/></svg>',
    chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V4M4 20h16M8 16v-5M12.5 16V8M17 16v-8"/></svg>',
    slide: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m6 10 3 2.5L12 10l3 2.5L18 10"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15.5H6.5A2.5 2.5 0 0 0 4 21z"/><path d="M4 18.5A2.5 2.5 0 0 1 6.5 16H20"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M4.5 7.5l2 1.2M17.5 15.3l2 1.2M4.5 16.5l2-1.2M17.5 8.7l2-1.2"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5v11M7.5 10.5l4.5 4.5 4.5-4.5M4 19.5h16"/></svg>',
    logout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4.5H6.5A2 2 0 0 0 4.5 6.5v11a2 2 0 0 0 2 2H14M9.5 12h11M16.5 8l4 4-4 4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="9.5" rx="2.2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.5 6C11 6 11.5 6 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-3 3.7M6.4 7.6A16 16 0 0 0 2.5 12s3.5 6.5 9.5 6.5c1.4 0 2.7-.3 3.9-.8"/><path d="M9.8 9.8a3 3 0 0 0 4.4 4.4"/></svg>',
    phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2.2 2A16.5 16.5 0 0 1 4.5 5.7a2 2 0 0 1 2-2.2z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7 8.5 6 8.5-6"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20c.6-4 3.5-6.2 7.5-6.2s6.9 2.2 7.5 6.2"/></svg>'
  };

  /* ---------- catalog ---------- */
  function catalogOverride() {
    var ov = lsGet('kb_catalog', null);
    if (!ov || typeof ov !== 'object' || Array.isArray(ov)) ov = {};
    if (!Array.isArray(ov.deleted)) ov.deleted = [];
    if (!ov.edits || typeof ov.edits !== 'object' || Array.isArray(ov.edits)) ov.edits = {};
    if (!Array.isArray(ov.added)) ov.added = [];
    ov.added = ov.added.filter(function (n) { return n && typeof n === 'object' && !Array.isArray(n); });
    return ov;
  }
  function editOf(edits, id) {
    return Object.prototype.hasOwnProperty.call(edits, id) && edits[id] && typeof edits[id] === 'object' ? edits[id] : null;
  }
  var _cache = null;
  function invalidateCatalog() { _cache = null; }
  function allNovels() {
    if (_cache) return _cache;
    var ov = catalogOverride();
    var del = {};
    ov.deleted.forEach(function (id) { del[String(id)] = true; });
    var out = [];
    ov.added.forEach(function (n) {
      var id = String(n.id);
      if (del[id]) return;
      var e = editOf(ov.edits, id);
      var m = Object.assign({}, n, e || {});
      m._added = true;
      out.push(m);
    });
    BASE_NOVELS.forEach(function (n) {
      var id = String(n.id);
      if (del[id]) return;
      var e = editOf(ov.edits, id);
      out.push(e ? Object.assign({}, n, e) : n);
    });
    _cache = out;
    return out;
  }
  function getNovel(id) {
    id = String(id);
    var arr = allNovels();
    for (var i = 0; i < arr.length; i++) if (String(arr[i].id) === id) return arr[i];
    return null;
  }
  function saveCatalog(fn) {
    var ov = catalogOverride();
    fn(ov);
    lsSet('kb_catalog', ov);
    invalidateCatalog();
  }
  function updateNovel(id, patch) {
    id = String(id);
    saveCatalog(function (ov) {
      ov.edits[id] = Object.assign({}, editOf(ov.edits, id) || {}, patch);
    });
  }
  function addNovel(novel) {
    saveCatalog(function (ov) { ov.added.unshift(novel); });
  }
  function deleteNovel(id) {
    id = String(id);
    saveCatalog(function (ov) {
      var wasAdded = false;
      for (var i = 0; i < ov.added.length; i++) {
        if (String(ov.added[i].id) === id) { ov.added.splice(i, 1); wasAdded = true; break; }
      }
      if (!wasAdded && ov.deleted.indexOf(id) === -1) ov.deleted.push(id);
      if (Object.prototype.hasOwnProperty.call(ov.edits, id)) delete ov.edits[id];
    });
  }
  function resetCatalog() { lsDel('kb_catalog'); invalidateCatalog(); }

  /* ---------- genres & covers ---------- */
  var GENRE_EN = {
    trend: { label: 'BookTok Trending', short: 'Trending', desc: 'The hottest BookTok picks right now' },
    fantasy: { label: 'Fantasy', short: 'Fantasy', desc: 'Magical worlds, dragons and unforgettable epics' },
    romance: { label: 'Romance', short: 'Romance', desc: 'Bestselling love stories and emotional reads' },
    mystery: { label: 'Mystery & Thriller', short: 'Mystery', desc: 'Murder mysteries, suspense and twist endings' },
    scifi: { label: 'Sci-Fi', short: 'Sci-Fi', desc: 'Space voyages, distant futures and big ideas' },
    classic: { label: 'Classics & Literary', short: 'Classics', desc: 'Timeless masterpieces of world literature' },
    historical: { label: 'Historical', short: 'Historical', desc: 'Fictional tales from the heart of history' },
    adventure: { label: 'Adventure', short: 'Adventure', desc: 'Journeys, battles and breathtaking quests' },
    drama: { label: 'Drama & Contemporary', short: 'Drama', desc: 'Human, emotional and lasting stories' },
    other: { label: 'Fiction & Novels', short: 'Fiction', desc: 'All other English novels' }
  };
  var LV_EN = { 'مبتدی': 'Beginner', 'متوسط': 'Intermediate', 'متوسط رو به بالا': 'Upper-Intermediate', 'پیشرفته': 'Advanced' };
  var BIND_EN = { 'شومیز': 'Paperback', 'گالینکور': 'Hardcover' };
  var SIZE_EN = { 'رقعی': 'Royal (14×21 cm)', 'وزیری': 'Octavo (17×24 cm)', 'رحلی': 'Folio (21×30 cm)', 'پالتویی': 'Pocket (11×17 cm)' };
  var STATUS_EN = { 'جدید': 'New', 'در حال پردازش': 'Processing', 'ارسال شده': 'Shipped', 'تحویل شده': 'Delivered', 'لغو شده': 'Canceled' };
  function lvLabel(v) { return LANG === 'en' ? (LV_EN[v] || v || '—') : (v || '—'); }
  function bindLabel(v) { return LANG === 'en' ? (BIND_EN[v] || v || 'Paperback') : (v || 'شومیز'); }
  function sizeLabel(v) { return LANG === 'en' ? (SIZE_EN[v] || v || 'Royal') : (v || 'رقعی'); }
  function statusLabel(v) { return LANG === 'en' ? (STATUS_EN[v] || v || '') : (v || ''); }
  function genreInfo(key) {
    var g = GENRE_MAP[key] || GENRE_MAP.other || { key: key, label: key, short: key, icon: '📖', color: '#475569', soft: '#f1f5f9', desc: '' };
    if (LANG === 'en') {
      var e = GENRE_EN[g.key];
      if (e) return { key: g.key, label: e.label, short: e.short, desc: e.desc, icon: g.icon, color: g.color, soft: g.soft };
    }
    return g;
  }
  function genreList() { return GENRES.map(function (g) { return genreInfo(g.key); }); }
  function primaryGenre(n) {
    var g = n.g || [];
    for (var i = 0; i < g.length; i++) if (g[i] !== 'other') return g[i];
    return 'other';
  }
  function genreLabels(n) {
    var g = (n.g && n.g.length) ? n.g : ['other'];
    return g.map(function (k) { return genreInfo(k).label; });
  }
  function coverName(idx) { return idx >= 1000 ? String(idx) : ('00' + idx).slice(-3); }
  /* آدرس کاور WebP هر کتاب (یا رشتهٔ خالی اگر کتاب کاور اختصاصی ندارد) — برای <img> و پیش‌واکشی صفحهٔ بعد */
  function coverUrl(n) {
    var idx = typeof n.i === 'number' && isFinite(n.i) ? Math.floor(n.i) : -1;
    return (idx >= 0 && idx < COVER_COUNT) ? 'assets/covers/' + coverName(idx) + '.webp' : '';
  }
  /* یک تصویر WebP سبک برای هر کتاب؛ همهٔ کاورها eager تا فوراً دانلود شوند؛ fetchpriority=high فقط برای کاورهای بالای صفحه/صفحهٔ محصول */
  function coverHtml(n, cls, opts) {
    var url = coverUrl(n);
    if (url) {
      var hi = opts === true || !!(opts && (opts.high || opts.eager));
      return '<div class="cover ' + (cls || '') + '"><img class="cover-img" src="' + url + '" alt="' + esc(n.t) + '" width="240" height="360" loading="eager"' + (hi ? ' fetchpriority="high"' : '') + ' decoding="async"></div>';
    }
    var gen = genreInfo(primaryGenre(n));
    return '<div class="cover cover-typo ' + (cls || '') + '" role="img" aria-label="' + esc(n.t) + '" style="background:linear-gradient(145deg,' + safeColor(gen.color) + ',#101a36)"><span>' + esc(n.t) + '</span><small>' + esc(n.a || '') + '</small></div>';
  }
  function starsHtml(rating) {
    var r = Math.round((+rating || 0) * 2) / 2;
    var html = '<span class="stars">';
    for (var i = 1; i <= 5; i++) {
      html += '<span' + (i <= r ? '' : ' class="empty"') + '>' + ICON.star + '</span>';
    }
    return html + '</span>';
  }
  function faRating(r) { return faDigits((Math.round((+r || 0) * 10) / 10).toFixed(1)); }

  /* ---------- search / filter / sort ---------- */
  function normText(s) { return String(s || '').toLowerCase().replace(/\u200c/g, ' ').replace(/\s+/g, ' ').trim(); }
  function searchBlob(n) {
    if (n._sb) return n._sb;
    var b = normText([n.t, n.a, n.sku, (n.g || []).map(function (k) { return genreInfo(k).label + ' ' + k; }).join(' '), n.d].join(' '));
    try { Object.defineProperty(n, '_sb', { value: b, enumerable: false }); } catch (e) {}
    return b;
  }
  function matchesQuery(n, q) {
    q = normText(q);
    if (!q) return true;
    var blob = searchBlob(n);
    var tokens = q.split(' ');
    for (var i = 0; i < tokens.length; i++) if (blob.indexOf(tokens[i]) === -1) return false;
    return true;
  }
  /* ---------- رتبه‌بندی زندهٔ زبان‌مهر (assets/zm-ranks.js) ----------
     window.KB_ZM_RANKS برای هر سورت، اندیس کتاب‌ها (i) را دقیقاً به همان ترتیبی دارد که
     صفحهٔ zabanmehrpub.com مرتب می‌کند (فقط کتاب‌های موجود). ---------- */
  var ZM_RANK_KEY = { bestseller: 'pop', rating: 'rating', cheap: 'price_asc', expensive: 'price_desc', newest: 'newest' };
  var _zmPosMaps = null;
  function zmRankMaps() {
    if (_zmPosMaps) return _zmPosMaps;
    _zmPosMaps = {};
    var src = window.KB_ZM_RANKS || {};
    for (var k in src) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      var arr = src[k] || [], mp = {};
      for (var j = 0; j < arr.length; j++) mp[arr[j]] = j;
      _zmPosMaps[k] = mp;
    }
    return _zmPosMaps;
  }
  function zmPos(n, key) {
    var mp = zmRankMaps()[key];
    if (!mp || typeof n.i !== 'number') return -1;
    var p = mp[n.i];
    return typeof p === 'number' ? p : -1;
  }
  function trendScore(n) { return (n.r || 0) * 12 + Math.min(n.rv || 0, 40) * 0.9 + (n.off || 0) * 0.6; }
  function trendList() {
    var arr = allNovels().filter(function (n) { return n.st > 0; });
    arr.sort(function (a, b) { return trendScore(b) - trendScore(a); });
    return arr.slice(0, 60);
  }
  function sortNovels(arr, sort) {
    var a = arr.slice();
    var zk = ZM_RANK_KEY[sort];
    if (zk && zmRankMaps()[zk]) {
      /* ترتیب دقیقاً مطابق زبان‌مهر؛ کتاب‌های بدون رتبه (مثل کتاب‌های دستی پنل) ته لیست */
      a.sort(function (x, y) {
        var px = zmPos(x, zk), py = zmPos(y, zk);
        if (px === py) return 0;
        if (px === -1) return 1;
        if (py === -1) return -1;
        return px - py;
      });
      return a;
    }
    switch (sort) {
      case 'cheap': a.sort(function (x, y) { return x.p - y.p; }); break;
      case 'expensive': a.sort(function (x, y) { return y.p - x.p; }); break;
      case 'discount': a.sort(function (x, y) { return (y.off - x.off) || (trendScore(y) - trendScore(x)); }); break;
      case 'newest': a.sort(function (x, y) { var ix = typeof x.i === 'number' ? x.i : -1, iy = typeof y.i === 'number' ? y.i : -1; return ix - iy; }); break;
      case 'rating': a.sort(function (x, y) { return (y.r - x.r) || (y.rv - x.rv); }); break;
      case 'bestseller': default: a.sort(function (x, y) { return trendScore(y) - trendScore(x); }); break;
    }
    return a;
  }
  function queryCatalog(params) {
    var cat = params.cat || '';
    var q = params.q || '';
    var sort = params.sort || 'bestseller';
    var list;
    if (cat === 'trend') list = trendList();
    else if (cat && cat !== 'all') list = allNovels().filter(function (n) { return n.st > 0 && (n.g || []).indexOf(cat) !== -1; });
    else list = allNovels().filter(function (n) { return n.st > 0; });
    if (q) list = list.filter(function (n) { return matchesQuery(n, q); });
    return sortNovels(list, sort);
  }
  function genreCount(key) {
    if (key === 'trend') return trendList().length;
    if (key === 'all' || !key) return allNovels().filter(function (n) { return n.st > 0; }).length;
    return allNovels().filter(function (n) { return n.st > 0 && (n.g || []).indexOf(key) !== -1; }).length;
  }

  /* ---------- cart & wishlist ---------- */
  var SPIRAL_PRICE = 150000;
  var FREE_SHIP_MIN = 1500000;
  var SHIP_COST = 49000;
  function getCart() { var c = lsGet('kb_cart', []); return Array.isArray(c) ? c.filter(function (x) { return x && typeof x === 'object' && x.key != null; }) : []; }
  function saveCart(c) { lsSet('kb_cart', c); updateBadges(); }
  function cartKey(id, size, spiral) { return String(id) + '|' + (size || '') + '|' + (spiral ? '1' : '0'); }
  function addToCart(id, opts) {
    opts = opts || {};
    var n = getNovel(id);
    if (!n) return false;
    if (!(n.st > 0)) return false;
    var qty = Math.max(1, parseInt(opts.qty, 10) || 1);
    var size = opts.size || n.sz || '';
    var spiral = !!opts.spiral;
    var key = cartKey(id, size, spiral);
    var cart = getCart();
    var found = false;
    for (var i = 0; i < cart.length; i++) {
      if (cart[i].key === key) { cart[i].qty = Math.min(20, normQty(cart[i].qty) + qty); found = true; break; }
    }
    if (!found) cart.push({ key: key, id: String(id), qty: qty, size: size, spiral: spiral });
    saveCart(cart);
    return true;
  }
  function unitPrice(n, item) { return n.p + (item && item.spiral ? SPIRAL_PRICE : 0); }
  function cartDetails() {
    var out = [];
    getCart().forEach(function (it) {
      var n = getNovel(it.id);
      if (!n) return;
      var unit = unitPrice(n, it);
      var q = normQty(it.qty);
      out.push({ key: it.key, novel: n, qty: q, size: it.size, spiral: !!it.spiral, unit: unit, total: unit * q });
    });
    return out;
  }
  function setCartQty(key, qty) {
    var cart = getCart();
    if (qty <= 0) { cart = cart.filter(function (x) { return x.key !== key; }); saveCart(cart); return; }
    qty = normQty(qty);
    for (var i = 0; i < cart.length; i++) if (cart[i].key === key) { cart[i].qty = qty; break; }
    saveCart(cart);
  }
  function removeCartItem(key) { saveCart(getCart().filter(function (x) { return x.key !== key; })); }
  function clearCart() { saveCart([]); }
  function cartCount() { return getCart().reduce(function (s, x) { var q = parseInt(x && x.qty, 10); return s + (q > 0 ? Math.min(20, q) : 0); }, 0); }

  function getWish() { var w = lsGet('kb_wish', []); return Array.isArray(w) ? w : []; }
  function isWished(id) { return getWish().indexOf(String(id)) !== -1; }
  function toggleWish(id) {
    id = String(id);
    var w = getWish();
    var i = w.indexOf(id);
    var added;
    if (i === -1) { w.push(id); added = true; } else { w.splice(i, 1); added = false; }
    lsSet('kb_wish', w);
    updateBadges();
    return added;
  }

  /* ---------- banners & blog ---------- */
  function banners() {
    var b = lsGet('kb_banners', null);
    if (Array.isArray(b) && b.length) return b;
    if (Array.isArray(b) && b.length === 0) return [];
    return DEFAULT_BANNERS.slice();
  }
  function saveBanners(arr) { lsSet('kb_banners', arr); }
  function resetBanners() { lsDel('kb_banners'); }
  function blogPosts() {
    var b = lsGet('kb_blog', null);
    return Array.isArray(b) ? b : DEFAULT_BLOG.slice();
  }
  function saveBlog(arr) { lsSet('kb_blog', arr); }
  function resetBlog() { lsDel('kb_blog'); }

  /* ---------- orders & customers ---------- */
  function getRealOrders() { var o = lsGet('kb_orders', []); return Array.isArray(o) ? o : []; }
  function saveRealOrders(arr) { lsSet('kb_orders', arr); }
  function getOrders() {
    return getRealOrders().map(function (o) { return Object.assign({}, o); })
      .sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
  }
  function setOrderMeta(id, patch) {
    var real = getRealOrders();
    var found = false;
    for (var i = 0; i < real.length; i++) if (real[i].id === id) { real[i] = Object.assign({}, real[i], patch); found = true; break; }
    if (found) { saveRealOrders(real); return; }
    var meta = lsGet('kb_order_meta', {}) || {};
    meta[id] = Object.assign({}, meta[id] || {}, patch);
    lsSet('kb_order_meta', meta);
  }
  function nextOrderCode() {
    var orders = getOrders();
    var max = 0;
    orders.forEach(function (o) {
      var m = /^KB-(\d+)$/.exec(o.id || '');
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    max = Math.max(max, 14000) + 1;
    return 'KB-' + max;
  }
  function addOrder(order) { var r = getRealOrders(); r.unshift(order); saveRealOrders(r); }
  function customers() {
    var map = {};
    getOrders().forEach(function (o) {
      var key = enDigits(o.phone || '').replace(/\D/g, '') || ('x' + o.id);
      if (!map[key]) map[key] = { key: key, name: o.name, phone: o.phone, city: o.city, address: o.address, orders: 0, total: 0, last: '', open: false, items: 0 };
      var c = map[key];
      c.orders += 1;
      c.total += (o.total || 0);
      c.items += (o.count || 0);
      if (!c.last) c.last = o.date || '';
      if (['جدید', 'در حال پردازش', 'ارسال شده'].indexOf(o.status) !== -1) c.open = true;
      c.name = o.name; c.city = o.city; c.address = o.address; c.phone = o.phone;
    });
    var notes = lsGet('kb_customer_notes', {}) || {};
    return Object.keys(map).map(function (k) {
      var c = map[k];
      var tags = [];
      if (c.total >= 3000000) tags.push({ k: 'vip', t: 'VIP', cls: 'tag-vip' });
      if (c.orders >= 3) tags.push({ k: 'loyal', t: 'وفادار', cls: 'tag-loyal' });
      if (c.orders === 1) tags.push({ k: 'new', t: 'جدید', cls: 'tag-new' });
      if (c.open) tags.push({ k: 'follow', t: 'پیگیری', cls: 'tag-follow' });
      c.tags = tags;
      c.note = notes[k] || '';
      return c;
    }).sort(function (a, b) { return b.total - a.total; });
  }
  function saveCustomerNote(key, note) {
    var notes = lsGet('kb_customer_notes', {}) || {};
    notes[key] = note;
    lsSet('kb_customer_notes', notes);
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg, type) {
    var box = document.getElementById('kb-toast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'kb-toast';
      document.body.appendChild(box);
    }
    var ico = type === 'err' ? '⚠️' : (type === 'ok' ? ICON.check : '');
    box.innerHTML = '<div class="toast-msg ' + (type || '') + '">' + ico + '<span>' + esc(msg) + '</span></div>';
    if (LANG === 'en') { try { i18nTree(box); } catch (e) {} }
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.classList.remove('show'); }, 2600);
  }

  /* ---------- header / footer ---------- */
  function navGenreLinks() {
    var keys = ['fantasy', 'romance', 'mystery', 'scifi', 'classic', 'trend'];
    return keys.map(function (k) {
      var g = genreInfo(k);
      return '<a class="nav-genre" href="' + href('shop', { cat: k }) + '">' + g.short + '</a>';
    }).join('');
  }
  function headerHtml(active) {
    var navCls = function (k) { return active === k ? ' class="active"' : ''; };
    return '' +
      '<header class="site-header">' +
        '<div class="header-top">' +
          '<a class="brand" href="' + href('home') + '" aria-label="' + t('کوکوبوک', 'Kokobook') + '">' +
            '<img src="assets/logo.webp" alt="' + t('لوگوی کوکوبوک', 'Kokobook logo') + '" width="46" height="46" decoding="async">' +
            '<span class="brand-text"><strong>' + t('کوکوبوک', 'Kokobook') + '</strong><span>' + t('فروشگاه رمان‌های انگلیسی', 'English Novel Store') + '</span></span>' +
          '</a>' +
          '<form class="search" role="search">' +
            '<input type="search" name="q" placeholder="' + t('جست‌وجوی نام کتاب، نویسنده یا ژانر…', 'Search book title, author or genre…') + '" aria-label="' + t('جست‌وجو در رمان‌ها', 'Search novels') + '">' +
            '<button type="submit" aria-label="' + t('جست‌وجو', 'Search') + '">' + ICON.search + '</button>' +
          '</form>' +
          '<div class="header-actions">' +
            langToggleHtml('langToggle') +
            authButtonHtml() +
            '<a class="icon-btn" href="' + href('cart', { tab: 'wishlist' }) + '" title="' + t('علاقه‌مندی‌ها', 'Wishlist') + '" aria-label="' + t('علاقه‌مندی‌ها', 'Wishlist') + '">' + ICON.heartO + '<span class="badge" id="wishCount">' + faDigits(0) + '</span></a>' +
            '<a class="cart-btn" href="' + href('cart') + '" title="' + t('سبد خرید', 'Cart') + '" aria-label="' + t('سبد خرید', 'Cart') + '">' + ICON.cart + '<span>' + t('سبد خرید', 'Cart') + '</span><b class="badge" id="cartCount">' + faDigits(0) + '</b></a>' +
          '</div>' +
        '</div>' +
        '<nav class="main-nav" aria-label="' + t('منوی اصلی', 'Main menu') + '">' +
          '<div class="nav-row">' +
            '<a href="' + href('home') + '"' + navCls('home') + '>' + t('صفحه اصلی', 'Home') + '</a>' +
            '<a href="' + href('shop') + '"' + navCls('shop') + '>' + t('فروشگاه رمان‌ها', 'Novel Store') + '</a>' +
            '<span class="nav-sep"></span>' +
            navGenreLinks() +
            '<span class="nav-sep"></span>' +
            '<a href="' + href('blog') + '"' + navCls('blog') + '>' + t('مجله', 'Journal') + '</a>' +
            '<a href="' + href('cart') + '"' + navCls('cart') + '>' + t('سبد خرید', 'Cart') + '</a>' +
          '</div>' +
        '</nav>' +
      '</header>';
  }
  function footerHtml() {
    var genres = ['fantasy', 'romance', 'mystery', 'scifi', 'classic', 'historical'].map(function (k) {
      var g = genreInfo(k);
      return '<li><a href="' + href('shop', { cat: k }) + '">' + (LANG === 'en' ? g.label + ' Novels' : 'رمان‌های ' + g.label) + '</a></li>';
    }).join('');
    return '' +
      '<footer class="footer">' +
        '<div class="container">' +
          '<div class="footer-grid">' +
            '<div class="footer-col">' +
              '<div class="footer-brand"><img src="assets/logo.webp" alt="' + t('کوکوبوک', 'Kokobook') + '" width="42" height="42" loading="lazy" decoding="async"><div><strong>' + t('کوکوبوک', 'Kokobook') + '</strong><span>' + t('فروشگاه تخصصی رمان‌های انگلیسی', 'Specialised English Novel Store') + '</span></div></div>' +
              '<p>' + t('بیش از ۱۴۰۰ رمان انگلیسی اصل با کاورهای واقعی، چاپ باکیفیت و قیمت‌های ویژه؛ از فانتزی و عاشقانه تا معمایی و کلاسیک، برای همهٔ کتاب‌دوستان فارسی‌زبان.', 'Over 1,400 authentic English novels with real covers, quality printing and great prices — from fantasy and romance to mystery and classics, for every book lover.') + '</p>' +
            '</div>' +
            '<div class="footer-col">' +
              '<h4>' + t('دسترسی سریع', 'Quick Links') + '</h4>' +
              '<ul>' +
                '<li><a href="' + href('home') + '">' + t('صفحه اصلی', 'Home') + '</a></li>' +
                '<li><a href="' + href('shop') + '">' + t('فروشگاه رمان‌ها', 'Novel Store') + '</a></li>' +
                '<li><a href="' + href('shop', { cat: 'trend' }) + '">' + t('ترند بوک‌تاک', 'BookTok Trending') + '</a></li>' +
                '<li><a href="' + href('blog') + '">' + t('مجلهٔ کوکوبوک', 'Kokobook Journal') + '</a></li>' +
                '<li><a href="' + href('cart') + '">' + t('سبد خرید و تکمیل سفارش', 'Cart & Checkout') + '</a></li>' +
              '</ul>' +
            '</div>' +
            '<div class="footer-col">' +
              '<h4>' + t('ژانرهای محبوب', 'Popular Genres') + '</h4>' +
              '<ul>' + genres + '</ul>' +
            '</div>' +
            '<div class="footer-col">' +
              '<h4>' + t('خدمات کوکوبوک', 'Kokobook Services') + '</h4>' +
              '<div class="footer-contact">' + ICON.truck + ' ' + t('ارسال سریع به سراسر ایران', 'Fast shipping across Iran') + '</div>' +
              '<div class="footer-contact">' + ICON.shield + ' ' + t('ضمانت اصالت و سلامت کتاب', 'Guaranteed authentic & intact books') + '</div>' +
              '<div class="footer-contact">' + ICON.card + ' ' + t('پرداخت اقساطی با اسنپ‌پی', 'Instalments with SnappPay') + '</div>' +
              '<div class="footer-contact">' + ICON.clock + ' ' + t('پشتیبانی هر روزه، ۹ صبح تا ۹ شب', 'Support every day, 9 AM to 9 PM') + '</div>' +
            '</div>' +
          '</div>' +
          '<div class="footer-bottom">' +
            '<span>© ' + (LANG === 'en' ? '2027' : faDigits('1405')) + ' ' + t('کوکوبوک — فروشگاه رمان‌های انگلیسی. تمامی حقوق محفوظ است.', 'Kokobook — English Novel Store. All rights reserved.') + '</span>' +
          '</div>' +
        '</div>' +
      '</footer>';
  }
  function authButtonHtml() {
    var s = authState();
    var title = s.role ? (s.role === 'admin' ? t('حساب من — رفتن به پنل', 'My account — go to panel') : t('حساب کاربری من', 'My Account')) : t('ورود یا ثبت‌نام', 'Sign In / Register');
    return '<a class="auth-btn" id="headerAuthBtn" href="' + s.href + '" title="' + title + '" aria-label="' + title + '">' + ICON.user + '<span>' + esc(s.label) + '</span></a>';
  }
  function updateBadges() {
    var cc = document.getElementById('cartCount');
    if (cc) cc.textContent = faDigits(cartCount());
    var wc = document.getElementById('wishCount');
    if (wc) wc.textContent = faDigits(getWish().length);
  }
  function mountChrome(active) {
    var h = document.getElementById('site-header');
    if (h) { h.style.display = ''; h.innerHTML = headerHtml(active); }
    var f = document.getElementById('site-footer');
    if (f) { f.style.display = ''; f.innerHTML = footerHtml(); }
    updateBadges();
    if (!document.getElementById('kb-toast')) {
      var t = document.createElement('div');
      t.id = 'kb-toast';
      document.body.appendChild(t);
    }
    // search box: works both in hash-router mode and standalone .html pages
    if (h) {
      var ltgl = h.querySelector('#langToggle');
      if (ltgl) ltgl.addEventListener('click', function (ev) { ev.preventDefault(); toggleLang(); });
      var sform = h.querySelector('.search');
      if (sform) sform.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var inp = sform.querySelector('input');
        var q = inp ? inp.value.trim() : '';
        if (routerMode) { navigateTo('shop', { q: q }); }
        else { window.location.href = href('shop', { q: q }); }
      });
    }
  }

  /* ---------- cart/wishlist button delegation ---------- */
  function wireBookButtons(root) {
    root = root || document;
    if (root.__kbWired) return;
    try { root.__kbWired = true; } catch (e) {}
    root.addEventListener('click', function (ev) {
      var wish = ev.target.closest ? ev.target.closest('.wish-btn') : null;
      if (wish) {
        ev.preventDefault();
        ev.stopPropagation();
        var id = wish.getAttribute('data-id');
        var added = toggleWish(id);
        wish.classList.toggle('active', added);
        wish.innerHTML = added ? ICON.heart : ICON.heartO;
        wish.title = added ? t('حذف از علاقه‌مندی‌ها', 'Remove from wishlist') : t('افزودن به علاقه‌مندی‌ها', 'Add to Wishlist');
        toast(added ? t('به علاقه‌مندی‌ها اضافه شد', 'Added to wishlist') : t('از علاقه‌مندی‌ها حذف شد', 'Removed from wishlist'), added ? 'ok' : '');
        return;
      }
      var add = ev.target.closest ? ev.target.closest('.add-btn') : null;
      if (add) {
        ev.preventDefault();
        ev.stopPropagation();
        var pid = add.getAttribute('data-id');
        var ok = addToCart(pid, { qty: 1 });
        if (ok) toast(t('به سبد خرید اضافه شد', 'Added to cart'), 'ok');
        else toast(t('این کتاب فعلاً موجود نیست', 'This book is currently out of stock'), 'err');
      }
    });
  }

  /* ---------- card renderer ---------- */
  function bookCardHtml(n, eager) {
    var g = genreInfo(primaryGenre(n));
    var wished = isWished(n.id);
    var off = n.off > 0 ? '<span class="off-badge">' + pct(n.off) + '</span>' : '';
    var out = !(n.st > 0);
    return '' +
      '<article class="book-card">' +
        '<a class="book-cover-link" href="' + href('product', { id: n.id }) + '">' +
          off +
          '<button type="button" class="wish-btn' + (wished ? ' active' : '') + '" data-id="' + esc(n.id) + '" title="' + (wished ? t('حذف از علاقه‌مندی‌ها', 'Remove from wishlist') : t('افزودن به علاقه‌مندی‌ها', 'Add to Wishlist')) + '" aria-label="' + t('علاقه‌مندی', 'Wishlist') + '">' + (wished ? ICON.heart : ICON.heartO) + '</button>' +
          coverHtml(n, '', eager === true) +
          (out ? '<span class="out-stock">' + t('ناموجود', 'Out of Stock') + '</span>' : '') +
        '</a>' +
        '<div class="book-info">' +
          '<span class="book-genre">' + esc(g.label) + '</span>' +
          '<a class="book-title" href="' + href('product', { id: n.id }) + '">' + esc(n.t) + '</a>' +
          '<span class="book-author">' + esc(n.a || t('نویسنده نامشخص', 'Unknown author')) + '</span>' +
          (n.r > 0
            ? '<span class="book-rating">' + ICON.star + faRating(n.r) + ' <small>(' + faDigits(n.rv) + ' ' + t('دیدگاه', 'reviews') + ')</small></span>'
            : '<span class="book-rating no-rating">' + t('بدون امتیاز', 'No rating') + '</span>') +
          '<div class="book-price-row">' +
            '<span class="price-now">' + num(n.p) + '<small>' + t('تومان', 'Toman') + '</small></span>' +
            (n.o > n.p ? '<span class="price-old">' + num(n.o) + '</span>' : '') +
          '</div>' +
          '<button type="button" class="add-btn" data-id="' + esc(n.id) + '"' + (out ? ' disabled' : '') + '>' + ICON.cart + (out ? t('ناموجود', 'Out of Stock') : t('افزودن به سبد', 'Add to Cart')) + '</button>' +
        '</div>' +
      '</article>';
  }

  /* ---------- admin auth (SHA-256) ---------- */
  var DEFAULT_ADMIN_HASH = {
    u: '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918', /* admin */
    p: '8c6976e5b5410415bde908bd4dee15dfb167a9c873fc4bb8a81f6f2ab448a918'  /* admin */
  };
  function sha256Pure(str) {
    // UTF-8 bytes
    var bytes = [], i, c;
    for (i = 0; i < str.length; i++) {
      c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) { bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f)); }
      else if (c < 0xd800 || c >= 0xe000) { bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
      else { i++; c = 0x10000 + (((c & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff)); bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 0x3f), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f)); }
    }
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
    var l = bytes.length;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var bitLen = l * 8;
    var hi = Math.floor(bitLen / 0x100000000), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255, (lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (i = 0; i < 16; i++) w[i] = (bytes[off + i * 4] << 24) | (bytes[off + i * 4 + 1] << 16) | (bytes[off + i * 4 + 2] << 8) | bytes[off + i * 4 + 3];
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c2 = H[2], d = H[3], e = H[4], f = H[5], g2 = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g2);
        var t1 = (h + S1 + ch + K[i] + w[i]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c2) ^ (b & c2);
        var t2 = (S0 + maj) | 0;
        h = g2; g2 = f; f = e; e = (d + t1) | 0; d = c2; c2 = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c2) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g2) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  function sha256Hex(text) {
    var bytes;
    try { bytes = new TextEncoder().encode(text); } catch (e) { return Promise.resolve(sha256Pure(text)); }
    if (window.crypto && window.crypto.subtle && window.crypto.subtle.digest) {
      return window.crypto.subtle.digest('SHA-256', bytes).then(function (buf) {
        return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
      }).catch(function () { return sha256Pure(text); });
    }
    return Promise.resolve(sha256Pure(text));
  }
  function getAdminAuth() {
    var a = lsGet('kb_admin_auth', null);
    if (a && typeof a.u === 'string' && typeof a.p === 'string' && a.u && a.p) return a;
    return { u: DEFAULT_ADMIN_HASH.u, p: DEFAULT_ADMIN_HASH.p };
  }

  /* ---------- admin session (shared between auth page & admin panel) ---------- */
  var ADMIN_SS = 'kb_admin_session';
  var ADMIN_REMEMBER = 'kb_admin_remember';
  function adminHasSession() {
    try { if (sessionStorage.getItem(ADMIN_SS) === '1') return true; } catch (e) {}
    var r = lsGet(ADMIN_REMEMBER, false);
    return r === true || r === '1';
  }
  function adminStartSession(remember) {
    try { sessionStorage.setItem(ADMIN_SS, '1'); } catch (e) {}
    if (remember) lsSet(ADMIN_REMEMBER, true); else lsDel(ADMIN_REMEMBER);
  }
  function adminEndSession() {
    try { sessionStorage.removeItem(ADMIN_SS); } catch (e) {}
    lsDel(ADMIN_REMEMBER);
  }

  /* ---------- storefront users (kb_users) & session ---------- */
  var USER_SS = 'kb_user_session';
  var USER_REMEMBER = 'kb_user_remember';
  function getUsers() { var u = lsGet('kb_users', []); return Array.isArray(u) ? u : []; }
  function saveUsers(arr) { return lsSet('kb_users', arr); }
  function normPhone(s) {
    var p = enDigits(s || '').replace(/[^\d+]/g, '');
    p = p.replace(/^\+98/, '0').replace(/^0098/, '0');
    if (/^98\d{10}$/.test(p)) p = '0' + p.slice(2);
    if (/^9\d{9}$/.test(p)) p = '0' + p;
    return p;
  }
  function normIdent(s) {
    s = String(s == null ? '' : s).trim();
    if (s.indexOf('@') !== -1) return s.toLowerCase();
    var p = normPhone(s);
    return p || s.toLowerCase();
  }
  function findUserByWho(who) {
    var k = normIdent(who);
    if (!k) return null;
    var list = getUsers();
    for (var i = 0; i < list.length; i++) {
      var u = list[i];
      if (!u) continue;
      if (String(u.id) === k) return u;
      if (u.email && String(u.email).toLowerCase() === k) return u;
      if (u.phone && normPhone(u.phone) === k) return u;
      if (u.name && String(u.name).trim().toLowerCase() === String(who).trim().toLowerCase()) return u;
    }
    return null;
  }
  function currentUser() {
    var id = null;
    try { id = sessionStorage.getItem(USER_SS); } catch (e) {}
    if (!id) { var r = lsGet(USER_REMEMBER, null); if (typeof r === 'string' && r) id = r; }
    if (!id) return null;
    var list = getUsers();
    for (var i = 0; i < list.length; i++) if (list[i] && String(list[i].id) === String(id)) return list[i];
    return null;
  }
  function userStartSession(id, remember) {
    try { sessionStorage.setItem(USER_SS, String(id)); } catch (e) {}
    if (remember) lsSet(USER_REMEMBER, String(id)); else lsDel(USER_REMEMBER);
  }
  function userEndSession() {
    try { sessionStorage.removeItem(USER_SS); } catch (e) {}
    lsDel(USER_REMEMBER);
  }
  function authState() {
    if (adminHasSession()) return { role: 'admin', label: t('حساب من', 'My Account'), href: href('admin') };
    var u = currentUser();
    if (u) {
      var first = String(u.name || '').trim().split(/\s+/)[0] || t('حساب من', 'My Account');
      return { role: 'user', label: first, href: href('auth'), user: u };
    }
    return { role: null, label: t('ورود / ثبت‌نام', 'Sign In / Register'), href: href('auth') };
  }
  function refreshChrome() {
    var h = document.getElementById('site-header');
    if (h && h.innerHTML) {
      var btn = h.querySelector('#headerAuthBtn');
      if (btn) {
        var s = authState();
        btn.setAttribute('href', s.href);
        var sp = btn.querySelector('span');
        if (sp) sp.textContent = s.label;
        btn.setAttribute('title', s.role === 'admin' ? t('حساب من — رفتن به پنل', 'My account — go to panel') : (s.role === 'user' ? t('حساب کاربری من', 'My Account') : t('ورود یا ثبت‌نام', 'Sign In / Register')));
      }
      var lt = h.querySelector('#langToggle');
      if (lt) lt.setAttribute('data-lang', LANG);
    }
  }

  /* ---------- export ---------- */
  window.KB = {
    PER_PAGE: PER_PAGE, SPIRAL_PRICE: SPIRAL_PRICE, FREE_SHIP_MIN: FREE_SHIP_MIN, SHIP_COST: SHIP_COST,
    ICON: ICON, genres: GENRES, genreInfo: genreInfo, genreList: genreList, genreLabels: genreLabels, primaryGenre: primaryGenre,
    lsGet: lsGet, lsSet: lsSet, lsDel: lsDel,
    faDigits: faDigits, enDigits: enDigits, num: num, price: price, pct: pct, esc: esc, qs: qs, faRating: faRating, starsHtml: starsHtml,
    safeColor: safeColor, safeGrad: safeGrad, safeUrl: safeUrl, normQty: normQty,
    lang: lang, isEn: isEn, t: t, tr: tr, en: en, chev: chev, listSep: listSep, setLang: setLang, toggleLang: toggleLang, langToggleHtml: langToggleHtml,
    lvLabel: lvLabel, bindLabel: bindLabel, sizeLabel: sizeLabel, statusLabel: statusLabel,
    allNovels: allNovels, getNovel: getNovel, updateNovel: updateNovel, addNovel: addNovel, deleteNovel: deleteNovel,
    saveCatalog: saveCatalog, resetCatalog: resetCatalog, catalogOverride: catalogOverride, invalidateCatalog: invalidateCatalog,
    coverHtml: coverHtml, coverUrl: coverUrl, bookCardHtml: bookCardHtml, wireBookButtons: wireBookButtons,
    trendList: trendList, trendScore: trendScore, queryCatalog: queryCatalog, genreCount: genreCount, sortNovels: sortNovels, matchesQuery: matchesQuery, zmPos: zmPos, zmRankMaps: zmRankMaps,
    getCart: getCart, addToCart: addToCart, cartDetails: cartDetails, setCartQty: setCartQty, removeCartItem: removeCartItem, clearCart: clearCart, cartCount: cartCount, unitPrice: unitPrice, cartKey: cartKey, saveCart: saveCart,
    getWish: getWish, isWished: isWished, toggleWish: toggleWish,
    banners: banners, saveBanners: saveBanners, resetBanners: resetBanners, blogPosts: blogPosts, saveBlog: saveBlog, resetBlog: resetBlog,
    getOrders: getOrders, setOrderMeta: setOrderMeta, nextOrderCode: nextOrderCode, addOrder: addOrder, getRealOrders: getRealOrders, saveRealOrders: saveRealOrders,
    customers: customers, saveCustomerNote: saveCustomerNote,
    toast: toast, mountChrome: mountChrome, updateBadges: updateBadges,
    href: href, go: go, parseQueryStr: parseQueryStr, startRouter: startRouter, startStandalone: startStandalone, isRouter: function () { return routerMode; },
    sha256Hex: sha256Hex, sha256Pure: sha256Pure, getAdminAuth: getAdminAuth, DEFAULT_ADMIN_HASH: DEFAULT_ADMIN_HASH,
    adminHasSession: adminHasSession, adminStartSession: adminStartSession, adminEndSession: adminEndSession,
    getUsers: getUsers, saveUsers: saveUsers, normPhone: normPhone, normIdent: normIdent, findUserByWho: findUserByWho,
    currentUser: currentUser, userStartSession: userStartSession, userEndSession: userEndSession,
    authState: authState, authButtonHtml: authButtonHtml, refreshChrome: refreshChrome
  };

  /* ---------- boot: apply saved language (html lang/dir + EN dictionary engine) ---------- */
  applyDocumentLang();
  if (LANG === 'en') applyTitle();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { applyDocumentLang(); i18nStart(); });
  else i18nStart();
})();
