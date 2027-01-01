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
  var SPRITE_COLS = 12, SPRITE_ROWS = 10, PER_SHEET = SPRITE_COLS * SPRITE_ROWS; // 120

  /* ---------- storage ---------- */
  function lsGet(key, fb) {
    try { var v = localStorage.getItem(key); return v === null ? fb : JSON.parse(v); }
    catch (e) { return fb; }
  }
  function lsSet(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return true; } catch (e) { return false; }
  }
  function lsDel(key) { try { localStorage.removeItem(key); } catch (e) {} }

  /* ---------- digits & prices ---------- */
  var FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
  function faDigits(s) { return String(s).replace(/\d/g, function (d) { return FA_DIGITS[+d]; }); }
  function enDigits(s) { return String(s == null ? '' : s).replace(/[۰-۹]/g, function (d) { return String(FA_DIGITS.indexOf(d)); }).replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }); }
  function comma(n) { return Math.round(+n || 0).toLocaleString('en-US'); }
  function num(n) { return faDigits(comma(n)); }
  function price(n) { return num(n) + ' تومان'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function qs(name, url) {
    var u = url || window.location.search;
    try { return new URLSearchParams(u).get(name); } catch (e) { return null; }
  }
  function parseQueryStr(s) {
    var o = {};
    if (!s) return o;
    s.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = i === -1 ? kv : kv.slice(0, i);
      var v = i === -1 ? '' : kv.slice(i + 1);
      try { o[decodeURIComponent(k.replace(/\+/g, ' '))] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (e) { o[k] = v; }
    });
    return o;
  }

  /* ---------- routing: standalone .html pages OR hash routes (#/shop) inside the mini-app ---------- */
  var routerMode = false;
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
  function startStandalone(name) {
    routerMode = false;
    var root = document.getElementById('view');
    if (!root || !window.KBViews || !window.KBViews[name]) return;
    root.innerHTML = '';
    var wrap = document.createElement('div');
    wrap.className = 'view-wrap';
    root.appendChild(wrap);
    window.KBViews[name](wrap, parseQueryStr((location.search || '').replace(/^\?/, '')), { standalone: true });
    updateBadges();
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
    if (!ov || typeof ov !== 'object') ov = {};
    if (!Array.isArray(ov.deleted)) ov.deleted = [];
    if (!ov.edits || typeof ov.edits !== 'object') ov.edits = {};
    if (!Array.isArray(ov.added)) ov.added = [];
    return ov;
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
      var e = ov.edits[id];
      var m = Object.assign({}, n, e || {});
      m._added = true;
      out.push(m);
    });
    BASE_NOVELS.forEach(function (n) {
      var id = String(n.id);
      if (del[id]) return;
      var e = ov.edits[id];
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
      ov.edits[id] = Object.assign({}, ov.edits[id] || {}, patch);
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
      delete ov.edits[id];
    });
  }
  function resetCatalog() { lsDel('kb_catalog'); invalidateCatalog(); }

  /* ---------- genres & covers ---------- */
  function genreInfo(key) { return GENRE_MAP[key] || GENRE_MAP.other || { key: key, label: key, short: key, icon: '📖', color: '#475569', soft: '#f1f5f9' }; }
  function primaryGenre(n) {
    var g = n.g || [];
    for (var i = 0; i < g.length; i++) if (g[i] !== 'other') return g[i];
    return 'other';
  }
  function genreLabels(n) {
    var g = (n.g && n.g.length) ? n.g : ['other'];
    return g.map(function (k) { return genreInfo(k).label; });
  }
  function coverHtml(n, cls) {
    var idx = typeof n.i === 'number' ? n.i : -1;
    if (idx >= 0) {
      var sheet = Math.floor(idx / PER_SHEET) + 1;
      var k = idx % PER_SHEET;
      var col = k % SPRITE_COLS, row = Math.floor(k / SPRITE_COLS);
      var px = (col / (SPRITE_COLS - 1) * 100).toFixed(3);
      var py = (row / (SPRITE_ROWS - 1) * 100).toFixed(3);
      return '<div class="cover ' + (cls || '') + '" role="img" aria-label="' + esc(n.t) + '" style="background-image:url(assets/covers-' + sheet + '.webp);background-position:' + px + '% ' + py + '%"></div>';
    }
    var gen = genreInfo(primaryGenre(n));
    return '<div class="cover cover-typo ' + (cls || '') + '" role="img" aria-label="' + esc(n.t) + '" style="background:linear-gradient(145deg,' + gen.color + ',#101a36)"><span>' + esc(n.t) + '</span><small>' + esc(n.a || '') + '</small></div>';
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
  function trendScore(n) { return (n.r || 0) * 12 + Math.min(n.rv || 0, 40) * 0.9 + (n.off || 0) * 0.6; }
  function trendList() {
    var arr = allNovels().filter(function (n) { return n.st > 0; });
    arr.sort(function (a, b) { return trendScore(b) - trendScore(a); });
    return arr.slice(0, 60);
  }
  function sortNovels(arr, sort) {
    var a = arr.slice();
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
    else if (cat && cat !== 'all') list = allNovels().filter(function (n) { return (n.g || []).indexOf(cat) !== -1; });
    else list = allNovels().slice();
    if (q) list = list.filter(function (n) { return matchesQuery(n, q); });
    if (cat === 'trend' && (!sort || sort === 'bestseller')) return list; // already ordered by trend score
    return sortNovels(list, sort);
  }
  function genreCount(key) {
    if (key === 'trend') return trendList().length;
    if (key === 'all' || !key) return allNovels().length;
    return allNovels().filter(function (n) { return (n.g || []).indexOf(key) !== -1; }).length;
  }

  /* ---------- cart & wishlist ---------- */
  var SPIRAL_PRICE = 150000;
  var FREE_SHIP_MIN = 1500000;
  var SHIP_COST = 49000;
  function getCart() { var c = lsGet('kb_cart', []); return Array.isArray(c) ? c : []; }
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
      if (cart[i].key === key) { cart[i].qty += qty; found = true; break; }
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
      out.push({ key: it.key, novel: n, qty: it.qty, size: it.size, spiral: !!it.spiral, unit: unit, total: unit * it.qty });
    });
    return out;
  }
  function setCartQty(key, qty) {
    var cart = getCart();
    if (qty <= 0) { cart = cart.filter(function (x) { return x.key !== key; }); saveCart(cart); return; }
    for (var i = 0; i < cart.length; i++) if (cart[i].key === key) { cart[i].qty = qty; break; }
    saveCart(cart);
  }
  function removeCartItem(key) { saveCart(getCart().filter(function (x) { return x.key !== key; })); }
  function clearCart() { saveCart([]); }
  function cartCount() { return getCart().reduce(function (s, x) { return s + (parseInt(x.qty, 10) || 0); }, 0); }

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
          '<a class="brand" href="' + href('home') + '" aria-label="کوکوبوک">' +
            '<img src="assets/logo.png" alt="لوگوی کوکوبوک">' +
            '<span class="brand-text"><strong>کوکوبوک</strong><span>فروشگاه رمان‌های انگلیسی</span></span>' +
          '</a>' +
          '<form class="search" role="search">' +
            '<input type="search" name="q" placeholder="جست‌وجوی نام کتاب، نویسنده یا ژانر…" aria-label="جست‌وجو در رمان‌ها">' +
            '<button type="submit" aria-label="جست‌وجو">' + ICON.search + '</button>' +
          '</form>' +
          '<div class="header-actions">' +
            authButtonHtml() +
            '<a class="icon-btn" href="' + href('cart', { tab: 'wishlist' }) + '" title="علاقه‌مندی‌ها" aria-label="علاقه‌مندی‌ها">' + ICON.heartO + '<span class="badge" id="wishCount">۰</span></a>' +
            '<a class="cart-btn" href="' + href('cart') + '" title="سبد خرید" aria-label="سبد خرید">' + ICON.cart + '<span>سبد خرید</span><b class="badge" id="cartCount">۰</b></a>' +
          '</div>' +
        '</div>' +
        '<nav class="main-nav" aria-label="منوی اصلی">' +
          '<div class="nav-row">' +
            '<a href="' + href('home') + '"' + navCls('home') + '>صفحه اصلی</a>' +
            '<a href="' + href('shop') + '"' + navCls('shop') + '>فروشگاه رمان‌ها</a>' +
            '<span class="nav-sep"></span>' +
            navGenreLinks() +
            '<span class="nav-sep"></span>' +
            '<a href="' + href('blog') + '"' + navCls('blog') + '>مجله</a>' +
            '<a href="' + href('cart') + '"' + navCls('cart') + '>سبد خرید</a>' +
          '</div>' +
        '</nav>' +
      '</header>';
  }
  function footerHtml() {
    var genres = ['fantasy', 'romance', 'mystery', 'scifi', 'classic', 'historical'].map(function (k) {
      var g = genreInfo(k);
      return '<li><a href="' + href('shop', { cat: k }) + '">رمان‌های ' + g.label + '</a></li>';
    }).join('');
    return '' +
      '<footer class="footer">' +
        '<div class="container">' +
          '<div class="footer-grid">' +
            '<div class="footer-col">' +
              '<div class="footer-brand"><img src="assets/logo.png" alt="کوکوبوک"><div><strong>کوکوبوک</strong><span>فروشگاه تخصصی رمان‌های انگلیسی</span></div></div>' +
              '<p>بیش از ۸۰۰ رمان انگلیسی اصل با کاورهای واقعی، چاپ باکیفیت و قیمت‌های ویژه؛ از فانتزی و عاشقانه تا معمایی و کلاسیک، برای همهٔ کتاب‌دوستان فارسی‌زبان.</p>' +
            '</div>' +
            '<div class="footer-col">' +
              '<h4>دسترسی سریع</h4>' +
              '<ul>' +
                '<li><a href="' + href('home') + '">صفحه اصلی</a></li>' +
                '<li><a href="' + href('shop') + '">فروشگاه رمان‌ها</a></li>' +
                '<li><a href="' + href('shop', { cat: 'trend' }) + '">ترند بوک‌تاک</a></li>' +
                '<li><a href="' + href('blog') + '">مجلهٔ کوکوبوک</a></li>' +
                '<li><a href="' + href('cart') + '">سبد خرید و تکمیل سفارش</a></li>' +
              '</ul>' +
            '</div>' +
            '<div class="footer-col">' +
              '<h4>ژانرهای محبوب</h4>' +
              '<ul>' + genres + '</ul>' +
            '</div>' +
            '<div class="footer-col">' +
              '<h4>خدمات کوکوبوک</h4>' +
              '<div class="footer-contact">' + ICON.truck + ' ارسال سریع به سراسر ایران</div>' +
              '<div class="footer-contact">' + ICON.shield + ' ضمانت اصالت و سلامت کتاب</div>' +
              '<div class="footer-contact">' + ICON.card + ' پرداخت اقساطی با اسنپ‌پی</div>' +
              '<div class="footer-contact">' + ICON.clock + ' پشتیبانی هر روزه، ۹ صبح تا ۹ شب</div>' +
            '</div>' +
          '</div>' +
          '<div class="footer-bottom">' +
            '<span>© ' + faDigits('1405') + ' کوکوبوک — فروشگاه رمان‌های انگلیسی. تمامی حقوق محفوظ است.</span>' +
          '</div>' +
        '</div>' +
      '</footer>';
  }
  function authButtonHtml() {
    var s = authState();
    var title = s.role ? (s.role === 'admin' ? 'حساب من — رفتن به پنل' : 'حساب کاربری من') : 'ورود یا ثبت‌نام';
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
        wish.title = added ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها';
        toast(added ? 'به علاقه‌مندی‌ها اضافه شد' : 'از علاقه‌مندی‌ها حذف شد', added ? 'ok' : '');
        return;
      }
      var add = ev.target.closest ? ev.target.closest('.add-btn') : null;
      if (add) {
        ev.preventDefault();
        ev.stopPropagation();
        var pid = add.getAttribute('data-id');
        var ok = addToCart(pid, { qty: 1 });
        if (ok) toast('به سبد خرید اضافه شد', 'ok');
        else toast('این کتاب فعلاً موجود نیست', 'err');
      }
    });
  }

  /* ---------- card renderer ---------- */
  function bookCardHtml(n) {
    var g = genreInfo(primaryGenre(n));
    var wished = isWished(n.id);
    var off = n.off > 0 ? '<span class="off-badge">' + faDigits(n.off) + '٪</span>' : '';
    var out = !(n.st > 0);
    return '' +
      '<article class="book-card">' +
        '<a class="book-cover-link" href="' + href('product', { id: n.id }) + '">' +
          off +
          '<button type="button" class="wish-btn' + (wished ? ' active' : '') + '" data-id="' + esc(n.id) + '" title="' + (wished ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها') + '" aria-label="علاقه‌مندی">' + (wished ? ICON.heart : ICON.heartO) + '</button>' +
          coverHtml(n) +
          (out ? '<span class="out-stock">ناموجود</span>' : '') +
        '</a>' +
        '<div class="book-info">' +
          '<span class="book-genre">' + g.label + '</span>' +
          '<a class="book-title" href="' + href('product', { id: n.id }) + '">' + esc(n.t) + '</a>' +
          '<span class="book-author">' + esc(n.a || 'نویسنده نامشخص') + '</span>' +
          '<span class="book-rating">' + ICON.star + faRating(n.r) + ' <small>(' + faDigits(n.rv) + ' دیدگاه)</small></span>' +
          '<div class="book-price-row">' +
            '<span class="price-now">' + num(n.p) + '<small>تومان</small></span>' +
            (n.o > n.p ? '<span class="price-old">' + num(n.o) + '</span>' : '') +
          '</div>' +
          '<button type="button" class="add-btn" data-id="' + esc(n.id) + '"' + (out ? ' disabled' : '') + '>' + ICON.cart + (out ? 'ناموجود' : 'افزودن به سبد') + '</button>' +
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
    if (a && a.u && a.p) return a;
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
    if (adminHasSession()) return { role: 'admin', label: 'حساب من', href: href('admin') };
    var u = currentUser();
    if (u) {
      var first = String(u.name || '').trim().split(/\s+/)[0] || 'حساب من';
      return { role: 'user', label: first, href: href('auth'), user: u };
    }
    return { role: null, label: 'ورود / ثبت‌نام', href: href('auth') };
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
        btn.setAttribute('title', s.role === 'admin' ? 'حساب من — رفتن به پنل' : (s.role === 'user' ? 'حساب کاربری من' : 'ورود یا ثبت‌نام'));
      }
    }
  }

  /* ---------- export ---------- */
  window.KB = {
    PER_PAGE: PER_PAGE, SPIRAL_PRICE: SPIRAL_PRICE, FREE_SHIP_MIN: FREE_SHIP_MIN, SHIP_COST: SHIP_COST,
    ICON: ICON, genres: GENRES, genreInfo: genreInfo, genreLabels: genreLabels, primaryGenre: primaryGenre,
    lsGet: lsGet, lsSet: lsSet, lsDel: lsDel,
    faDigits: faDigits, enDigits: enDigits, num: num, price: price, esc: esc, qs: qs, faRating: faRating, starsHtml: starsHtml,
    allNovels: allNovels, getNovel: getNovel, updateNovel: updateNovel, addNovel: addNovel, deleteNovel: deleteNovel,
    saveCatalog: saveCatalog, resetCatalog: resetCatalog, catalogOverride: catalogOverride, invalidateCatalog: invalidateCatalog,
    coverHtml: coverHtml, bookCardHtml: bookCardHtml, wireBookButtons: wireBookButtons,
    trendList: trendList, trendScore: trendScore, queryCatalog: queryCatalog, genreCount: genreCount, sortNovels: sortNovels, matchesQuery: matchesQuery,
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
})();
