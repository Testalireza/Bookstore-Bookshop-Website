/* ============================================================
   کوکوبوک — ویوهای فروشگاه (صفحه اصلی، فروشگاه، محصول، سبد خرید، مجله)
   هر ویو یک تابع است: KBViews.<name>(root, params)
   هم در صفحات مستقل (.html) و هم در مسیریاب هش‌دار مینی‌اپ اجرا می‌شود.
   ============================================================ */
(function () {
  'use strict';
  var K = window.KB;
  window.KBViews = window.KBViews || {};

  /* ============================================================
     HOME
     ============================================================ */
  window.KBViews.home = function (root, params) {
    K.mountChrome('home');
    if (window.KB.__homeTimer) { clearInterval(window.KB.__homeTimer); window.KB.__homeTimer = null; }
    root.innerHTML =
      '<div class="container">' +
        '<section class="hero" aria-label="اسلایدر پیشنهادهای ویژه">' +
          '<div class="slider" id="slider">' +
            '<div class="slider-track" id="sliderTrack"></div>' +
            '<button type="button" class="slider-arrow prev" id="slidePrev" aria-label="اسلاید قبلی"></button>' +
            '<button type="button" class="slider-arrow next" id="slideNext" aria-label="اسلاید بعدی"></button>' +
            '<div class="slider-dots" id="sliderDots"></div>' +
          '</div>' +
        '</section>' +
        '<div class="trust-bar" id="trustBar"></div>' +
        '<section class="section" id="genresSection">' +
          '<div class="section-head"><div><h2 class="section-title">ژانرهای محبوب</h2><p class="section-sub">از کدام دنیا شروع می‌کنید؟ روی ژانر دلخواهتان بزنید</p></div>' +
          '<a class="link-more" href="' + K.href('shop') + '">همهٔ رمان‌ها <span>‹</span></a></div>' +
          '<div class="genre-grid" id="genreGrid"></div>' +
        '</section>' +
        '<section class="section">' +
          '<div class="section-head"><div><h2 class="section-title">پرفروش‌ترین رمان‌ها</h2><p class="section-sub">محبوب‌ترین رمان‌های انگلیسی میان خوانندگان کوکوبوک</p></div>' +
          '<a class="link-more" href="' + K.href('shop', { sort: 'bestseller' }) + '">مشاهدهٔ همه <span>‹</span></a></div>' +
          '<div class="row-scroll no-scrollbar" id="rowBestsellers"></div>' +
        '</section>' +
        '<section class="section">' +
          '<div class="section-head"><div><h2 class="section-title">پیشنهاد کوکوبوک</h2><p class="section-sub">انتخاب‌های ویژهٔ سردبیر با بهترین تخفیف‌ها</p></div>' +
          '<a class="link-more" href="' + K.href('shop', { sort: 'discount' }) + '">بیشترین تخفیف‌ها <span>‹</span></a></div>' +
          '<div class="row-scroll no-scrollbar" id="rowSuggested"></div>' +
        '</section>' +
        '<section class="section">' +
          '<div class="section-head"><div><h2 class="section-title">جدیدترین رمان‌ها</h2><p class="section-sub">تازه رسیده‌های قفسهٔ رمان‌های انگلیسی</p></div>' +
          '<a class="link-more" href="' + K.href('shop', { sort: 'newest' }) + '">مشاهدهٔ همه <span>‹</span></a></div>' +
          '<div class="row-scroll no-scrollbar" id="rowNewest"></div>' +
        '</section>' +
        '<section class="section" id="packsSection">' +
          '<div class="section-head"><div><h2 class="section-title">مجموعه‌ها و پک‌های ویژه</h2><p class="section-sub">چند جلد در یک بسته؛ به‌صرفه‌تر برای طرفداران مجموعه‌ها</p></div>' +
          '<a class="link-more" href="' + K.href('shop', { q: 'پک' }) + '">همهٔ مجموعه‌ها <span>‹</span></a></div>' +
          '<div class="row-scroll no-scrollbar" id="rowPacks"></div>' +
        '</section>' +
        '<section class="section">' +
          '<div class="section-head"><div><h2 class="section-title">مجلهٔ کوکوبوک</h2><p class="section-sub">راهنمای خرید، معرفی ژانرها و نقد و بررسی رمان‌های محبوب</p></div>' +
          '<a class="link-more" href="' + K.href('blog') + '">همهٔ مقالات <span>‹</span></a></div>' +
          '<div class="blog-grid" id="blogPreview"></div>' +
        '</section>' +
      '</div>';
    document.title = 'کوکوبوک | فروشگاه رمان‌های انگلیسی';

    /* trust bar */
    document.getElementById('trustBar').innerHTML = [
      { ico: K.ICON.truck, t: 'ارسال سریع و رایگان', s: 'سفارش‌های بالای ۱٫۵ میلیون تومان' },
      { ico: K.ICON.shield, t: 'ضمانت اصالت کتاب', s: 'کاور اصلی و چاپ باکیفیت' },
      { ico: K.ICON.card, t: 'پرداخت اقساطی', s: 'اسنپ‌پی، آنلاین یا کارت‌به‌کارت' },
      { ico: K.ICON.wallet, t: 'تا ۶۰٪ تخفیف', s: 'قیمت ویژه روی بیش از ۱۴۰۰ رمان' }
    ].map(function (x) {
      return '<div class="trust-item"><span class="trust-icon">' + x.ico + '</span><div><strong>' + x.t + '</strong><span>' + x.s + '</span></div></div>';
    }).join('');

    /* slider */
    var slides = K.banners().filter(function (b) { return b.active !== false; });
    var track = document.getElementById('sliderTrack');
    var dotsBox = document.getElementById('sliderDots');
    var slider = document.getElementById('slider');
    var idx = 0, timer = null;

    function go(i) {
      if (!slides.length) return;
      idx = (i + slides.length) % slides.length;
      track.style.transform = 'translateX(' + ((K.isEn() ? -idx : idx) * 100) + '%)';
      dotsBox.querySelectorAll('button').forEach(function (d, j) { d.classList.toggle('active', j === idx); });
    }
    function startAuto() {
      clearInterval(timer);
      if (slides.length < 2) return;
      timer = setInterval(function () { go(idx + 1); }, 5500);
      window.KB.__homeTimer = timer;
    }
    function renderSlider() {
      if (!slides.length) {
        slider.innerHTML = '<div class="slide" style="background:#0f2f6e;min-height:200px"><div class="slide-content"><h2 class="slide-title">رمان‌های انگلیسی را از کوکوبوک بخواهید</h2></div></div>';
        return;
      }
      track.innerHTML = slides.map(function (b, i) {
        var imgUrl = K.safeUrl(b.image);
        var img = imgUrl ? '<img class="slide-img" src="' + K.esc(imgUrl) + '" alt="" width="1493" height="640" loading="eager"' + (i === 0 ? ' fetchpriority="high"' : '') + ' decoding="async">' : '';
        var btn = b.btn ? '<a class="slide-btn" href="' + (b.link && b.link.charAt(0) === '#' ? K.esc(b.link) : K.href('shop')) + '" data-banner-link="' + K.esc(b.link || 'shop.html') + '">' + K.esc(b.btn) + '<span>‹</span></a>' : '';
        return '<div class="slide theme-' + K.esc(b.theme || 'blue') + '" style="background-color:#0f2f6e">' + img +
          '<div class="slide-content">' +
            (b.kicker ? '<span class="slide-kicker">✦ ' + K.esc(b.kicker) + '</span>' : '') +
            '<h2 class="slide-title">' + K.esc(b.title) + '</h2>' +
            (b.subtitle ? '<p class="slide-sub">' + K.esc(b.subtitle) + '</p>' : '') +
            btn +
          '</div>' +
        '</div>';
      }).join('');
      dotsBox.innerHTML = slides.map(function (_, i) {
        return '<button type="button" data-i="' + i + '" class="' + (i === 0 ? 'active' : '') + '" aria-label="اسلاید ' + (i + 1) + '"></button>';
      }).join('');
      dotsBox.querySelectorAll('button').forEach(function (d) {
        d.addEventListener('click', function () { go(+d.getAttribute('data-i')); });
      });
      /* banner button links: legacy shop.html?cat=... → router-safe href */
      track.querySelectorAll('[data-banner-link]').forEach(function (a) {
        var raw = a.getAttribute('data-banner-link') || 'shop.html';
        if (raw.charAt(0) === '#') { a.setAttribute('href', raw); return; }
        if (/^https?:\/\//i.test(raw)) { a.setAttribute('href', raw); a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); return; }
        var q = raw.indexOf('?');
        var qp = K.parseQueryStr(q === -1 ? '' : raw.slice(q + 1));
        var target = raw.indexOf('blog') !== -1 ? 'blog' : (raw.indexOf('shop') !== -1 ? 'shop' : 'home');
        a.setAttribute('href', K.href(target, qp));
      });
      go(0);
      startAuto();
    }
    document.getElementById('slidePrev').innerHTML = K.ICON.left;
    document.getElementById('slideNext').innerHTML = K.ICON.right;
    document.getElementById('slidePrev').addEventListener('click', function () { go(idx - 1); startAuto(); });
    document.getElementById('slideNext').addEventListener('click', function () { go(idx + 1); startAuto(); });
    renderSlider();

    var touchX = null;
    slider.addEventListener('touchstart', function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 45) { go(idx + (dx > 0 ? -1 : 1)); startAuto(); }
      touchX = null;
    }, { passive: true });

    /* genre cards */
    var shownGenres = ['trend', 'fantasy', 'romance', 'mystery', 'scifi', 'classic', 'drama'];
    document.getElementById('genreGrid').innerHTML = shownGenres.map(function (key) {
      var g = K.genreInfo(key);
      return '<a class="genre-card" href="' + K.href('shop', { cat: key }) + '">' +
        '<span class="genre-ico" style="background:' + K.safeColor(g.soft, '#f1f5f9') + '">' + g.icon + '</span>' +
        '<strong>' + g.label + '</strong>' +
        '<span>' + K.faDigits(K.genreCount(key)) + ' کتاب</span>' +
      '</a>';
    }).join('');

    /* rows */
    var all = K.allNovels();
    function fillRow(id, list, eagerCount) {
      var el = document.getElementById(id);
      if (!el) return;
      if (!list.length) { el.closest('.section').classList.add('hidden'); return; }
      el.innerHTML = list.map(function (n, i) { return K.bookCardHtml(n, i < (eagerCount || 0)); }).join('');
    }
    var inStock = all.filter(function (n) { return n.st > 0; });
    fillRow('rowBestsellers', K.sortNovels(inStock, 'bestseller').slice(0, 10), 4);
    fillRow('rowSuggested', K.sortNovels(inStock.filter(function (n) { return n.off >= 50; }), 'rating').slice(0, 10));
    fillRow('rowNewest', K.sortNovels(inStock, 'newest').slice(0, 10));
    var packs = inStock.filter(function (n) { return /(^|\s)(پک|مجموعه)/.test(n.t); });
    if (packs.length < 4) packs = inStock.filter(function (n) { return /(پک|مجموعه|پکیج)/.test(n.t); });
    fillRow('rowPacks', packs.slice(0, 10));
    K.wireBookButtons(root);

    /* blog preview */
    var posts = K.blogPosts().slice(0, 4);
    document.getElementById('blogPreview').innerHTML = posts.map(function (p) {
      return '<a class="blog-card" href="' + K.href('blog', { post: p.id }) + '">' +
        '<div class="blog-cover" style="background:linear-gradient(135deg,' + K.safeGrad(p.grad) + ')">' +
          '<span class="cat">' + K.esc(p.cat) + '</span>' +
          '<strong lang="fa" dir="rtl">' + K.esc(p.title) + '</strong>' +
        '</div>' +
        '<div class="blog-card-body">' +
          '<p lang="fa" dir="rtl">' + K.esc(p.excerpt) + '</p>' +
          '<div class="blog-meta"><span>' + K.esc(K.tr(p.date || '')) + ' • ' + K.esc(K.tr(p.readTime || '')) + '</span><span class="blog-more">خواندن مقاله ‹</span></div>' +
        '</div>' +
      '</a>';
    }).join('');
  };

  /* ============================================================
     SHOP / CATALOG
     ============================================================ */
  window.KBViews.shop = function (root, params) {
    K.mountChrome('shop');
    root.innerHTML =
      '<div class="container">' +
        '<nav class="breadcrumb" aria-label="مسیر صفحه">' +
          '<a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span>' +
          '<a href="' + K.href('shop') + '">فروشگاه</a>' +
          '<span id="bcGenre" class="hidden">›</span>' +
          '<span id="bcGenreTxt" class="hidden"></span>' +
          '<span id="bcSearch" class="hidden">›</span>' +
          '<span id="bcSearchTxt" class="hidden"></span>' +
        '</nav>' +
        '<div class="page-head"><div>' +
          '<h1 class="page-title" id="pageTitle">فروشگاه رمان‌های انگلیسی</h1>' +
          '<p class="page-desc" id="pageDesc">بیش از ۱۴۰۰ رمان انگلیسی اصل با کاور واقعی، تخفیف ویژه و ارسال سریع</p>' +
        '</div></div>' +
        '<div class="shop-layout">' +
          '<aside class="filters" id="filters">' +
            '<div class="filter-head"><strong>فیلترها</strong><a href="' + K.href('shop') + '" id="resetFilter">حذف فیلترها</a></div>' +
            '<div class="filter-group"><h4>جست‌وجو در رمان‌ها</h4>' +
              '<form id="filterSearchForm" style="display:flex;gap:6px"><input class="input" id="filterSearch" type="search" placeholder="نام کتاب یا نویسنده…" aria-label="جست‌وجو" style="min-height:42px;font-size:12.5px"></form>' +
            '</div>' +
            '<div class="filter-group"><h4>ژانر</h4><div class="filter-list" id="filterGenres"></div></div>' +
            '<div class="filter-group" style="border-bottom:none;padding-bottom:0"><h4>مرتب‌سازی</h4>' +
              '<div class="select-wrap" style="width:100%"><select id="filterSort" aria-label="مرتب‌سازی" style="width:100%"></select><span id="filterSortIco"></span></div>' +
            '</div>' +
          '</aside>' +
          '<div style="min-width:0">' +
            '<div class="chips" id="genreChips"></div>' +
            '<div class="shop-toolbar">' +
              '<div class="shop-count" id="shopCount"></div>' +
              '<div class="toolbar-right">' +
                '<button type="button" class="btn btn-sm btn-soft mobile-filter-btn" id="mobileFilterBtn">☰ فیلترها</button>' +
                '<div class="select-wrap"><select id="topSort" aria-label="مرتب‌سازی"></select><span id="topSortIco"></span></div>' +
              '</div>' +
            '</div>' +
            '<div class="book-grid" id="bookGrid"></div>' +
            '<div id="paginationWrap"><div class="pagination" id="pagination"></div><div class="page-status" id="pageStatus"></div></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    var SORTS = [
      { v: 'bestseller', l: 'پرفروش‌ترین' },
      { v: 'rating', l: 'محبوب‌ترین' },
      { v: 'newest', l: 'جدیدترین' },
      { v: 'discount', l: 'بیشترین تخفیف' },
      { v: 'cheap', l: 'ارزان‌ترین' },
      { v: 'expensive', l: 'گران‌ترین' }
    ];
    params = params || {};
    var state = {
      cat: params.cat || '',
      q: params.q || '',
      sort: params.sort || 'bestseller',
      page: Math.max(1, parseInt(K.enDigits(params.page || '1'), 10) || 1)
    };

    var grid = document.getElementById('bookGrid');
    var pagination = document.getElementById('pagination');
    var pageStatus = document.getElementById('pageStatus');
    var filterGenres = document.getElementById('filterGenres');
    var genreChips = document.getElementById('genreChips');
    var filterSearch = document.getElementById('filterSearch');
    var topSort = document.getElementById('topSort');
    var filterSort = document.getElementById('filterSort');
    document.getElementById('topSortIco').innerHTML = K.ICON.chevDown;
    document.getElementById('filterSortIco').innerHTML = K.ICON.chevDown;

    var sortOpts = SORTS.map(function (s) { return '<option value="' + s.v + '">' + s.l + '</option>'; }).join('');
    topSort.innerHTML = sortOpts;
    filterSort.innerHTML = sortOpts;
    filterSearch.value = state.q;

    var FILTER_GENRES = ['all', 'trend', 'fantasy', 'romance', 'mystery', 'scifi', 'classic', 'historical', 'adventure', 'drama', 'other'];
    var CHIP_GENRES = ['all', 'trend', 'fantasy', 'romance', 'mystery', 'scifi', 'classic', 'historical', 'adventure', 'drama'];

    function faPage(n) { return K.faDigits(n); }
    function syncUrl() {
      var p = {};
      if (state.cat && state.cat !== 'all') p.cat = state.cat;
      if (state.q) p.q = state.q;
      if (state.sort && state.sort !== 'bestseller') p.sort = state.sort;
      if (state.page > 1) p.page = String(state.page);
      try { history.replaceState(null, '', K.href('shop', p)); } catch (e) {}
    }

    function renderFilters() {
      filterGenres.innerHTML = FILTER_GENRES.map(function (key) {
        var label = key === 'all' ? 'همهٔ رمان‌ها' : K.genreInfo(key).label;
        var count = K.genreCount(key === 'all' ? 'all' : key);
        var active = (key === 'all' ? (!state.cat || state.cat === 'all') : state.cat === key);
        var hrefCat = key === 'all' ? K.href('shop') : K.href('shop', { cat: key });
        return '<a class="filter-link' + (active ? ' active' : '') + '" href="' + hrefCat + '" data-cat="' + key + '">' +
          '<span>' + label + '</span><small>' + faPage(count) + '</small></a>';
      }).join('');
      genreChips.innerHTML = CHIP_GENRES.map(function (key) {
        var label = key === 'all' ? 'همه' : K.genreInfo(key).short;
        var active = (key === 'all' ? (!state.cat || state.cat === 'all') : state.cat === key);
        var hrefCat = key === 'all' ? K.href('shop') : K.href('shop', { cat: key });
        return '<a class="chip' + (active ? ' active' : '') + '" href="' + hrefCat + '" data-cat="' + key + '">' + label + '</a>';
      }).join('');
    }

    function updateHead(total) {
      var g = state.cat && state.cat !== 'all' ? K.genreInfo(state.cat) : null;
      var title = K.t('فروشگاه رمان‌های انگلیسی', 'English Novel Store');
      var desc = K.t('بیش از ۱۴۰۰ رمان انگلیسی اصل با کاور واقعی، تخفیف ویژه و ارسال سریع', 'Over 1,400 authentic English novels with real covers, special discounts and fast shipping');
      if (g) { title = K.isEn() ? (g.label + ' Novels') : ('رمان‌های ' + g.label); desc = g.desc + K.t(' — ', ' — ') + faPage(K.genreCount(state.cat)) + K.t(' عنوان در کوکوبوک', ' titles at Kokobook'); }
      if (state.q) { title = K.t('نتیجهٔ جست‌وجو برای «', 'Search results for “') + state.q + K.t('»', '”'); desc = K.t('جست‌وجو در میان بیش از ۱۴۰۰ رمان انگلیسی کوکوبوک', 'Search across more than 1,400 English novels at Kokobook'); }
      document.getElementById('pageTitle').textContent = title;
      document.getElementById('pageDesc').textContent = desc;
      document.title = title + K.t(' | کوکوبوک', ' | Kokobook');
      var bcG = document.getElementById('bcGenre'), bcGT = document.getElementById('bcGenreTxt');
      if (g) { bcG.classList.remove('hidden'); bcGT.classList.remove('hidden'); bcGT.textContent = g.label; bcGT.className = 'current'; }
      else { bcG.classList.add('hidden'); bcGT.classList.add('hidden'); }
      var bcS = document.getElementById('bcSearch'), bcST = document.getElementById('bcSearchTxt');
      if (state.q) { bcS.classList.remove('hidden'); bcST.classList.remove('hidden'); bcST.textContent = '«' + state.q + '»'; bcST.className = 'current'; }
      else { bcS.classList.add('hidden'); bcST.classList.add('hidden'); }
      document.getElementById('shopCount').innerHTML = '<b>' + faPage(total) + '</b> ' + K.t('رمان پیدا شد', 'novels found') + (state.q || g ? K.t(' • فیلتر فعال', ' • Filter active') : '');
    }

    function pageNumbers(current, total) {
      var pages = [];
      if (total <= 9) { for (var i = 1; i <= total; i++) pages.push(i); return pages; }
      pages.push(1);
      var s = Math.max(2, current - 2), e = Math.min(total - 1, current + 2);
      if (s > 2) pages.push('…');
      for (var j = s; j <= e; j++) pages.push(j);
      if (e < total - 1) pages.push('…');
      pages.push(total);
      return pages;
    }

    function renderPagination(total, totalPages) {
      var cur = state.page;
      if (totalPages <= 1) { pagination.innerHTML = ''; pageStatus.innerHTML = ''; return; }
      var html = '';
      html += '<button type="button" class="page-btn" data-page="1"' + (cur === 1 ? ' disabled' : '') + ' title="اولین صفحه">اول</button>';
      html += '<button type="button" class="page-btn" data-page="' + (cur - 1) + '"' + (cur === 1 ? ' disabled' : '') + ' title="قبلی">' + K.ICON.right + '</button>';
      pageNumbers(cur, totalPages).forEach(function (p) {
        if (p === '…') html += '<span class="page-btn dots">…</span>';
        else html += '<button type="button" class="page-btn' + (p === cur ? ' active' : '') + '" data-page="' + p + '">' + faPage(p) + '</button>';
      });
      html += '<button type="button" class="page-btn" data-page="' + (cur + 1) + '"' + (cur === totalPages ? ' disabled' : '') + ' title="بعدی">' + K.ICON.left + '</button>';
      html += '<button type="button" class="page-btn" data-page="' + totalPages + '"' + (cur === totalPages ? ' disabled' : '') + ' title="آخرین صفحه">آخر</button>';
      html += '<form class="jump-form" id="jumpForm"><label for="jumpInput">پرش به صفحه</label><input id="jumpInput" type="number" min="1" max="' + totalPages + '" inputmode="numeric" aria-label="شماره صفحه"><button type="submit">برو</button></form>';
      pagination.innerHTML = html;
      pageStatus.innerHTML = K.t('صفحهٔ <b>', 'Page <b>') + faPage(cur) + K.t('</b> از <b>', '</b> of <b>') + faPage(totalPages) + K.t('</b> • هر صفحه ', '</b> • ') + faPage(K.PER_PAGE) + K.t(' کتاب', ' books per page');
      pagination.querySelectorAll('button[data-page]').forEach(function (b) {
        b.addEventListener('click', function () {
          var p = parseInt(b.getAttribute('data-page'), 10);
          if (p >= 1 && p <= totalPages) { state.page = p; render(); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); } }
        });
      });
      var jf = document.getElementById('jumpForm');
      if (jf) jf.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = parseInt(K.enDigits(document.getElementById('jumpInput').value), 10);
        if (v >= 1 && v <= totalPages) { state.page = v; render(); window.scrollTo(0, 0); }
        else K.toast('شماره صفحه باید بین ۱ و ' + faPage(totalPages) + ' باشد', 'err');
      });
    }

    /* پیش‌واکشی آرام کاورهای صفحهٔ بعد فروشگاه (فقط یک صفحهٔ بعد، ۲۰ فایل کوچک) تا کلیک روی «صفحهٔ بعد» فوری نمایش داده شود */
    var prefetchTimer = null;
    function cancelNextPagePrefetch() {
      if (prefetchTimer) { clearTimeout(prefetchTimer); prefetchTimer = null; }
    }
    function scheduleNextPagePrefetch(list, totalPages) {
      cancelNextPagePrefetch();
      if (state.page >= totalPages) return;
      var urls = list.slice(state.page * K.PER_PAGE, (state.page + 1) * K.PER_PAGE)
        .map(function (n) { return K.coverUrl(n); })
        .filter(function (u) { return !!u; });
      if (!urls.length) return;
      prefetchTimer = setTimeout(function () {
        prefetchTimer = null;
        urls.forEach(function (u) { var im = new Image(); im.decoding = 'async'; im.src = u; });
      }, 800);
    }

    function render() {
      topSort.value = state.sort;
      filterSort.value = state.sort;
      renderFilters();
      var list = K.queryCatalog(state);
      var total = list.length;
      var totalPages = Math.max(1, Math.ceil(total / K.PER_PAGE));
      if (state.page > totalPages) state.page = totalPages;
      updateHead(total);
      syncUrl();
      if (!total) {
        cancelNextPagePrefetch();
        grid.innerHTML = '<div class="empty-state"><div class="emoji">🔍</div><h3>رمانی پیدا نشد</h3><p>عبارت جست‌وجو یا فیلتر ژانر را تغییر دهید؛ شاید کتاب موردنظر شما با نام دیگری در کاتالوگ باشد.</p><a class="btn btn-primary" href="' + K.href('shop') + '" data-reset-shop>مشاهدهٔ همهٔ رمان‌ها</a></div>';
        pagination.innerHTML = '';
        pageStatus.innerHTML = '';
        var rb = grid.querySelector('[data-reset-shop]');
        if (rb) rb.addEventListener('click', function (ev) { ev.preventDefault(); resetAll(); });
        return;
      }
      var slice = list.slice((state.page - 1) * K.PER_PAGE, state.page * K.PER_PAGE);
      grid.innerHTML = slice.map(function (n, i) { return K.bookCardHtml(n, i < 5); }).join('');
      renderPagination(total, totalPages);
      scheduleNextPagePrefetch(list, totalPages);
      var g = state.cat && state.cat !== 'all' ? K.genreInfo(state.cat) : null;
      document.getElementById('shopCount').innerHTML = '<b>' + faPage(total) + '</b> ' + K.t('رمان', 'novels') + (g ? K.t(' در ژانر «', ' in ') + g.label + K.t('»', '') : '') + (state.q ? K.t(' برای «', ' for “') + K.esc(state.q) + K.t('»', '”') : '') + K.t(' • صفحهٔ ', ' • Page ') + faPage(state.page) + K.t(' از ', ' of ') + faPage(totalPages);
    }

    function resetAll() {
      state.cat = ''; state.q = ''; state.sort = 'bestseller'; state.page = 1;
      filterSearch.value = '';
      render();
    }

    root.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-cat]') : null;
      if (a) {
        e.preventDefault();
        state.cat = a.getAttribute('data-cat');
        if (state.cat === 'all') state.cat = '';
        state.page = 1;
        render();
        document.getElementById('filters').classList.remove('open');
        window.scrollTo(0, 0);
      }
    });
    topSort.addEventListener('change', function () { state.sort = topSort.value; state.page = 1; render(); });
    filterSort.addEventListener('change', function () { state.sort = filterSort.value; state.page = 1; render(); });
    var searchTimer = null;
    filterSearch.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.q = filterSearch.value.trim();
        state.page = 1;
        render();
      }, 300);
    });
    document.getElementById('filterSearchForm').addEventListener('submit', function (e) { e.preventDefault(); state.q = filterSearch.value.trim(); state.page = 1; render(); });
    document.getElementById('resetFilter').addEventListener('click', function (e) { e.preventDefault(); resetAll(); });
    document.getElementById('mobileFilterBtn').addEventListener('click', function () {
      document.getElementById('filters').classList.toggle('open');
    });

    K.wireBookButtons(grid);
    render();
  };

  /* ============================================================
     PRODUCT
     ============================================================ */
  window.KBViews.product = function (root, params) {
    K.mountChrome('shop');
    var id = params && params.id;
    var n = id ? K.getNovel(id) : null;

    if (!n) {
      document.title = 'کتاب پیدا نشد | کوکوبوک';
      root.innerHTML = '<div class="container"><div class="empty-state" style="margin-top:22px"><div class="emoji">📚</div><h3>این کتاب در کاتالوگ پیدا نشد</h3><p>در حال انتقال به فروشگاه رمان‌ها…</p><a class="btn btn-primary" href="' + K.href('shop') + '">بازگشت به فروشگاه</a></div></div>';
      setTimeout(function () { K.go('shop', null, { replace: true }); }, 900);
      return;
    }

    root.innerHTML = '<div class="container"><div class="breadcrumb" id="breadcrumb"></div><div id="productContent"></div>' +
      '<section class="section hidden" id="relatedSection">' +
        '<div class="section-head"><div><h2 class="section-title">رمان‌های مشابه</h2><p class="section-sub">پیشنهادهایی از همین ژانر برای شما</p></div>' +
        '<a class="link-more" href="' + K.href('shop') + '" id="relatedMore">مشاهدهٔ همه <span>‹</span></a></div>' +
        '<div class="book-grid" id="relatedGrid"></div>' +
      '</section></div>';

    document.title = n.t + ' | کوکوبوک';
    var genreKeys = (n.g && n.g.length) ? n.g : ['other'];
    var primary = K.primaryGenre(n);
    var gInfo = K.genreInfo(primary);
    var wished = K.isWished(n.id);
    var out = !(n.st > 0);
    var save = Math.max(0, (n.o || n.p) - n.p);

    document.getElementById('breadcrumb').innerHTML =
      '<a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span>' +
      '<a href="' + K.href('shop') + '">فروشگاه</a><span>›</span>' +
      '<a href="' + K.href('shop', { cat: primary }) + '">' + gInfo.label + '</a><span>›</span>' +
      '<span class="current">' + K.esc(n.t) + '</span>';

    var pills = genreKeys.map(function (k) {
      var g = K.genreInfo(k);
      return '<a class="pill" style="background:' + K.safeColor(g.soft, '#f1f5f9') + ';color:' + K.safeColor(g.color) + '" href="' + K.href('shop', { cat: k }) + '">' + K.esc(g.label) + '</a>';
    }).join('');
    pills += out ? '<span class="pill rose">ناموجود</span>' : '<span class="pill green">موجود در انبار</span>';
    if (n.off >= 50) pills += '<span class="pill amber">تخفیف ویژه</span>';

    var specs = [
      ['نویسنده', n.a ? '<span class="en">' + K.esc(n.a) + '</span>' : '—'],
      ['نوع جلد', K.esc(n.b || 'شومیز')],
      ['قطع کتاب', K.esc(n.sz || 'رقعی')],
      [K.t('تعداد صفحات', 'Pages'), n.pg ? K.faDigits(K.esc(n.pg)) + K.t(' صفحه', ' pages') : '—'],
      ['سطح زبانی', K.esc(n.lv || '—')],
      [K.t('ژانر', 'Genre'), genreKeys.map(function (k) { return K.genreInfo(k).label; }).join(K.listSep())],
      ['کد کالا (SKU)', '<span class="en">' + K.esc(n.sku || ('ZM-' + n.id)) + '</span>']
    ].map(function (r) { return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; }).join('');

    document.getElementById('productContent').innerHTML = '' +
      '<div class="product-layout">' +
        '<div class="product-cover-col">' +
          '<div class="product-cover-box">' +
            (n.off > 0 ? '<span class="off-badge">' + K.faDigits(n.off) + '٪ تخفیف</span>' : '') +
            '<button type="button" class="wish-btn' + (wished ? ' active' : '') + '" id="wishBtn" title="' + (wished ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها') + '">' + (wished ? K.ICON.heart : K.ICON.heartO) + '</button>' +
            K.coverHtml(n, '', true) +
          '</div>' +
          '<div class="product-cover-note">' + K.ICON.shield + '<span>کاور اصلی • چاپ باکیفیت</span></div>' +
        '</div>' +
        '<div class="product-info-col">' +
          '<div class="product-genres">' + pills + '</div>' +
          '<h1 class="product-title">' + K.esc(n.t) + '</h1>' +
          '<div class="product-author">نوشتهٔ <b>' + K.esc(n.a || 'نویسنده نامشخص') + '</b></div>' +
          '<div class="product-meta-row">' +
            (n.r > 0
              ? K.starsHtml(n.r) + '<span class="rating-num">' + K.faRating(n.r) + '</span>' + '<span>(' + K.faDigits(n.rv) + ' دیدگاه)</span>'
              : '<span class="rating-none">' + K.t('بدون امتیاز', 'No rating') + '</span>') +
            '<span>•</span>' +
            '<span>کد کالا: <span class="en">' + K.esc(n.sku || ('ZM-' + n.id)) + '</span></span>' +
          '</div>' +
          '<div class="price-box">' +
            '<div class="price-row">' +
              '<span class="price-big" id="bigPrice">' + K.num(n.p) + '<small>تومان</small></span>' +
              (n.o > n.p ? '<span class="price-old-big">' + K.price(n.o) + '</span>' : '') +
            '</div>' +
            (save > 0 ? '<span class="save-note">' + K.faDigits(n.off) + '٪ تخفیف • ' + K.num(save) + ' تومان صرفه‌جویی</span>' : '') +
            '<div class="installment-note">' + K.ICON.card + ' امکان پرداخت اقساطی با اسنپ‌پی در مرحلهٔ پرداخت</div>' +
          '</div>' +
          '<div class="opt-group">' +
            '<span class="opt-label">قطع کتاب</span>' +
            '<div class="opt-items">' +
              '<label class="opt-item"><input type="radio" name="size" value="' + K.esc(n.sz || 'رقعی') + '" checked>' + K.esc(n.sz || 'رقعی') + '</label>' +
              '<label class="opt-item"><input type="checkbox" id="spiralChk">سیمی کردن کتاب <small>+' + K.num(K.SPIRAL_PRICE) + ' تومان</small></label>' +
            '</div>' +
          '</div>' +
          '<div class="opt-group">' +
            '<span class="opt-label">تعداد</span>' +
            '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">' +
              '<div class="qty-picker"><button type="button" id="qtyMinus" aria-label="کاهش">−</button><input id="qtyInput" type="number" value="1" min="1" max="' + (n.st > 0 ? Math.min(n.st, 20) : 1) + '" aria-label="تعداد"><button type="button" id="qtyPlus" aria-label="افزایش">+</button></div>' +
              '<span class="stock-line ' + (out ? 'out' : 'in') + '">' + K.ICON.check + (out ? 'فعلاً ناموجود است' : 'موجود در انبار — ' + K.faDigits(n.st) + ' نسخه') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="product-actions">' +
            '<button type="button" class="btn btn-primary btn-lg" id="addToCartBtn"' + (out ? ' disabled' : '') + '>' + K.ICON.cart + (out ? 'ناموجود' : 'افزودن به سبد خرید') + '</button>' +
            '<button type="button" class="btn btn-outline btn-lg" id="wishBtn2">' + (wished ? K.ICON.heart + 'در علاقه‌مندی‌ها' : K.ICON.heartO + 'افزودن به علاقه‌مندی') + '</button>' +
          '</div>' +
          '<div style="font-size:11.5px;color:var(--muted)">' + K.t('جمع سفارش: ', 'Order total: ') + '<b id="lineTotal" style="color:var(--ink)">' + K.price(n.p) + '</b>' + K.t(' • ارسال رایگان برای سفارش‌های بالای ', ' • Free shipping on orders over ') + K.num(K.FREE_SHIP_MIN) + K.t(' تومان', ' Toman') + '</div>' +
          '<div class="product-section"><h3>' + K.t('دربارهٔ این کتاب', 'About This Book') + '</h3><p class="product-desc" lang="fa" dir="rtl">' + K.esc(n.d || '') + '</p></div>' +
          '<div class="product-section"><h3>مشخصات کامل</h3><table class="spec-table"><tbody>' + specs + '</tbody></table></div>' +
        '</div>' +
      '</div>';

    var qtyInput = document.getElementById('qtyInput');
    var spiralChk = document.getElementById('spiralChk');
    function qty() { return Math.max(1, Math.min(20, parseInt(K.enDigits(qtyInput.value), 10) || 1)); }
    function currentUnit() { return n.p + (spiralChk.checked ? K.SPIRAL_PRICE : 0); }
    function refreshTotal() {
      qtyInput.value = qty();
      document.getElementById('lineTotal').textContent = K.price(currentUnit() * qty());
    }
    document.getElementById('qtyMinus').addEventListener('click', function () { qtyInput.value = Math.max(1, qty() - 1); refreshTotal(); });
    document.getElementById('qtyPlus').addEventListener('click', function () { qtyInput.value = Math.min(20, Math.max(1, n.st || 1), qty() + 1); refreshTotal(); });
    qtyInput.addEventListener('input', refreshTotal);
    spiralChk.addEventListener('change', refreshTotal);
    refreshTotal();

    document.getElementById('addToCartBtn').addEventListener('click', function () {
      var sizeEl = document.querySelector('input[name="size"]:checked');
      var ok = K.addToCart(n.id, { qty: qty(), size: sizeEl ? sizeEl.value : n.sz, spiral: spiralChk.checked });
      if (ok) {
        K.toast('«' + n.t + '» به سبد خرید اضافه شد', 'ok');
        var btn = document.getElementById('addToCartBtn');
        var old = btn.innerHTML;
        btn.innerHTML = K.ICON.check + 'اضافه شد ✓';
        setTimeout(function () { btn.innerHTML = old; }, 1400);
      } else K.toast('این کتاب فعلاً موجود نیست', 'err');
    });

    function refreshWishUi() {
      var w = K.isWished(n.id);
      var b1 = document.getElementById('wishBtn');
      b1.classList.toggle('active', w);
      b1.innerHTML = w ? K.ICON.heart : K.ICON.heartO;
      document.getElementById('wishBtn2').innerHTML = w ? K.ICON.heart + 'در علاقه‌مندی‌ها' : K.ICON.heartO + 'افزودن به علاقه‌مندی';
    }
    function toggleWishHandler() {
      var added = K.toggleWish(n.id);
      refreshWishUi();
      K.toast(added ? 'به علاقه‌مندی‌ها اضافه شد' : 'از علاقه‌مندی‌ها حذف شد', added ? 'ok' : '');
    }
    document.getElementById('wishBtn').addEventListener('click', toggleWishHandler);
    document.getElementById('wishBtn2').addEventListener('click', toggleWishHandler);

    var related = K.allNovels().filter(function (x) {
      if (String(x.id) === String(n.id)) return false;
      if (!(x.st > 0)) return false;
      return (x.g || []).some(function (k) { return genreKeys.indexOf(k) !== -1; });
    });
    related = K.sortNovels(related, 'rating').slice(0, 4);
    if (related.length) {
      document.getElementById('relatedSection').classList.remove('hidden');
      document.getElementById('relatedGrid').innerHTML = related.map(K.bookCardHtml).join('');
      document.getElementById('relatedMore').setAttribute('href', K.href('shop', { cat: primary }));
      K.wireBookButtons(document.getElementById('relatedGrid'));
    }
  };

  /* ============================================================
     CART + WISHLIST + CHECKOUT
     ============================================================ */
  window.KBViews.cart = function (root, params) {
    K.mountChrome('cart');
    params = params || {};
    root.innerHTML =
      '<div class="container">' +
        '<nav class="breadcrumb" aria-label="مسیر صفحه"><a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span><span class="current">سبد خرید</span></nav>' +
        '<div class="page-head"><div><h1 class="page-title" id="cartTitle">سبد خرید شما</h1><p class="page-desc" id="cartDesc">کتاب‌های انتخابی‌تان را بررسی کنید و سفارش را نهایی کنید</p></div></div>' +
        '<div class="chips" id="cartTabs">' +
          '<a href="' + K.href('cart') + '" class="chip active" id="tabCart">🛒 سبد خرید <span id="tabCartCount"></span></a>' +
          '<a href="' + K.href('cart', { tab: 'wishlist' }) + '" class="chip" id="tabWish">❤️ علاقه‌مندی‌ها <span id="tabWishCount"></span></a>' +
        '</div>' +
        '<div id="cartTab">' +
          '<div id="cartEmpty" class="empty-state hidden"><div class="emoji">🛒</div><h3>سبد خرید شما خالی است</h3><p>از میان بیش از ۱۴۰۰ رمان انگلیسی، کتاب موردعلاقه‌تان را پیدا کنید و به سبد اضافه کنید.</p><a class="btn btn-primary" href="' + K.href('shop') + '">رفتن به فروشگاه رمان‌ها</a></div>' +
          '<div id="cartFilled" class="hidden">' +
            '<div class="cart-layout">' +
              '<div class="panel"><h2 class="panel-title">کتاب‌های سبد خرید</h2><div id="cartItems"></div><div style="margin-top:12px"><a class="btn btn-ghost btn-sm" href="' + K.href('shop') + '">+ افزودن کتاب بیشتر</a></div></div>' +
              '<aside class="panel"><h2 class="panel-title">خلاصهٔ سفارش</h2><div id="summaryRows"></div><div id="freeShipBox" class="free-ship-bar"></div>' +
                '<button type="button" class="btn btn-primary btn-block btn-lg" id="goCheckoutBtn">ادامه و تکمیل اطلاعات</button>' +
                '<div style="font-size:11px;color:var(--muted);text-align:center;margin-top:8px">در مرحلهٔ بعد اطلاعات گیرنده و روش پرداخت را وارد می‌کنید</div>' +
              '</aside>' +
            '</div>' +
            '<div class="panel" id="checkoutPanel" style="margin-top:18px;scroll-margin-top:120px">' +
              '<h2 class="panel-title">اطلاعات ارسال و پرداخت</h2>' +
              '<form id="checkoutForm" novalidate>' +
                '<div class="form-grid">' +
                  '<div class="field"><label for="fldName">نام و نام خانوادگی</label><input class="input" id="fldName" name="name" type="text" autocomplete="name" placeholder="مثلاً سارا محمدی"><span class="field-error" id="errName">نام و نام خانوادگی را کامل وارد کنید</span></div>' +
                  '<div class="field"><label for="fldPhone">شماره موبایل <small>(۱۱ رقم، با ۰۹ شروع شود)</small></label><input class="input" id="fldPhone" name="phone" type="tel" inputmode="numeric" autocomplete="tel" maxlength="11" placeholder="09121234567"><span class="field-error" id="errPhone">شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود</span></div>' +
                  '<div class="field"><label for="fldCity">شهر</label><input class="input" id="fldCity" name="city" type="text" autocomplete="address-level2" placeholder="مثلاً تهران"><span class="field-error" id="errCity">نام شهر را وارد کنید</span></div>' +
                  '<div class="field"><label for="fldPostal">کد پستی <small>(اختیاری)</small></label><input class="input" id="fldPostal" name="postal" type="text" inputmode="numeric" maxlength="10" placeholder="۱۰ رقم"></div>' +
                  '<div class="field full"><label for="fldAddress">نشانی کامل پستی</label><textarea id="fldAddress" name="address" placeholder="خیابان، کوچه، پلاک، واحد و کد پستی…"></textarea><span class="field-error" id="errAddress">نشانی کامل پستی را وارد کنید</span></div>' +
                  '<div class="field full"><label>روش پرداخت</label><div class="pay-methods">' +
                    '<label class="pay-item"><input type="radio" name="pay" value="اسنپ‌پی اقساطی" checked><span>اسنپ‌پی اقساطی<small>پرداخت در ۴ قسط بدون کارمزد (برای سفارش‌های بالای ۵۰۰ هزار تومان)</small></span></label>' +
                    '<label class="pay-item"><input type="radio" name="pay" value="پرداخت آنلاین"><span>پرداخت آنلاین درگاه بانکی<small>پرداخت سریع و امن با کارت بانکی</small></span></label>' +
                    '<label class="pay-item"><input type="radio" name="pay" value="کارت‌به‌کارت"><span>کارت‌به‌کارت<small>بعد از ثبت سفارش، شمارهٔ کارت برای شما نمایش داده می‌شود</small></span></label>' +
                  '</div></div>' +
                  '<div class="field full"><label for="fldNote">یادداشت سفارش <small>(اختیاری)</small></label><textarea id="fldNote" name="note" style="min-height:70px" placeholder="مثلاً کادو پیچی یا سفارش به نام شخص دیگر"></textarea></div>' +
                '</div>' +
                '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:16px">' +
                  '<div style="font-size:13px;color:var(--muted)">مبلغ قابل پرداخت: <b id="payableTotal" style="font-size:18px;color:var(--ink)"></b></div>' +
                  '<button type="submit" class="btn btn-primary btn-lg" id="submitOrderBtn">ثبت نهایی سفارش</button>' +
                '</div>' +
              '</form>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div id="wishTab" class="hidden">' +
          '<div id="wishEmpty" class="empty-state hidden"><div class="emoji">💝</div><h3>هنوز کتابی به علاقه‌مندی‌ها اضافه نکرده‌اید</h3><p>روی قلب کنار هر رمان بزنید تا برای بعد در اینجا ذخیره شود.</p><a class="btn btn-primary" href="' + K.href('shop') + '">دیدن رمان‌ها</a></div>' +
          '<div class="book-grid" id="wishGrid"></div>' +
        '</div>' +
        '<div id="confirmView" class="hidden"></div>' +
      '</div>';

    var cartTab = document.getElementById('cartTab');
    var wishTab = document.getElementById('wishTab');
    var confirmView = document.getElementById('confirmView');
    var tabCart = document.getElementById('tabCart');
    var tabWish = document.getElementById('tabWish');

    function showView() {
      var wishMode = params.tab === 'wishlist';
      tabCart.classList.toggle('active', !wishMode);
      tabWish.classList.toggle('active', wishMode);
      if (confirmView.classList.contains('hidden')) {
        cartTab.classList.toggle('hidden', wishMode);
        wishTab.classList.toggle('hidden', !wishMode);
      }
      document.getElementById('cartTitle').textContent = wishMode ? K.t('علاقه‌مندی‌های شما', 'Your Wishlist') : K.t('سبد خرید شما', 'Your Cart');
      document.getElementById('cartDesc').textContent = wishMode ? K.t('کتاب‌هایی که دوست دارید برای بعد نگه داشته‌اید', "Books you've saved for later") : K.t('کتاب‌های انتخابی‌تان را بررسی کنید و سفارش را نهایی کنید', 'Review your selected books and complete your order');
      document.title = (wishMode ? K.t('علاقه‌مندی‌ها', 'Wishlist') : K.t('سبد خرید', 'Cart')) + K.t(' | کوکوبوک', ' | Kokobook');
      if (wishMode) renderWishlist();
    }

    function tabCounts() {
      var c = K.cartCount(), w = K.getWish().length;
      document.getElementById('tabCartCount').textContent = '(' + K.faDigits(c) + ')';
      document.getElementById('tabWishCount').textContent = '(' + K.faDigits(w) + ')';
    }

    function renderCart() {
      var items = K.cartDetails();
      tabCounts();
      if (!items.length) {
        document.getElementById('cartEmpty').classList.remove('hidden');
        document.getElementById('cartFilled').classList.add('hidden');
        return;
      }
      document.getElementById('cartEmpty').classList.add('hidden');
      document.getElementById('cartFilled').classList.remove('hidden');

      document.getElementById('cartItems').innerHTML = items.map(function (it) {
        var n = it.novel;
        return '<div class="cart-item" data-key="' + K.esc(it.key) + '">' +
          '<div class="cart-item-cover"><a href="' + K.href('product', { id: n.id }) + '">' + K.coverHtml(n) + '</a></div>' +
          '<div>' +
            '<a class="cart-item-title" href="' + K.href('product', { id: n.id }) + '">' + K.esc(n.t) + '</a>' +
            '<div class="cart-item-sub">' + K.esc(n.a || '') + '</div>' +
            '<div class="cart-item-sub">' + K.t('قطع: ', 'Size: ') + K.esc(K.sizeLabel(it.size || n.sz || 'رقعی')) + (it.spiral ? K.t(' • سیمی‌شده (+', ' • Spiral-bound (+') + K.num(K.SPIRAL_PRICE) + K.t(' تومان)', ' Toman)') : '') + '</div>' +
          '</div>' +
          '<div class="cart-item-side">' +
            '<div class="cart-item-price">' + K.price(it.total) + '</div>' +
            '<div class="qty-picker">' +
              '<button type="button" data-act="plus" aria-label="افزایش">+</button>' +
              '<input type="number" value="' + K.esc(it.qty) + '" min="1" max="20" aria-label="تعداد" data-act="qty">' +
              '<button type="button" data-act="minus" aria-label="کاهش">−</button>' +
            '</div>' +
            '<button type="button" class="remove-btn" data-act="remove">' + K.ICON.trash + 'حذف</button>' +
          '</div>' +
        '</div>';
      }).join('');

      var subtotal = items.reduce(function (s, x) { return s + x.total; }, 0);
      var saved = items.reduce(function (s, x) { var n = x.novel; return s + Math.max(0, (n.o - n.p)) * x.qty; }, 0);
      var shipping = subtotal >= K.FREE_SHIP_MIN ? 0 : K.SHIP_COST;
      var total = subtotal + shipping;

      document.getElementById('summaryRows').innerHTML =
        '<div class="summary-row"><span>جمع کتاب‌ها (' + K.faDigits(items.reduce(function (s, x) { return s + x.qty; }, 0)) + ' جلد)</span><span>' + K.price(subtotal) + '</span></div>' +
        (saved > 0 ? '<div class="summary-row discount-line"><span>سود از تخفیف کتاب‌ها</span><span>− ' + K.price(saved) + '</span></div>' : '') +
        '<div class="summary-row"><span>هزینهٔ ارسال</span><span>' + (shipping === 0 ? '<span class="free">رایگان</span>' : K.price(shipping)) + '</span></div>' +
        '<div class="summary-row total"><span>مبلغ قابل پرداخت</span><span>' + K.price(total) + '</span></div>';

      var remain = Math.max(0, K.FREE_SHIP_MIN - subtotal);
      var pct = Math.min(100, Math.round(subtotal / K.FREE_SHIP_MIN * 100));
      document.getElementById('freeShipBox').innerHTML = remain > 0
        ? (K.isEn() ? 'Add <b>' + K.price(remain) + '</b> more to get <b>free shipping</b>.<div class="progress"><i style="width:' + pct + '%"></i></div>' : 'با خرید <b>' + K.price(remain) + '</b> بیشتر، ارسال شما <b>رایگان</b> می‌شود.<div class="progress"><i style="width:' + pct + '%"></i></div>')
        : (K.isEn() ? '<b>Congratulations!</b> Your order ships free. 🎉 <div class="progress"><i style="width:100%"></i></div>' : '<b>تبریک!</b> ارسال سفارش شما رایگان است. 🎉 <div class="progress"><i style="width:100%"></i></div>');
      document.getElementById('payableTotal').textContent = K.price(total);
    }

    document.getElementById('cartItems').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!btn) return;
      var row = btn.closest('.cart-item');
      var key = row.getAttribute('data-key');
      var act = btn.getAttribute('data-act');
      var cur = K.getCart().filter(function (x) { return x.key === key; })[0];
      if (!cur) return;
      if (act === 'plus') K.setCartQty(key, Math.min(20, K.normQty(cur.qty) + 1));
      else if (act === 'minus') K.setCartQty(key, cur.qty - 1);
      else if (act === 'remove') { K.removeCartItem(key); K.toast('از سبد خرید حذف شد', ''); }
      renderCart();
    });
    document.getElementById('cartItems').addEventListener('change', function (e) {
      var inp = e.target;
      if (!inp.matches || !inp.matches('input[data-act="qty"]')) return;
      var key = inp.closest('.cart-item').getAttribute('data-key');
      var v = Math.max(1, Math.min(20, parseInt(K.enDigits(inp.value), 10) || 1));
      K.setCartQty(key, v);
      renderCart();
    });

    function renderWishlist() {
      var ids = K.getWish();
      var items = ids.map(function (id) { return K.getNovel(id); }).filter(Boolean);
      tabCounts();
      if (!items.length) {
        document.getElementById('wishEmpty').classList.remove('hidden');
        document.getElementById('wishGrid').innerHTML = '';
        return;
      }
      document.getElementById('wishEmpty').classList.add('hidden');
      document.getElementById('wishGrid').innerHTML = items.map(K.bookCardHtml).join('');
    }
    document.getElementById('wishGrid').addEventListener('click', function (e) {
      e.stopPropagation();
      var add = e.target.closest ? e.target.closest('.add-btn') : null;
      if (add) {
        e.preventDefault();
        var ok = K.addToCart(add.getAttribute('data-id'), { qty: 1 });
        if (ok) K.toast('به سبد خرید اضافه شد', 'ok'); else K.toast('این کتاب فعلاً موجود نیست', 'err');
        return;
      }
      var wish = e.target.closest ? e.target.closest('.wish-btn') : null;
      if (wish) {
        e.preventDefault();
        K.toggleWish(wish.getAttribute('data-id'));
        K.toast('از علاقه‌مندی‌ها حذف شد', '');
        renderWishlist();
      }
    });

    function setError(fieldId, errId, show) {
      var f = document.getElementById(fieldId);
      var e = document.getElementById(errId);
      if (f) f.classList.toggle('invalid', show);
      if (e) e.classList.toggle('show', show);
    }
    function faDateToday() {
      try { return new Intl.DateTimeFormat(K.isEn() ? 'en-US' : 'fa-IR', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()); }
      catch (e) { return K.t('امروز', 'Today'); }
    }
    function faTimeNow() {
      try { return new Intl.DateTimeFormat(K.isEn() ? 'en-US' : 'fa-IR', { hour: '2-digit', minute: '2-digit' }).format(new Date()); }
      catch (e) { return ''; }
    }

    document.getElementById('checkoutForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var items = K.cartDetails();
      if (!items.length) { K.toast('سبد خرید شما خالی است', 'err'); return; }

      var name = document.getElementById('fldName').value.trim();
      var phone = K.enDigits(document.getElementById('fldPhone').value).replace(/\D/g, '');
      var city = document.getElementById('fldCity').value.trim();
      var address = document.getElementById('fldAddress').value.trim();
      var postal = K.enDigits(document.getElementById('fldPostal').value).replace(/\D/g, '');
      var payEl = document.querySelector('input[name="pay"]:checked');
      var pay = payEl ? payEl.value : 'پرداخت آنلاین';
      var note = document.getElementById('fldNote').value.trim();

      var okName = name.length >= 3;
      var okPhone = /^09\d{9}$/.test(phone);
      var okCity = city.length >= 2;
      var okAddress = address.length >= 10;
      setError('fldName', 'errName', !okName);
      setError('fldPhone', 'errPhone', !okPhone);
      setError('fldCity', 'errCity', !okCity);
      setError('fldAddress', 'errAddress', !okAddress);
      document.getElementById('fldPhone').value = phone;

      if (!okName || !okPhone || !okCity || !okAddress) {
        K.toast('لطفاً خطاهای فرم را برطرف کنید', 'err');
        var firstInvalid = document.querySelector('.input.invalid, textarea.invalid');
        if (firstInvalid) firstInvalid.focus();
        return;
      }

      var subtotal = items.reduce(function (s, x) { return s + x.total; }, 0);
      var saved = items.reduce(function (s, x) { return s + Math.max(0, (x.novel.o - x.novel.p)) * x.qty; }, 0);
      var shipping = subtotal >= K.FREE_SHIP_MIN ? 0 : K.SHIP_COST;
      var total = subtotal + shipping;
      var code = K.nextOrderCode();
      var order = {
        id: code, code: code,
        name: name, phone: phone, city: city, address: address, postal: postal,
        pay: pay, note: note,
        items: items.map(function (x) {
          return { id: x.novel.id, t: x.novel.t, a: x.novel.a, i: x.novel.i, qty: x.qty, price: x.unit, size: x.size, spiral: x.spiral };
        }),
        count: items.reduce(function (s, x) { return s + x.qty; }, 0),
        subtotal: subtotal, discount: saved, shipping: shipping, total: total,
        status: 'جدید', tracking: '',
        date: faDateToday(), time: faTimeNow(), createdAt: Date.now()
      };
      K.addOrder(order);
      K.clearCart();
      renderConfirm(order);
    });

    function renderConfirm(o) {
      confirmView.classList.remove('hidden');
      cartTab.classList.add('hidden');
      wishTab.classList.add('hidden');
      document.getElementById('cartTabs').classList.add('hidden');
      document.getElementById('cartTitle').textContent = K.t('سفارش ثبت شد', 'Order Placed');
      document.getElementById('cartDesc').textContent = K.t('از خرید شما سپاسگزاریم؛ جزئیات سفارش در ادامه آمده است', 'Thank you for your purchase! Your order details are below.');
      var itemsHtml = o.items.map(function (it) {
        return '<div><span>' + K.esc(it.t) + ' × ' + K.faDigits(it.qty) + '</span><b>' + K.price(it.price * it.qty) + '</b></div>';
      }).join('');
      confirmView.innerHTML =
        '<div class="order-confirm">' +
          '<div class="confirm-check">' + K.ICON.check + '</div>' +
          '<h2>سفارش شما با موفقیت ثبت شد!</h2>' +
          '<p>کد سفارش خود را نگه دارید تا بتوانید سفارش را پیگیری کنید.</p>' +
          '<div class="order-code">' + K.esc(o.code) + '</div>' +
          '<div class="confirm-details">' +
            '<div><span>نام گیرنده</span><b>' + K.esc(o.name) + '</b></div>' +
            '<div><span>شماره موبایل</span><b class="en">' + K.esc(o.phone) + '</b></div>' +
            '<div><span>شهر و نشانی</span><b>' + K.esc(o.city) + ' — ' + K.esc(o.address) + '</b></div>' +
            '<div><span>روش پرداخت</span><b>' + K.esc(o.pay) + '</b></div>' +
            itemsHtml +
            '<div><span>هزینهٔ ارسال</span><b>' + (o.shipping === 0 ? 'رایگان' : K.price(o.shipping)) + '</b></div>' +
            '<div style="border-top:1px dashed var(--line);padding-top:6px;margin-top:4px"><span>مبلغ کل</span><b>' + K.price(o.total) + '</b></div>' +
          '</div>' +
          '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' +
            '<a class="btn btn-primary" href="' + K.href('shop') + '">ادامهٔ خرید</a>' +
            '<a class="btn btn-ghost" href="' + K.href('home') + '">بازگشت به صفحه اصلی</a>' +
          '</div>' +
          '<p style="font-size:11.5px;margin-top:14px">در صورت انتخاب کارت‌به‌کارت، همکاران ما برای هماهنگی پرداخت با شما تماس می‌گیرند.</p>' +
        '</div>';
      window.scrollTo(0, 0);
      tabCounts();
    }

    document.getElementById('goCheckoutBtn').addEventListener('click', function () {
      var panel = document.getElementById('checkoutPanel');
      if (panel) {
        try { panel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { panel.scrollIntoView(); }
      }
      setTimeout(function () { var f = document.getElementById('fldName'); if (f) f.focus({ preventScroll: true }); }, 400);
    });

    renderCart();
    showView();
  };

  /* ============================================================
     BLOG
     ============================================================ */
  window.KBViews.blog = function (root, params) {
    K.mountChrome('blog');
    params = params || {};
    root.innerHTML =
      '<div class="container">' +
        '<nav class="breadcrumb" aria-label="مسیر صفحه" id="blogBreadcrumb"><a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span><span class="current">مجلهٔ کوکوبوک</span></nav>' +
        '<div id="blogRoot"></div>' +
      '</div>';
    var blogRoot = document.getElementById('blogRoot');
    var relatedMap = {
      'booktok-guide': { cat: 'romance', label: 'رمان‌های عاشقانه و ترند' },
      'fantasy-worlds': { cat: 'fantasy', label: 'رمان‌های فانتزی' },
      'freida-mcfadden': { q: 'Freida McFadden', label: 'کتاب‌های فریدا مک‌فادن' },
      'sci-fi-starters': { cat: 'scifi', label: 'رمان‌های علمی‌تخیلی' },
      'classics-never-age': { cat: 'classic', label: 'رمان‌های کلاسیک و ادبی' },
      'how-to-buy-english-novels': { cat: 'trend', label: 'رمان‌های پرفروش' }
    };

    function postCard(p) {
      return '<a class="blog-card" href="' + K.href('blog', { post: p.id }) + '">' +
        '<div class="blog-cover" style="background:linear-gradient(135deg,' + K.safeGrad(p.grad) + ')">' +
          '<span class="cat">' + K.esc(p.cat) + '</span>' +
          '<strong lang="fa" dir="rtl">' + K.esc(p.title) + '</strong>' +
        '</div>' +
        '<div class="blog-card-body">' +
          '<p lang="fa" dir="rtl">' + K.esc(p.excerpt) + '</p>' +
          '<div class="blog-meta"><span>' + K.esc(K.tr(p.date || '')) + ' • ' + K.esc(K.tr(p.readTime || '')) + '</span><span class="blog-more">خواندن مقاله ‹</span></div>' +
        '</div>' +
      '</a>';
    }

    function sideBox(posts, currentId) {
      var links = posts.map(function (p, i) {
        return '<a class="side-link' + (p.id === currentId ? ' active' : '') + '" href="' + K.href('blog', { post: p.id }) + '"><span class="num">' + K.faDigits(i + 1) + '</span><span lang="fa" dir="rtl">' + K.esc(p.title) + '</span></a>';
      }).join('');
      return '<aside class="blog-side">' +
        '<div class="panel"><h2 class="panel-title">' + K.ICON.book + 'مقالات مجله</h2><div class="side-links">' + links + '</div></div>' +
        '<div class="panel"><h2 class="panel-title">' + K.ICON.search + 'فروشگاه رمان‌ها</h2>' +
          '<p style="font-size:12px;color:var(--muted);margin-bottom:10px">بیش از ۱۴۰۰ رمان انگلیسی اصل با کاور واقعی و تخفیف ویژه منتظر شماست.</p>' +
          '<a class="btn btn-primary btn-block" href="' + K.href('shop') + '">ورود به فروشگاه</a></div>' +
      '</aside>';
    }

    function renderList(posts) {
      document.title = 'مجلهٔ کوکوبوک | معرفی و راهنمای رمان‌های انگلیسی';
      document.getElementById('blogBreadcrumb').innerHTML = '<a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span><span class="current">مجلهٔ کوکوبوک</span>';
      blogRoot.innerHTML =
        '<div class="page-head"><div><h1 class="page-title">مجلهٔ کوکوبوک</h1><p class="page-desc">راهنمای خرید، معرفی ژانرها و نقد و بررسی رمان‌های محبوب انگلیسی</p></div></div>' +
        '<div class="blog-page-layout">' +
          '<div class="blog-list">' + posts.map(postCard).join('') + '</div>' +
          '<aside class="blog-side">' +
            '<div class="panel"><h2 class="panel-title">' + K.ICON.book + 'تازه‌ترین مقالات</h2><div class="side-links">' +
              posts.slice(0, 6).map(function (p, i) {
                return '<a class="side-link" href="' + K.href('blog', { post: p.id }) + '"><span class="num">' + K.faDigits(i + 1) + '</span><span lang="fa" dir="rtl">' + K.esc(p.title) + '</span></a>';
              }).join('') +
            '</div></div>' +
            '<div class="panel"><h2 class="panel-title">' + K.ICON.cart + 'خرید رمان انگلیسی</h2>' +
              '<p style="font-size:12px;color:var(--muted);margin-bottom:10px">از فانتزی و عاشقانه تا معمایی و کلاسیک؛ کتاب بعدی‌تان را در کوکوبوک پیدا کنید.</p>' +
              '<a class="btn btn-primary btn-block" href="' + K.href('shop') + '">مشاهدهٔ همهٔ رمان‌ها</a></div>' +
          '</aside>' +
        '</div>';
    }

    function renderArticle(p, posts) {
      document.title = p.title + K.t(' | مجلهٔ کوکوبوک', ' | Kokobook Journal');
      document.getElementById('blogBreadcrumb').innerHTML = '<a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span><a href="' + K.href('blog') + '">مجلهٔ کوکوبوک</a><span>›</span><span class="current">' + K.esc(p.title) + '</span>';
      var body = (p.body || []).map(function (par) { return '<p>' + K.esc(par) + '</p>'; }).join('');
      var rel = relatedMap[p.id] || { cat: 'trend', label: 'رمان‌های پیشنهادی' };
      var relBooks = K.queryCatalog({ cat: rel.cat || '', q: rel.q || '', sort: 'bestseller' }).slice(0, 4);
      blogRoot.innerHTML =
        '<div class="blog-page-layout" style="margin-top:4px">' +
          '<article class="article">' +
            '<div class="article-cover" style="background:linear-gradient(135deg,' + K.safeGrad(p.grad) + ')"><span class="cat">' + K.esc(p.cat) + '</span><h1 lang="fa" dir="rtl">' + K.esc(p.title) + '</h1></div>' +
            '<div class="article-meta">' +
              '<span>' + K.ICON.clock + K.esc(p.date || '') + '</span>' +
              '<span>' + K.ICON.book + K.t('زمان مطالعه: ', 'Reading time: ') + K.esc(K.tr(p.readTime || '۵ دقیقه')) + '</span>' +
              '<span>' + K.ICON.users + 'تیم تحریریهٔ کوکوبوک</span>' +
            '</div>' +
            '<div class="article-body" lang="fa" dir="rtl">' + body + '</div>' +
            '<div class="article-cta"><p>💡 می‌خواهید همین حالا کتاب‌های این مقاله را ببینید؟</p><a class="btn btn-primary btn-sm" href="' + K.href('shop') + '">رفتن به فروشگاه رمان‌ها</a></div>' +
            (relBooks.length ?
              '<div class="product-section" style="margin-top:24px">' +
                '<div class="section-head" style="margin-bottom:10px"><div><h2 class="section-title" style="font-size:17px">' + K.esc(rel.label) + '</h2></div>' +
                '<a class="link-more" href="' + K.href('shop', rel.cat ? { cat: rel.cat } : { q: rel.q || '' }) + '">مشاهدهٔ همه <span>‹</span></a></div>' +
                '<div class="book-grid" id="articleBooks">' + relBooks.map(K.bookCardHtml).join('') + '</div>' +
              '</div>' : '') +
            '<div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap">' +
              '<a class="btn btn-ghost" href="' + K.href('blog') + '">‹ بازگشت به مجله</a>' +
              '<a class="btn btn-soft" href="' + K.href('home') + '">صفحه اصلی</a>' +
            '</div>' +
          '</article>' +
          sideBox(posts, p.id) +
        '</div>';
      var grid = document.getElementById('articleBooks');
      if (grid) K.wireBookButtons(grid);
    }

    var posts = K.blogPosts();
    var pid = params.post;
    var post = pid ? posts.filter(function (p) { return p.id === pid; })[0] : null;
    if (pid && post) renderArticle(post, posts);
    else renderList(posts);
  };

  /* ============================================================
     AUTH — ورود / ثبت‌نام / حساب کاربری من
     ============================================================ */
  window.KBViews.auth = function (root, params) {
    K.mountChrome('auth');
    params = params || {};
    var activeTab = params.tab === 'register' ? 'register' : 'login';

    root.innerHTML = '<div class="container auth-page" id="authPage"></div>';
    var page = document.getElementById('authPage');

    function faDate(ts) {
      try {
        var d = new Date(ts || Date.now());
        return d.toLocaleDateString('fa-IR');
      } catch (e) { return ''; }
    }
    function showErr(el, msg) {
      if (!el) return;
      el.textContent = msg;
      el.classList.add('show');
    }
    function hideErr(el) { if (el) el.classList.remove('show'); }
    function wireEye(btn, input) {
      if (!btn || !input) return;
      btn.innerHTML = K.ICON.eye;
      btn.addEventListener('click', function () {
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.innerHTML = show ? K.ICON.eyeOff : K.ICON.eye;
        btn.setAttribute('aria-label', show ? 'پنهان کردن رمز' : 'نمایش رمز عبور');
      });
    }
    function userOrders(user) {
      var phone = '';
      var email = '';
      if (user.phone) phone = K.normPhone(user.phone);
      if (user.email) email = String(user.email).toLowerCase();
      if (user.id) {
        if (String(user.id).indexOf('@') !== -1) { if (!email) email = String(user.id).toLowerCase(); }
        else if (!phone) phone = K.normPhone(user.id);
      }
      return K.getOrders().filter(function (o) {
        if (!o) return false;
        if (phone && K.normPhone(o.phone || '') === phone) return true;
        if (email && o.email && String(o.email).toLowerCase() === email) return true;
        return false;
      });
    }
    function statusClass(s) {
      if (s === 'تحویل شده') return 'st-done';
      if (s === 'لغو شده') return 'st-cancel';
      if (s === 'ارسال شده') return 'st-sent';
      return 'st-open';
    }

    function render() {
      if (K.adminHasSession()) { renderAdminAccount(); return; }
      var u = K.currentUser();
      if (u) { renderAccount(u); return; }
      renderForms();
    }

    /* ---------- forms (login / register) ---------- */
    function renderForms() {
      page.innerHTML =
        '<nav class="breadcrumb" aria-label="مسیر صفحه"><a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span><span class="current">ورود و ثبت‌نام</span></nav>' +
        '<div class="auth-wrap">' +
          '<div class="auth-card">' +
            '<div class="auth-head">' +
              '<img src="assets/logo.webp" alt="کوکوبوک" class="auth-logo" width="60" height="60" decoding="async">' +
              '<h1 class="auth-title">حساب کاربری کوکوبوک</h1>' +
              '<p class="auth-sub">وارد شوید یا در چند ثانیه ثبت‌نام کنید</p>' +
            '</div>' +
            '<div class="auth-tabs" role="tablist">' +
              '<button type="button" class="auth-tab" data-tab="login" role="tab">ورود</button>' +
              '<button type="button" class="auth-tab" data-tab="register" role="tab">ثبت‌نام</button>' +
            '</div>' +
            '<form id="authLoginForm" class="login-form auth-form" novalidate autocomplete="on">' +
              '<div class="login-field"><label for="authLoginWho">شماره موبایل، ایمیل یا نام کاربری</label>' +
                '<div class="login-input-wrap"><input id="authLoginWho" name="username" type="text" autocomplete="username" placeholder="مثلاً 09121234567 یا name@mail.com" spellcheck="false" autocapitalize="off"></div></div>' +
              '<div class="login-field"><label for="authLoginPass">رمز عبور</label>' +
                '<div class="login-input-wrap"><input id="authLoginPass" name="password" type="password" autocomplete="current-password" placeholder="رمز عبور"><button type="button" class="eye-btn" id="authLoginEye" aria-label="نمایش رمز عبور"></button></div></div>' +
              '<div class="login-row"><label><input type="checkbox" id="authLoginRemember"> مرا به خاطر بسپار</label></div>' +
              '<div class="login-error" id="authLoginError"></div>' +
              '<button type="submit" class="btn btn-primary btn-block btn-lg" id="authLoginBtn">ورود به حساب کاربری</button>' +
              '<p class="auth-switch">حساب ندارید؟ <button type="button" class="auth-link" data-goto-tab="register">ثبت‌نام کنید</button></p>' +
            '</form>' +
            '<form id="authRegisterForm" class="login-form auth-form hidden" novalidate autocomplete="on">' +
              '<div class="login-field"><label for="authRegName">نام و نام خانوادگی</label>' +
                '<div class="login-input-wrap"><input id="authRegName" name="name" type="text" class="rtl-input" autocomplete="name" placeholder="مثلاً علیرضا محمدی"></div></div>' +
              '<div class="login-field"><label for="authRegWho">شماره موبایل یا ایمیل</label>' +
                '<div class="login-input-wrap"><input id="authRegWho" name="username" type="text" autocomplete="username" placeholder="09121234567 یا name@mail.com" spellcheck="false" autocapitalize="off"></div></div>' +
              '<div class="login-field"><label for="authRegPass">رمز عبور</label>' +
                '<div class="login-input-wrap"><input id="authRegPass" name="new-password" type="password" autocomplete="new-password" placeholder="حداقل ۴ کاراکتر"><button type="button" class="eye-btn" id="authRegEye1" aria-label="نمایش رمز عبور"></button></div></div>' +
              '<div class="login-field"><label for="authRegPass2">تکرار رمز عبور</label>' +
                '<div class="login-input-wrap"><input id="authRegPass2" name="confirm-password" type="password" autocomplete="new-password" placeholder="رمز عبور را دوباره وارد کنید"><button type="button" class="eye-btn" id="authRegEye2" aria-label="نمایش رمز عبور"></button></div></div>' +
              '<div class="login-error" id="authRegError"></div>' +
              '<button type="submit" class="btn btn-primary btn-block btn-lg" id="authRegBtn">ساخت حساب کاربری</button>' +
              '<p class="auth-switch">قبلاً ثبت‌نام کرده‌اید؟ <button type="button" class="auth-link" data-goto-tab="login">وارد شوید</button></p>' +
            '</form>' +
          '</div>' +
        '</div>';

      var loginForm = document.getElementById('authLoginForm');
      var regForm = document.getElementById('authRegisterForm');
      var tabs = page.querySelectorAll('.auth-tab');

      function setTab(tab) {
        activeTab = tab === 'register' ? 'register' : 'login';
        tabs.forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === activeTab); });
        loginForm.classList.toggle('hidden', activeTab !== 'login');
        regForm.classList.toggle('hidden', activeTab !== 'register');
      }
      tabs.forEach(function (t) {
        t.addEventListener('click', function () { setTab(t.getAttribute('data-tab')); });
      });
      page.querySelectorAll('.auth-link[data-goto-tab]').forEach(function (b) {
        b.addEventListener('click', function () { setTab(b.getAttribute('data-goto-tab')); });
      });
      setTab(activeTab);

      var loginWho = document.getElementById('authLoginWho');
      var loginPass = document.getElementById('authLoginPass');
      var loginRemember = document.getElementById('authLoginRemember');
      var loginError = document.getElementById('authLoginError');
      var loginBtn = document.getElementById('authLoginBtn');
      wireEye(document.getElementById('authLoginEye'), loginPass);

      /* ---------- LOGIN ---------- */
      loginForm.addEventListener('submit', function (e) {
        e.preventDefault();
        hideErr(loginError);
        var who = loginWho.value.trim();
        var pass = loginPass.value;
        if (!who || !pass) {
          showErr(loginError, 'نام کاربری و رمز عبور را وارد کنید.');
          return;
        }
        loginBtn.disabled = true;
        loginBtn.textContent = 'در حال بررسی…';
        Promise.all([K.sha256Hex(who), K.sha256Hex(pass)]).then(function (hashes) {
          var auth = K.getAdminAuth();
          /* ۱) اول بررسی حساب مدیر */
          if (hashes[0] === auth.u && hashes[1] === auth.p) {
            K.userEndSession();
            K.adminStartSession(!!loginRemember.checked);
            K.toast('خوش آمدید! در حال ورود به پنل…', 'ok');
            K.go('admin', {}, { replace: true });
            return;
          }
          loginBtn.disabled = false;
          loginBtn.textContent = 'ورود به حساب کاربری';
          /* ۲) سپس کاربران ثبت‌نام‌شده */
          var user = K.findUserByWho(who);
          if (user && user.pass === hashes[1]) {
            K.userStartSession(user.id, !!loginRemember.checked);
            K.toast('خوش آمدید ' + (user.name || '') + ' 🌟', 'ok');
            render();
            return;
          }
          showErr(loginError, 'نام کاربری یا رمز عبور اشتباه است');
          loginPass.value = '';
          loginPass.focus();
        });
      });

      /* ---------- REGISTER ---------- */
      var regName = document.getElementById('authRegName');
      var regWho = document.getElementById('authRegWho');
      var regPass = document.getElementById('authRegPass');
      var regPass2 = document.getElementById('authRegPass2');
      var regError = document.getElementById('authRegError');
      var regBtn = document.getElementById('authRegBtn');
      wireEye(document.getElementById('authRegEye1'), regPass);
      wireEye(document.getElementById('authRegEye2'), regPass2);

      regForm.addEventListener('submit', function (e) {
        e.preventDefault();
        hideErr(regError);
        var name = regName.value.trim().replace(/\s+/g, ' ');
        var rawWho = regWho.value.trim();
        var p1 = regPass.value;
        var p2 = regPass2.value;
        var ident = '';
        var isEmail = rawWho.indexOf('@') !== -1;
        if (name.length < 2) { showErr(regError, 'نام و نام خانوادگی را کامل وارد کنید.'); regName.focus(); return; }
        if (!rawWho) { showErr(regError, 'شماره موبایل یا ایمیل را وارد کنید.'); regWho.focus(); return; }
        if (isEmail) {
          ident = rawWho.toLowerCase();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ident)) { showErr(regError, 'ایمیل واردشده معتبر نیست.'); regWho.focus(); return; }
        } else {
          ident = K.normPhone(rawWho);
          if (!/^09\d{9}$/.test(ident)) { showErr(regError, 'شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود (یا یک ایمیل معتبر وارد کنید).'); regWho.focus(); return; }
        }
        if (p1.length < 4) { showErr(regError, 'رمز عبور باید حداقل ۴ کاراکتر باشد.'); regPass.focus(); return; }
        if (p1 !== p2) { showErr(regError, 'رمز عبور و تکرار آن یکسان نیستند.'); regPass2.focus(); return; }
        if (rawWho.toLowerCase() === 'admin' || ident === 'admin') {
          showErr(regError, 'این نام کاربری قابل ثبت نیست؛ لطفاً شماره موبایل یا ایمیل خود را وارد کنید.');
          return;
        }
        regBtn.disabled = true;
        regBtn.textContent = 'در حال ساخت حساب…';
        Promise.all([K.sha256Hex(rawWho), K.sha256Hex(ident), K.sha256Hex(p1)]).then(function (h) {
          regBtn.disabled = false;
          regBtn.textContent = 'ساخت حساب کاربری';
          var auth = K.getAdminAuth();
          if (h[0] === auth.u || h[1] === auth.u) {
            showErr(regError, 'این نام کاربری قابل ثبت نیست؛ لطفاً شماره موبایل یا ایمیل خود را وارد کنید.');
            return;
          }
          if (K.findUserByWho(ident) || (rawWho !== ident && K.findUserByWho(rawWho))) {
            showErr(regError, 'این شماره موبایل یا ایمیل قبلاً ثبت‌نام کرده است. از تب «ورود» وارد شوید.');
            return;
          }
          var user = {
            id: ident,
            name: name,
            phone: /^09\d{9}$/.test(ident) ? ident : '',
            email: isEmail ? ident : '',
            pass: h[2],
            createdAt: Date.now()
          };
          var list = K.getUsers();
          list.push(user);
          K.saveUsers(list);
          K.userStartSession(user.id, true);
          K.toast('حساب شما ساخته شد؛ خوش آمدید ' + name + ' 🌟', 'ok');
          render();
        });
      });
    }

    /* ---------- account view (normal user) ---------- */
    function renderAccount(user) {
      var orders = userOrders(user);
      var initial = String(user.name || K.t('ک', 'U')).trim().charAt(0) || K.t('ک', 'U');
      var identShow = user.phone || user.email || user.id || '';
      var ordersHtml = '';
      if (!orders.length) {
        ordersHtml =
          '<div class="empty-state" style="box-shadow:none;padding:26px 14px">' +
            '<div class="emoji">📦</div>' +
            '<h3>هنوز سفارشی ندارید</h3>' +
            '<p>سفارش‌هایی که با شماره موبایل یا ایمیل حساب شما ثبت شوند، همین‌جا نمایش داده می‌شوند.</p>' +
            '<a class="btn btn-primary" href="' + K.href('shop') + '">رفتن به فروشگاه رمان‌ها</a>' +
          '</div>';
      } else {
        ordersHtml = orders.map(function (o) {
          var items = (o.items || []).map(function (it) {
            return '<span class="ao-item">' + K.esc(it.t) + ' × ' + K.faDigits(it.qty) + '</span>';
          }).join('');
          return '' +
            '<div class="account-order">' +
              '<div class="account-order-head">' +
                '<b class="en">' + K.esc(o.id || o.code || '') + '</b>' +
                '<span class="order-status ' + statusClass(o.status) + '">' + K.esc(o.status || '') + '</span>' +
                '<span class="account-order-date">' + K.esc((o.date || '') + (o.time ? ' — ' + o.time : '')) + '</span>' +
              '</div>' +
              '<div class="account-order-items">' + items + '</div>' +
              '<div class="account-order-foot">' +
                '<span>مبلغ کل: <b>' + K.price(o.total || 0) + '</b></span>' +
                (o.tracking ? '<span>کد رهگیری: <b class="en">' + K.esc(o.tracking) + '</b></span>' : '') +
              '</div>' +
            '</div>';
        }).join('');
      }
      page.innerHTML =
        '<nav class="breadcrumb" aria-label="مسیر صفحه"><a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span><span class="current">حساب کاربری من</span></nav>' +
        '<div class="account-wrap">' +
          '<section class="panel account-card">' +
            '<div class="account-head">' +
              '<span class="account-avatar">' + K.esc(initial) + '</span>' +
              '<div><h1 class="account-title">حساب کاربری من</h1><p class="account-hello">خوش آمدید، ' + K.esc(user.name || '') + '</p></div>' +
            '</div>' +
            '<div class="account-rows">' +
              '<div><span>نام و نام خانوادگی</span><b>' + K.esc(user.name || '') + '</b></div>' +
              '<div><span>' + (user.email && !user.phone ? 'ایمیل' : 'شماره موبایل') + '</span><b class="en">' + K.esc(identShow) + '</b></div>' +
              '<div><span>تاریخ عضویت</span><b>' + K.esc(faDate(user.createdAt)) + '</b></div>' +
            '</div>' +
            '<div class="account-actions">' +
              '<a class="btn btn-soft" href="' + K.href('shop') + '">ادامهٔ خرید</a>' +
              '<button type="button" class="btn btn-danger" id="authLogoutBtn">' + K.ICON.logout + 'خروج از حساب</button>' +
            '</div>' +
          '</section>' +
          '<section class="panel account-orders">' +
            '<h2 class="panel-title">سفارش‌های من</h2>' +
            ordersHtml +
          '</section>' +
        '</div>';
      var outBtn = document.getElementById('authLogoutBtn');
      if (outBtn) outBtn.addEventListener('click', function () {
        K.userEndSession();
        K.refreshChrome();
        K.toast('از حساب کاربری خارج شدید', '');
        render();
      });
      K.refreshChrome();
      window.scrollTo(0, 0);
    }

    /* ---------- account view (admin) ---------- */
    function renderAdminAccount() {
      page.innerHTML =
        '<nav class="breadcrumb" aria-label="مسیر صفحه"><a href="' + K.href('home') + '">صفحه اصلی</a><span>›</span><span class="current">حساب من</span></nav>' +
        '<div class="account-wrap">' +
          '<section class="panel account-card">' +
            '<div class="account-head">' +
              '<span class="account-avatar">م</span>' +
              '<div><h1 class="account-title">حساب من</h1><p class="account-hello">شما با حساب مدیر فروشگاه وارد شده‌اید</p></div>' +
            '</div>' +
            '<div class="account-actions">' +
              '<a class="btn btn-primary" href="' + K.href('admin') + '">رفتن به پنل مدیریت</a>' +
              '<button type="button" class="btn btn-danger" id="authLogoutBtn">' + K.ICON.logout + 'خروج از حساب</button>' +
            '</div>' +
          '</section>' +
        '</div>';
      var outBtn = document.getElementById('authLogoutBtn');
      if (outBtn) outBtn.addEventListener('click', function () {
        K.adminEndSession();
        K.refreshChrome();
        K.toast('از حساب خارج شدید', '');
        render();
      });
      K.refreshChrome();
      window.scrollTo(0, 0);
    }

    render();
  };
})();
