/* ============================================================
   کوکوبوک — ویو پنل مدیریت (ورود امن + داشبورد + CMS + CRM + تنظیمات)
   فقط بعد از احراز هویت، پوسته و داده‌های پنل رندر می‌شود.
   ============================================================ */
(function () {
  'use strict';
  var K = window.KB;
  window.KBViews = window.KBViews || {};

  /* panel state kept at module scope so a language switch (re-render) stays on the same tab/filters */
  var currentTab = 'dashboard';
  var cms = { page: 1, q: '', cat: 'all' };
  var orderState = { status: 'all' };
  var custQuery = '';

  window.KBViews.admin = function (root, params) {
    /* گیت ورود: بدون نشست فعال مدیر، مستقیم به صفحهٔ ورود/ثبت‌نام هدایت می‌شود */
    if (!K.adminHasSession()) {
      if (root) root.innerHTML = '';
      K.go('auth', {}, { replace: true });
      return;
    }
    /* language toggle inside the admin panel (login screen + sidebar) */
    if (root) root.addEventListener('click', function (ev) {
      var lb = ev.target && ev.target.closest ? ev.target.closest('.lang-toggle') : null;
      if (lb) { ev.preventDefault(); K.toggleLang(); }
    });
    /* پنل مدیریت هدر/فوتر فروشگاه را نشان نمی‌دهد */
    var hdr = document.getElementById('site-header');
    if (hdr) { hdr.style.display = 'none'; hdr.innerHTML = ''; }
    var ftr = document.getElementById('site-footer');
    if (ftr) { ftr.style.display = 'none'; ftr.innerHTML = ''; }

    root.innerHTML =
      '<div id="loginScreen" class="admin-login-screen">' +
        '<div class="login-card">' +
          '<div class="admin-lang">' + K.langToggleHtml('langToggleAdmin') + '</div>' +
          '<div class="login-logo"><img src="assets/logo.webp" alt="کوکوبوک" width="64" height="64" decoding="async"><strong>پنل مدیریت کوکوبوک</strong><span>ورود اختصاصی مدیر فروشگاه</span></div>' +
          '<form class="login-form" id="loginForm" novalidate autocomplete="on">' +
            '<div class="login-field"><label for="loginUser">نام کاربری</label><div class="login-input-wrap"><input id="loginUser" name="username" type="text" autocomplete="username" placeholder="username" spellcheck="false" autocapitalize="off"></div></div>' +
            '<div class="login-field"><label for="loginPass">رمز عبور</label><div class="login-input-wrap"><input id="loginPass" name="password" type="password" autocomplete="current-password" placeholder="password"><button type="button" class="eye-btn" id="eyeBtn" aria-label="نمایش رمز عبور"></button></div></div>' +
            '<div class="login-error" id="loginError">نام کاربری یا رمز عبور اشتباه است. دوباره تلاش کنید.</div>' +
            '<div class="login-row"><label><input type="checkbox" id="rememberChk"> مرا به خاطر بسپار</label><span id="loginStatus"></span></div>' +
            '<button type="submit" class="btn btn-primary btn-block btn-lg" id="loginBtn">ورود به پنل مدیریت</button>' +
          '</form>' +
          '<div class="login-note">🔐 <b>یادداشت امنیتی:</b> این پنل روی فروشگاه استاتیک (بدون سرور) اجرا می‌شود؛ بنابراین ورود فقط از رابط کاربری محافظت می‌کند و جای احراز هویت سمت سرور را نمی‌گیرد. برای راه‌اندازی واقعی روی اینترنت، حتماً احراز هویت سمت سرور اضافه کنید.</div>' +
          '<a class="login-back" href="' + K.href('home') + '">‹ بازگشت به فروشگاه کوکوبوک</a>' +
        '</div>' +
      '</div>' +
      '<div id="adminShell" class="admin-shell hidden"></div>' +
      '<div id="adminModalRoot"></div>';

    var loginScreen = document.getElementById('loginScreen');
    var adminShell = document.getElementById('adminShell');
    var loginUser = document.getElementById('loginUser');
    var loginPass = document.getElementById('loginPass');
    var loginError = document.getElementById('loginError');
    var rememberChk = document.getElementById('rememberChk');
    var loginBtn = document.getElementById('loginBtn');
    var eyeBtn = document.getElementById('eyeBtn');
    var modalRoot = document.getElementById('adminModalRoot');

    var SS_SESSION = 'kb_admin_session';
    var LS_REMEMBER = 'kb_admin_remember';

    /* ---------- auth helpers (مشترک با صفحهٔ ورود/ثبت‌نام) ---------- */
    function hasSession() { return K.adminHasSession(); }
    function startSession(remember) { K.adminStartSession(remember); }
    function endSession() { K.adminEndSession(); }

    eyeBtn.innerHTML = K.ICON.eye;
    eyeBtn.addEventListener('click', function () {
      var show = loginPass.type === 'password';
      loginPass.type = show ? 'text' : 'password';
      eyeBtn.innerHTML = show ? K.ICON.eyeOff : K.ICON.eye;
      eyeBtn.setAttribute('aria-label', show ? 'پنهان کردن رمز' : 'نمایش رمز عبور');
    });

    document.getElementById('loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      loginError.classList.remove('show');
      var u = loginUser.value.trim();
      var p = loginPass.value;
      if (!u || !p) {
        loginError.textContent = 'نام کاربری و رمز عبور را وارد کنید.';
        loginError.classList.add('show');
        return;
      }
      loginBtn.disabled = true;
      loginBtn.textContent = 'در حال بررسی…';
      Promise.all([K.sha256Hex(u), K.sha256Hex(p)]).then(function (hashes) {
        var auth = K.getAdminAuth();
        var ok = hashes[0] === auth.u && hashes[1] === auth.p;
        loginBtn.disabled = false;
        loginBtn.textContent = 'ورود به پنل مدیریت';
        if (ok) {
          loginPass.value = '';
          startSession(rememberChk.checked);
          enterAdmin();
        } else {
          loginError.textContent = 'نام کاربری یا رمز عبور اشتباه است. دوباره تلاش کنید.';
          loginError.classList.add('show');
          loginPass.value = '';
          loginPass.focus();
        }
      });
    });

    function showLogin() {
      adminShell.classList.add('hidden');
      adminShell.innerHTML = '';
      loginScreen.classList.remove('hidden');
      document.title = 'ورود به پنل مدیریت | کوکوبوک';
      setTimeout(function () { loginUser.focus(); }, 60);
    }

    /* ============================================================
       ADMIN SHELL
       ============================================================ */
    var TABS = [
      { id: 'dashboard', label: 'داشبورد آمار', icon: 'chart' },
      { id: 'products', label: 'مدیریت رمان‌ها', icon: 'book' },
      { id: 'orders', label: 'مدیریت سفارش‌ها', icon: 'box' },
      { id: 'customers', label: 'باشگاه مشتریان', icon: 'users' },
      { id: 'slides', label: 'مدیریت اسلایدرها', icon: 'slide' },
      { id: 'blog', label: 'مدیریت وبلاگ', icon: 'edit' },
      { id: 'backup', label: 'خروجی پشتیبان', icon: 'download' },
      { id: 'settings', label: 'تنظیمات مدیریت', icon: 'gear' }
    ];
    var TAB_TITLES = {};
    TABS.forEach(function (t) { TAB_TITLES[t.id] = t.label; });
    /* currentTab / cms / orderState / custQuery live at module scope (see top of this file) */

    function shellHtml() {
      var tabs = TABS.map(function (t) {
        return '<button type="button" class="admin-tab" data-tab="' + t.id + '">' + K.ICON[t.icon] + '<span>' + t.label + '</span></button>';
      }).join('');
      return '' +
        '<aside class="admin-sidebar">' +
          '<div class="admin-side-brand"><img src="assets/logo.webp" alt="کوکوبوک" width="38" height="38" decoding="async"><div><strong>کوکوبوک</strong><span>پنل مدیریت فروشگاه</span></div></div>' +
          tabs +
          '<div class="admin-side-sep"></div>' +
          '<div class="admin-side-bottom">' + K.langToggleHtml('langToggleAdmin') +
            '<a class="admin-tab store" href="' + K.href('home') + '">' + K.ICON.left + '<span>بازگشت به فروشگاه ↗</span></a>' +
            '<button type="button" class="admin-tab danger" id="logoutBtn">' + K.ICON.logout + '<span>خروج از پنل</span></button>' +
          '</div>' +
        '</aside>' +
        '<div class="admin-main">' +
          '<div class="admin-topbar">' +
            '<h1 id="adminPageTitle">' + TAB_TITLES.dashboard + '</h1>' +
            '<div class="who"><span class="avatar">' + K.t('م', 'A') + '</span><span>مدیر فروشگاه • <b>نشست فعال</b></span></div>' +
          '</div>' +
          '<div class="admin-section" id="sec-dashboard"></div>' +
          '<div class="admin-section" id="sec-products"></div>' +
          '<div class="admin-section" id="sec-orders"></div>' +
          '<div class="admin-section" id="sec-customers"></div>' +
          '<div class="admin-section" id="sec-slides"></div>' +
          '<div class="admin-section" id="sec-blog"></div>' +
          '<div class="admin-section" id="sec-backup"></div>' +
          '<div class="admin-section" id="sec-settings"></div>' +
        '</div>';
    }

    function enterAdmin() {
      loginScreen.classList.add('hidden');
      adminShell.classList.remove('hidden');
      if (!adminShell.innerHTML) {
        adminShell.innerHTML = shellHtml();
        adminShell.querySelectorAll('.admin-tab[data-tab]').forEach(function (b) {
          b.addEventListener('click', function () { activateTab(b.getAttribute('data-tab')); });
        });
        document.getElementById('logoutBtn').addEventListener('click', function () {
          endSession();
          K.toast('از پنل مدیریت خارج شدید', '');
          K.go('auth', {}, { replace: true });
        });
      }
      document.title = 'پنل مدیریت کوکوبوک';
      activateTab(currentTab || 'dashboard');
      window.scrollTo(0, 0);
    }

    function activateTab(tab) {
      currentTab = tab;
      document.getElementById('adminPageTitle').textContent = TAB_TITLES[tab] || 'پنل مدیریت';
      adminShell.querySelectorAll('.admin-tab[data-tab]').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-tab') === tab);
      });
      adminShell.querySelectorAll('.admin-section').forEach(function (s) {
        s.classList.toggle('active', s.id === 'sec-' + tab);
      });
      var fn = RENDERERS[tab];
      if (fn) fn();
      window.scrollTo(0, 0);
    }

    /* ---------- modal ---------- */
    function openModal(opts) {
      closeModal();
      var backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.id = 'adminModal';
      backdrop.innerHTML =
        '<div class="modal ' + (opts.wide ? 'wide' : '') + '" role="dialog" aria-modal="true">' +
          '<div class="modal-head"><h3>' + K.esc(opts.title || '') + '</h3><button type="button" class="modal-close" id="modalCloseBtn" aria-label="بستن">✕</button></div>' +
          '<div class="modal-body">' + (opts.body || '') + '</div>' +
          (opts.foot ? '<div class="modal-foot">' + opts.foot + '</div>' : '') +
        '</div>';
      modalRoot.appendChild(backdrop);
      backdrop.addEventListener('click', function (e) { if (e.target === backdrop) closeModal(); });
      backdrop.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
      document.getElementById('modalCloseBtn').addEventListener('click', closeModal);
      if (opts.onMount) {
        opts.onMount(backdrop);
        var firstInput = backdrop.querySelector('input, textarea, select');
        if (firstInput) { try { firstInput.focus({ preventScroll: true }); } catch (e2) {} }
      }
      return backdrop;
    }
    function closeModal() {
      var m = document.getElementById('adminModal');
      if (m) m.remove();
    }

    function confirmModal(title, text, okLabel, onOk, danger) {
      openModal({
        title: title,
        body: '<p style="font-size:13.5px;line-height:2;color:#42506a">' + text + '</p>',
        foot: '<button type="button" class="btn btn-ghost" id="cfCancel">انصراف</button><button type="button" class="btn ' + (danger ? 'btn-danger' : 'btn-primary') + '" id="cfOk">' + K.esc(okLabel) + '</button>',
        onMount: function (bd) {
          bd.querySelector('#cfCancel').addEventListener('click', closeModal);
          bd.querySelector('#cfOk').addEventListener('click', function () { closeModal(); onOk(); });
        }
      });
    }

    /* ============================================================
       STATUS / FORMAT HELPERS
       ============================================================ */
    var STATUSES = ['جدید', 'در حال پردازش', 'ارسال شده', 'تحویل شده', 'لغو شده'];
    var STATUS_CLASS = { 'جدید': 'st-new', 'در حال پردازش': 'st-processing', 'ارسال شده': 'st-shipped', 'تحویل شده': 'st-delivered', 'لغو شده': 'st-canceled' };
    function statusPill(s) { return '<span class="status-pill ' + (STATUS_CLASS[s] || 'st-new') + '">' + K.esc(s) + '</span>'; }
    function statusSelect(id, cur) {
      return '<select class="input" data-order-status="' + K.esc(id) + '" style="min-height:36px;padding:4px 8px;font-size:11.5px;width:auto">' +
        STATUSES.map(function (s) { return '<option value="' + s + '"' + (s === cur ? ' selected' : '') + '>' + s + '</option>'; }).join('') +
      '</select>';
    }
    function miniCover(n, cls) {
      return '<div class="' + (cls || 'tbl-cover') + '">' + K.coverHtml(n) + '</div>';
    }

    /* ============================================================
       DASHBOARD
       ============================================================ */
    function renderDashboard() {
      var sec = document.getElementById('sec-dashboard');
      var novels = K.allNovels();
      var orders = K.getOrders();
      var active = orders.filter(function (o) { return o.status !== 'لغو شده'; });
      var revenue = active.reduce(function (s, o) { return s + (o.total || 0); }, 0);
      var newCount = orders.filter(function (o) { return o.status === 'جدید'; }).length;
      var inStock = novels.filter(function (n) { return n.st > 0; }).length;
      var outStock = novels.length - inStock;
      var custs = K.customers();
      var avgOff = Math.round(novels.reduce(function (s, n) { return s + (n.off || 0); }, 0) / Math.max(1, novels.length));

      var kpis = [
        { label: 'کل رمان‌ها', value: K.faDigits(novels.length), sub: K.faDigits(inStock) + ' موجود • ' + K.faDigits(outStock) + ' ناموجود', ico: '📚', bg: '#eef3ff' },
        { label: 'سفارش‌ها', value: K.faDigits(orders.length), sub: K.faDigits(newCount) + ' سفارش جدید در انتظار بررسی', ico: '📦', bg: '#fff7e6' },
        { label: 'درآمد سفارش‌ها', value: K.num(revenue), sub: 'تومان (بدون سفارش‌های لغوشده)', ico: '💰', bg: '#e9f9f0' },
        { label: 'باشگاه مشتریان', value: K.faDigits(custs.length), sub: 'میانگین تخفیف کاتالوگ: ' + K.faDigits(avgOff) + '٪', ico: '👥', bg: '#fdf0f7' }
      ];
      var kpiHtml = kpis.map(function (k) {
        return '<div class="kpi-card"><div class="kpi-top"><span class="kpi-label">' + k.label + '</span><span class="kpi-ico" style="background:' + k.bg + '">' + k.ico + '</span></div><div class="kpi-value">' + k.value + '</div><div class="kpi-sub">' + k.sub + '</div></div>';
      }).join('');

      /* SVG bar chart: novels per primary genre */
      var counts = {};
      novels.forEach(function (n) { var g = K.primaryGenre(n); counts[g] = (counts[g] || 0) + 1; });
      var chartData = Object.keys(counts).map(function (k) { return { key: k, label: K.genreInfo(k).short, count: counts[k], color: K.genreInfo(k).color }; })
        .sort(function (a, b) { return b.count - a.count; }).slice(0, 8);
      var maxC = Math.max.apply(null, chartData.map(function (d) { return d.count; }).concat([1]));
      var W = 560, H = 208, padB = 34, padT = 22, n = chartData.length;
      var svg;
      if (!n) {
        svg = '<div class="empty-state" style="box-shadow:none;padding:28px 10px"><div class="emoji">📚</div><h3>هنوز رمانی در کاتالوگ نیست</h3><p>از بخش «مدیریت رمان‌ها» کتاب اضافه کنید.</p></div>';
      } else {
        var slot = (W - 20) / n, barW = Math.min(44, slot * 0.56);
        var bars = '', labels = '';
        chartData.forEach(function (d, i) {
          var h = Math.max(4, (d.count / maxC) * (H - padB - padT));
          var x = 10 + i * slot + (slot - barW) / 2;
          var y = H - padB - h;
          bars += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + barW.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="7" fill="' + d.color + '" opacity="0.9"/>';
          bars += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (y - 6).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#33415a" font-family="Vazirmatn, sans-serif">' + K.faDigits(d.count) + '</text>';
          labels += '<text x="' + (x + barW / 2).toFixed(1) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="#64708a" font-family="Vazirmatn, sans-serif">' + K.esc(d.label) + '</text>';
        });
        svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="auto" role="img" aria-label="نمودار تعداد رمان‌ها بر اساس ژانر" style="direction:rtl">' +
          '<line x1="10" y1="' + (H - padB) + '" x2="' + (W - 10) + '" y2="' + (H - padB) + '" stroke="#e4eaf4" stroke-width="1.5"/>' + bars + labels + '</svg>';
      }

      var stCounts = {};
      STATUSES.forEach(function (s) { stCounts[s] = 0; });
      orders.forEach(function (o) { if (stCounts[o.status] !== undefined) stCounts[o.status]++; });
      var maxSt = Math.max.apply(null, STATUSES.map(function (s) { return stCounts[s]; }).concat([1]));
      var stBars = STATUSES.map(function (s) {
        var pc = Math.round(stCounts[s] / maxSt * 100);
        return '<div class="chart-row"><span class="name">' + statusPill(s) + '</span><div class="chart-track"><div class="chart-fill" style="width:' + pc + '%"></div></div><span class="val">' + K.faDigits(stCounts[s]) + '</span></div>';
      }).join('');
      if (!orders.length) {
        stBars += '<p class="help-text" style="margin-top:8px">هنوز سفارشی ثبت نشده است؛ پس از اولین خرید، نمودار وضعیت سفارش‌ها همین‌جا پر می‌شود.</p>';
      }

      var recent = orders.slice(0, 6).map(function (o) {
        return '<tr><td><b class="en" style="font-size:11.5px">' + K.esc(o.id) + '</b></td><td>' + K.esc(o.name) + '</td><td>' + K.faDigits(o.count) + '</td><td>' + K.price(o.total) + '</td><td>' + statusPill(o.status) + '</td></tr>';
      }).join('');
      var recentHtml = orders.length
        ? '<div class="table-wrap"><table class="admin-table"><thead><tr><th>کد سفارش</th><th>مشتری</th><th>اقلام</th><th>مبلغ</th><th>وضعیت</th></tr></thead><tbody>' + recent + '</tbody></table></div>'
        : '<div class="empty-state" style="box-shadow:none;padding:30px 12px"><div class="emoji">📦</div><h3>هنوز سفارشی ثبت نشده است</h3><p>اولین سفارشی که از صفحهٔ سبد خرید ثبت شود، همین‌جا نمایش داده می‌شود.</p></div>';

      sec.innerHTML =
        '<div class="kpi-grid">' + kpiHtml + '</div>' +
        '<div class="admin-cols">' +
          '<div class="admin-card"><div class="admin-card-head"><div><h3>پراکندگی رمان‌ها بر اساس ژانر</h3><p>نمودار ستونی از مجموع ' + K.faDigits(novels.length) + ' رمان موجود در کاتالوگ</p></div></div>' + svg + '</div>' +
          '<div class="admin-card"><div class="admin-card-head"><div><h3>وضعیت سفارش‌ها</h3><p>نمای کلی سفارش‌های اخیر</p></div></div><div class="chart-bars">' + stBars + '</div></div>' +
        '</div>' +
        '<div class="admin-card" style="margin-top:14px">' +
          '<div class="admin-card-head"><div><h3>آخرین سفارش‌ها</h3><p>تازه‌ترین سفارش‌های ثبت‌شده در فروشگاه</p></div><button type="button" class="btn btn-sm btn-soft" data-goto="orders">مدیریت همهٔ سفارش‌ها ‹</button></div>' +
          recentHtml +
        '</div>';
      sec.querySelectorAll('[data-goto]').forEach(function (b) { b.addEventListener('click', function () { activateTab(b.getAttribute('data-goto')); }); });
    }

    /* ============================================================
       CMS: NOVELS
       ============================================================ */
    /* cms declared at module scope */
    var CMS_PAGE_SIZE = 12;

    function renderProducts() {
      var sec = document.getElementById('sec-products');
      var gopts = '<option value="all">همهٔ ژانرها</option>' + K.genreList().map(function (g) { return '<option value="' + g.key + '"' + (cms.cat === g.key ? ' selected' : '') + '>' + g.label + '</option>'; }).join('');
      sec.innerHTML =
        '<div class="admin-card">' +
          '<div class="admin-card-head">' +
            '<div><h3>رمان‌ها (CMS)</h3><p>افزودن، ویرایش و حذف رمان‌های انگلیسی فروشگاه</p></div>' +
            '<button type="button" class="btn btn-primary btn-sm" id="addNovelBtn">+ افزودن رمان</button>' +
          '</div>' +
          '<div class="admin-toolbar" style="margin-bottom:12px">' +
            '<input class="input" id="cmsSearch" type="search" placeholder="جست‌وجو در نام کتاب یا نویسنده…" value="' + K.esc(cms.q) + '">' +
            '<select id="cmsGenre">' + gopts + '</select>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="cmsReset">بازگردانی کاتالوگ اصلی</button>' +
          '</div>' +
          '<div id="cmsTableWrap"></div>' +
          '<div class="admin-pagination" id="cmsPager"></div>' +
        '</div>';

      document.getElementById('cmsSearch').addEventListener('input', function (e) { cms.q = e.target.value.trim(); cms.page = 1; renderCmsTable(); });
      document.getElementById('cmsGenre').addEventListener('change', function (e) { cms.cat = e.target.value; cms.page = 1; renderCmsTable(); });
      document.getElementById('addNovelBtn').addEventListener('click', function () { openProductModal(null); });
      document.getElementById('cmsReset').addEventListener('click', function () {
        confirmModal('بازگردانی کاتالوگ اصلی', 'همهٔ تغییرات، ویرایش‌ها، حذف‌ها و رمان‌های اضافه‌شده به کاتالوگ اصلی (۱۴۹۸ رمان) برمی‌گردند. مطمئن هستید؟', 'بله، بازگردان', function () {
          K.resetCatalog();
          cms.page = 1; cms.q = ''; cms.cat = 'all';
          renderProducts();
          K.toast('کاتالوگ به حالت اصلی بازگشت', 'ok');
        }, true);
      });
      renderCmsTable();
    }

    function cmsFiltered() {
      var list = K.allNovels();
      if (cms.cat && cms.cat !== 'all') list = list.filter(function (n) { return (n.g || []).indexOf(cms.cat) !== -1; });
      if (cms.q) list = list.filter(function (n) { return K.matchesQuery(n, cms.q); });
      return list;
    }

    function renderCmsTable() {
      var wrap = document.getElementById('cmsTableWrap');
      if (!wrap) return;
      var list = cmsFiltered();
      var totalPages = Math.max(1, Math.ceil(list.length / CMS_PAGE_SIZE));
      if (cms.page > totalPages) cms.page = totalPages;
      var slice = list.slice((cms.page - 1) * CMS_PAGE_SIZE, cms.page * CMS_PAGE_SIZE);
      if (!list.length) {
        wrap.innerHTML = '<div class="empty-state" style="box-shadow:none;padding:30px 10px"><div class="emoji">🔍</div><h3>رمانی پیدا نشد</h3><p>عبارت جست‌وجو یا فیلتر ژانر را تغییر دهید.</p></div>';
        document.getElementById('cmsPager').innerHTML = '';
        return;
      }
      var rows = slice.map(function (n) {
        var out = !(n.st > 0);
        return '<tr>' +
          '<td>' + miniCover(n) + '</td>' +
          '<td><div class="tbl-book"><div><div class="t">' + K.esc(n.t) + (n._added ? ' <span class="pill green" style="font-size:9px;padding:1px 6px">جدید</span>' : '') + '</div><div class="a">' + K.esc(n.a || '—') + '</div></div></div></td>' +
          '<td>' + K.genreLabels(n).map(function (l) { return K.esc(l); }).join(K.listSep()) + '</td>' +
          '<td><b>' + K.num(n.p) + '</b><br><small style="color:var(--muted);text-decoration:line-through">' + K.num(n.o) + '</small></td>' +
          '<td>' + (n.off > 0 ? '<span class="pill rose">' + K.faDigits(n.off) + '٪</span>' : '—') + '</td>' +
          '<td>' + (out ? '<span class="pill gray">ناموجود</span>' : K.faDigits(n.st)) + '</td>' +
          '<td>' + K.faRating(n.r) + '</td>' +
          '<td><div class="row-actions">' +
            '<button type="button" class="icon-action" data-edit="' + K.esc(n.id) + '" title="ویرایش">' + K.ICON.edit + '</button>' +
            '<button type="button" class="icon-action del" data-del="' + K.esc(n.id) + '" title="حذف">' + K.ICON.trash + '</button>' +
          '</div></td>' +
        '</tr>';
      }).join('');
      wrap.innerHTML = '<div class="table-wrap"><table class="admin-table">' +
        '<thead><tr><th>کاور</th><th>نام کتاب / نویسنده</th><th>ژانر</th><th>قیمت (تومان)</th><th>تخفیف</th><th>موجودی</th><th>امتیاز</th><th>عملیات</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table></div>';

      wrap.querySelectorAll('[data-edit]').forEach(function (b) {
        b.addEventListener('click', function () { openProductModal(K.getNovel(b.getAttribute('data-edit'))); });
      });
      wrap.querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var id = b.getAttribute('data-del');
          var nv = K.getNovel(id);
          if (!nv) return;
          confirmModal(K.en('Delete Novel'), K.isEn() ? 'Delete ' + '<b>' + K.esc(K.tr(nv.t)) + '</b>' + ' from the store catalog? This also removes it from the shop.' : 'رمان «<b>' + K.esc(nv.t) + '</b>» از کاتالوگ فروشگاه حذف شود؟ این کار از فروشگاه هم حذفش می‌کند.', K.en('Delete Novel'), function () {
            K.deleteNovel(id);
            renderCmsTable();
            K.toast('رمان حذف شد', '');
          }, true);
        });
      });

      var pager = document.getElementById('cmsPager');
      var nums = [];
      for (var i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || Math.abs(i - cms.page) <= 1) nums.push(i);
        else if (nums[nums.length - 1] !== '…') nums.push('…');
      }
      pager.innerHTML = '<span>نمایش ' + K.faDigits((cms.page - 1) * CMS_PAGE_SIZE + 1) + ' تا ' + K.faDigits(Math.min(list.length, cms.page * CMS_PAGE_SIZE)) + ' از ' + K.faDigits(list.length) + ' رمان</span>' +
        '<div class="pages">' +
          '<button type="button" class="page-btn" data-cms-page="' + (cms.page - 1) + '"' + (cms.page === 1 ? ' disabled' : '') + '>قبلی</button>' +
          nums.map(function (p) { return p === '…' ? '<span class="page-btn dots">…</span>' : '<button type="button" class="page-btn' + (p === cms.page ? ' active' : '') + '" data-cms-page="' + p + '">' + K.faDigits(p) + '</button>'; }).join('') +
          '<button type="button" class="page-btn" data-cms-page="' + (cms.page + 1) + '"' + (cms.page === totalPages ? ' disabled' : '') + '>بعدی</button>' +
        '</div>';
      pager.querySelectorAll('[data-cms-page]').forEach(function (b) {
        b.addEventListener('click', function () {
          var p = parseInt(b.getAttribute('data-cms-page'), 10);
          if (p >= 1 && p <= totalPages) { cms.page = p; renderCmsTable(); }
        });
      });
    }

    function openProductModal(novel) {
      var isNew = !novel;
      var n = novel || { id: '', t: '', a: '', g: ['other'], p: 300000, o: 500000, off: 40, r: 4.5, rv: 10, st: 20, pg: '300', lv: 'متوسط', b: 'شومیز', sz: 'رقعی', d: '', sku: '' };
      var primary = K.primaryGenre(n);
      var genreOpts = K.genreList().filter(function (g) { return g.key !== 'trend'; }).map(function (g) {
        return '<option value="' + g.key + '"' + (g.key === primary ? ' selected' : '') + '>' + g.label + '</option>';
      }).join('');
      var levelOpts = ['مبتدی', 'متوسط', 'متوسط رو به بالا', 'پیشرفته'].map(function (l) { return '<option' + (l === n.lv ? ' selected' : '') + '>' + l + '</option>'; }).join('');
      var bindOpts = ['شومیز', 'گالینکور'].map(function (l) { return '<option' + (l === (n.b || 'شومیز') ? ' selected' : '') + '>' + l + '</option>'; }).join('');
      var body =
        '<div class="form-grid">' +
          '<div class="field full"><label for="pfTitle">نام کتاب (انگلیسی)</label><input class="input en" id="pfTitle" type="text" style="direction:ltr;text-align:right" value="' + K.esc(n.t) + '" placeholder="e.g. Project Hail Mary"></div>' +
          '<div class="field"><label for="pfAuthor">نویسنده</label><input class="input en" id="pfAuthor" type="text" style="direction:ltr;text-align:right" value="' + K.esc(n.a || '') + '"></div>' +
          '<div class="field"><label for="pfSku">کد کالا (SKU)</label><input class="input en" id="pfSku" type="text" value="' + K.esc(n.sku || '') + '"></div>' +
          '<div class="field"><label for="pfGenre">ژانر اصلی</label><select id="pfGenre">' + genreOpts + '</select></div>' +
          '<div class="field"><label for="pfLevel">سطح زبانی</label><select id="pfLevel">' + levelOpts + '</select></div>' +
          '<div class="field"><label for="pfPrice">قیمت فروش (تومان)</label><input class="input" id="pfPrice" type="text" inputmode="numeric" value="' + K.esc(n.p) + '"></div>' +
          '<div class="field"><label for="pfOld">قیمت قبل از تخفیف (تومان)</label><input class="input" id="pfOld" type="text" inputmode="numeric" value="' + K.esc(n.o) + '"></div>' +
          '<div class="field"><label for="pfPages">تعداد صفحات</label><input class="input" id="pfPages" type="text" inputmode="numeric" value="' + K.esc(n.pg || '') + '"></div>' +
          '<div class="field"><label for="pfStock">موجودی انبار</label><input class="input" id="pfStock" type="text" inputmode="numeric" value="' + K.esc(n.st) + '"></div>' +
          '<div class="field"><label for="pfRating">امتیاز (۰ تا ۵)</label><input class="input" id="pfRating" type="text" inputmode="decimal" value="' + K.esc(n.r) + '"></div>' +
          '<div class="field"><label for="pfRv">تعداد دیدگاه</label><input class="input" id="pfRv" type="text" inputmode="numeric" value="' + K.esc(n.rv) + '"></div>' +
          '<div class="field"><label for="pfBind">نوع جلد</label><select id="pfBind">' + bindOpts + '</select></div>' +
          '<div class="field"><label for="pfSize">قطع کتاب</label><select id="pfSize">' + ['رقعی', 'وزیری', 'رحلی', 'پالتویی'].map(function (s) { return '<option' + (s === (n.sz || 'رقعی') ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>' +
          '<div class="field full"><label for="pfDesc">توضیحات کتاب</label><textarea id="pfDesc" style="min-height:110px">' + K.esc(n.d || '') + '</textarea></div>' +
        '</div>' +
        '<p class="field-error" id="pfError" style="margin-top:8px">نام کتاب و قیمت فروش را درست وارد کنید.</p>';
      openModal({
        title: isNew ? 'افزودن رمان تازه' : 'ویرایش رمان',
        wide: true,
        body: body,
        foot: '<button type="button" class="btn btn-ghost" id="pfCancel">انصراف</button><button type="button" class="btn btn-primary" id="pfSave">' + (isNew ? 'افزودن به کاتالوگ' : 'ذخیرهٔ تغییرات') + '</button>',
        onMount: function (bd) {
          bd.querySelector('#pfCancel').addEventListener('click', closeModal);
          bd.querySelector('#pfSave').addEventListener('click', function () {
            var t = bd.querySelector('#pfTitle').value.trim();
            var price = parseInt(K.enDigits(bd.querySelector('#pfPrice').value).replace(/[^\d]/g, ''), 10);
            var oldP = parseInt(K.enDigits(bd.querySelector('#pfOld').value).replace(/[^\d]/g, ''), 10) || price;
            var err = bd.querySelector('#pfError');
            if (!t || !(price > 0)) { err.classList.add('show'); return; }
            if (oldP < price) oldP = price;
            var off = oldP > 0 ? Math.round((oldP - price) / oldP * 100) : 0;
            var stock = parseInt(K.enDigits(bd.querySelector('#pfStock').value), 10);
            var rating = parseFloat(K.enDigits(bd.querySelector('#pfRating').value));
            var rv = parseInt(K.enDigits(bd.querySelector('#pfRv').value), 10);
            var patch = {
              t: t,
              a: bd.querySelector('#pfAuthor').value.trim(),
              sku: bd.querySelector('#pfSku').value.trim() || (n.sku || ('KB-' + Date.now().toString().slice(-6))),
              g: [bd.querySelector('#pfGenre').value],
              lv: bd.querySelector('#pfLevel').value,
              p: price, o: oldP, off: off,
              pg: K.enDigits(bd.querySelector('#pfPages').value).replace(/[^\d]/g, ''),
              st: isNaN(stock) ? 0 : Math.max(0, stock),
              r: isNaN(rating) ? 4.5 : Math.max(0, Math.min(5, rating)),
              rv: isNaN(rv) ? 0 : Math.max(0, rv),
              b: bd.querySelector('#pfBind').value,
              sz: bd.querySelector('#pfSize').value,
              d: bd.querySelector('#pfDesc').value.trim()
            };
            if (isNew) {
              patch.id = 'c' + Date.now();
              K.addNovel(patch);
              K.toast('رمان تازه به کاتالوگ اضافه شد', 'ok');
            } else {
              K.updateNovel(n.id, patch);
              K.toast('تغییرات رمان ذخیره شد', 'ok');
            }
            closeModal();
            renderCmsTable();
          });
        }
      });
    }

    /* ============================================================
       ORDERS (CRM)
       ============================================================ */
    /* orderState declared at module scope */

    function renderOrders() {
      var sec = document.getElementById('sec-orders');
      var all = K.getOrders();
      var counts = { all: all.length };
      STATUSES.forEach(function (s) { counts[s] = 0; });
      all.forEach(function (o) { if (counts[o.status] !== undefined) counts[o.status]++; });
      var chips = '<button type="button" class="chip' + (orderState.status === 'all' ? ' active' : '') + '" data-ost="all">' + K.en('All') + ' (' + K.faDigits(counts.all) + ')</button>' +
        STATUSES.map(function (s) { return '<button type="button" class="chip' + (orderState.status === s ? ' active' : '') + '" data-ost="' + s + '">' + K.esc(K.statusLabel(s)) + ' (' + K.faDigits(counts[s]) + ')</button>'; }).join('');
      var list = all.filter(function (o) { return orderState.status === 'all' || o.status === orderState.status; });

      var rows = list.map(function (o) {
        return '<tr>' +
          '<td><b class="en" style="font-size:11.5px">' + K.esc(o.id) + '</b></td>' +
          '<td>' + K.esc(o.name) + '<br><small class="en" style="color:var(--muted);font-size:10.5px">' + K.esc(o.phone) + '</small></td>' +
          '<td>' + K.faDigits(o.count) + '</td>' +
          '<td><b>' + K.price(o.total) + '</b></td>' +
          '<td>' + K.esc(o.pay || '—') + '</td>' +
          '<td>' + K.esc(o.date || '') + '<br><small style="color:var(--muted);font-size:10px">' + K.esc(o.time || '') + '</small></td>' +
          '<td>' + statusSelect(o.id, o.status) + '</td>' +
          '<td><input class="input" data-order-track="' + K.esc(o.id) + '" type="text" placeholder="کد رهگیری" value="' + K.esc(o.tracking || '') + '" style="min-height:36px;padding:4px 8px;font-size:11px;width:118px;direction:ltr;text-align:left"></td>' +
          '<td><button type="button" class="icon-action" data-order-view="' + K.esc(o.id) + '" title="جزئیات سفارش">👁</button></td>' +
        '</tr>';
      }).join('');

      var ordersEmpty = !all.length
        ? '<div class="empty-state" style="box-shadow:none;padding:30px 10px"><div class="emoji">📦</div><h3>هنوز سفارشی ثبت نشده است</h3><p>اولین سفارشی که از صفحهٔ سبد خرید ثبت شود، همین‌جا برای مدیریت نمایش داده می‌شود.</p></div>'
        : '<div class="empty-state" style="box-shadow:none;padding:30px 10px"><div class="emoji">📦</div><h3>سفارشی با این وضعیت نیست</h3><p>فیلتر وضعیت دیگری را انتخاب کنید.</p></div>';

      sec.innerHTML =
        '<div class="admin-card">' +
          '<div class="admin-card-head"><div><h3>سفارش‌ها (CRM)</h3><p>مدیریت وضعیت، کد رهگیری و جزئیات سفارش‌های فروشگاه</p></div></div>' +
          '<div class="chips" style="margin-bottom:12px">' + chips + '</div>' +
          (list.length ?
            '<div class="table-wrap"><table class="admin-table" style="min-width:880px"><thead><tr><th>کد سفارش</th><th>مشتری</th><th>اقلام</th><th>مبلغ کل</th><th>پرداخت</th><th>تاریخ</th><th>وضعیت</th><th>کد رهگیری</th><th>جزئیات</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
            : ordersEmpty) +
        '</div>';

      sec.querySelectorAll('[data-ost]').forEach(function (b) {
        b.addEventListener('click', function () { orderState.status = b.getAttribute('data-ost'); renderOrders(); });
      });
      sec.querySelectorAll('[data-order-status]').forEach(function (sel) {
        sel.addEventListener('change', function () {
          var id = sel.getAttribute('data-order-status');
          K.setOrderMeta(id, { status: sel.value });
          K.toast(K.t('وضعیت سفارش ', 'Order ') + id + K.t(' به «', ' status changed to “') + K.statusLabel(sel.value) + K.t('» تغییر کرد', '”'), 'ok');
          renderOrders();
        });
      });
      sec.querySelectorAll('[data-order-track]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var id = inp.getAttribute('data-order-track');
          K.setOrderMeta(id, { tracking: inp.value.trim() });
          K.toast('کد رهگیری ذخیره شد', 'ok');
        });
      });
      sec.querySelectorAll('[data-order-view]').forEach(function (b) {
        b.addEventListener('click', function () {
          var o = K.getOrders().filter(function (x) { return x.id === b.getAttribute('data-order-view'); })[0];
          if (o) showOrderDetail(o);
        });
      });
    }

    function showOrderDetail(o) {
      var items = (o.items || []).map(function (it) {
        return '<tr><td><span class="en">' + K.esc(it.t) + '</span></td><td>' + K.faDigits(it.qty) + '</td><td>' + K.num(it.price) + '</td><td><b>' + K.num(it.price * it.qty) + '</b></td></tr>';
      }).join('');
      var body =
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
          '<span class="en" style="font-size:16px;font-weight:900">' + K.esc(o.id) + '</span>' + statusPill(o.status) +
        '</div>' +
        '<table class="spec-table" style="margin-bottom:12px"><tbody>' +
          '<tr><td>مشتری</td><td>' + K.esc(o.name) + ' — <span class="en">' + K.esc(o.phone) + '</span></td></tr>' +
          '<tr><td>نشانی</td><td>' + K.esc(o.city || '') + ' — ' + K.esc(o.address || '') + '</td></tr>' +
          '<tr><td>روش پرداخت</td><td>' + K.esc(o.pay || '—') + '</td></tr>' +
          '<tr><td>تاریخ ثبت</td><td>' + K.esc(o.date || '') + ' ' + K.esc(o.time || '') + '</td></tr>' +
          '<tr><td>کد رهگیری</td><td class="en">' + K.esc(o.tracking || '—') + '</td></tr>' +
          (o.note ? '<tr><td>یادداشت مشتری</td><td>' + K.esc(o.note) + '</td></tr>' : '') +
        '</tbody></table>' +
        '<div class="table-wrap"><table class="admin-table" style="min-width:0"><thead><tr><th>کتاب</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr></thead><tbody>' + items + '</tbody></table></div>' +
        '<div style="margin-top:10px;font-size:12.5px;display:grid;gap:4px">' +
          '<div style="display:flex;justify-content:space-between"><span>جمع کتاب‌ها</span><b>' + K.price(o.subtotal || 0) + '</b></div>' +
          '<div style="display:flex;justify-content:space-between"><span>هزینهٔ ارسال</span><b>' + ((o.shipping || 0) === 0 ? 'رایگان' : K.price(o.shipping)) + '</b></div>' +
          '<div style="display:flex;justify-content:space-between;font-size:15px;font-weight:900"><span>مبلغ کل</span><b>' + K.price(o.total || 0) + '</b></div>' +
        '</div>';
      openModal({
        title: 'جزئیات سفارش ' + o.id, wide: true, body: body,
        foot: '<button type="button" class="btn btn-soft" id="odCloseBtn">بستن</button>',
        onMount: function (bd) { bd.querySelector('#odCloseBtn').addEventListener('click', closeModal); }
      });
    }

    /* ============================================================
       CUSTOMERS (CRM)
       ============================================================ */
    /* custQuery declared at module scope */
    function renderCustomers() {
      var sec = document.getElementById('sec-customers');
      var list = K.customers();
      var q = custQuery.toLowerCase();
      if (q) list = list.filter(function (c) { return (c.name || '').toLowerCase().indexOf(q) !== -1 || (c.phone || '').indexOf(q) !== -1; });
      var cards = list.map(function (c) {
        var initial = String(c.name || K.t('م', 'C')).trim().charAt(0);
        var tags = c.tags.map(function (t) { return '<span class="tag ' + t.cls + '">' + t.t + '</span>'; }).join('');
        return '<div class="customer-card">' +
          '<div class="customer-head"><span class="avatar">' + K.esc(initial) + '</span><div><div class="customer-name">' + K.esc(c.name) + '</div><div class="customer-phone">' + K.esc(c.phone || '') + (c.city ? ' • ' + K.esc(c.city) : '') + '</div></div></div>' +
          '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:8px">' + tags + '</div>' +
          '<div class="customer-stats"><span>سفارش‌ها: <b>' + K.faDigits(c.orders) + '</b></span><span>مجموع خرید: <b>' + K.price(c.total) + '</b></span><span>آخرین خرید: <b>' + K.esc(c.last || '—') + '</b></span></div>' +
          '<label style="font-size:11px;font-weight:700;color:var(--ink);display:block;margin-bottom:4px">یادداشت داخلی CRM</label>' +
          '<textarea class="customer-note" data-note-key="' + K.esc(c.key) + '" placeholder="مثلاً مشتری علاقه‌مند به ژانر فانتزی…">' + K.esc(c.note || '') + '</textarea>' +
        '</div>';
      }).join('');
      sec.innerHTML =
        '<div class="admin-card">' +
          '<div class="admin-card-head">' +
            '<div><h3>باشگاه مشتریان (CRM)</h3><p>مشتریان به‌صورت خودکار از سفارش‌ها ساخته می‌شوند؛ برچسب‌ها بر اساس خرید و وضعیت سفارش تعیین می‌شوند</p></div>' +
            '<input class="input" id="custSearch" type="search" placeholder="جست‌وجوی نام یا شماره…" value="' + K.esc(custQuery) + '" style="min-height:42px;width:220px;font-size:12.5px">' +
          '</div>' +
          (list.length ? '<div class="customer-grid">' + cards + '</div>' : (q
            ? '<div class="empty-state" style="box-shadow:none;padding:30px 10px"><div class="emoji">👥</div><h3>مشتری‌ای پیدا نشد</h3><p>عبارت جست‌وجو را تغییر دهید.</p></div>'
            : '<div class="empty-state" style="box-shadow:none;padding:30px 10px"><div class="emoji">👥</div><h3>هنوز مشتری‌ای ثبت نشده است</h3><p>با ثبت اولین سفارش، مشتریان به‌صورت خودکار همین‌جا ساخته می‌شوند.</p></div>')) +
        '</div>';
      document.getElementById('custSearch').addEventListener('input', function (e) {
        custQuery = e.target.value.trim();
        var pos = e.target.selectionStart;
        renderCustomers();
        var inp = document.getElementById('custSearch');
        if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (err) {} }
      });
      sec.querySelectorAll('[data-note-key]').forEach(function (ta) {
        ta.addEventListener('change', function () {
          K.saveCustomerNote(ta.getAttribute('data-note-key'), ta.value.trim());
          K.toast('یادداشت مشتری ذخیره شد', 'ok');
        });
      });
    }

    /* ============================================================
       SLIDES
       ============================================================ */
    var SLIDE_IMAGES = [
      { v: 'assets/hero-novels.webp', l: 'بنر آبی — رمان‌های انگلیسی' },
      { v: 'assets/hero-romance.webp', l: 'بنر صورتی — عاشقانه' },
      { v: 'assets/hero-fantasy.webp', l: 'بنر بنفش — فانتزی' }
    ];
    function renderSlides() {
      var sec = document.getElementById('sec-slides');
      var list = K.banners();
      var items = list.map(function (b, i) {
        return '<div class="slide-admin-item">' +
          '<div class="slide-thumb" style="background-image:url(' + K.esc(K.safeUrl(b.image) || 'assets/hero-novels.webp') + ')"></div>' +
          '<div class="slide-admin-info"><strong>' + K.esc(K.tr(b.title)) + '</strong><span>' + K.esc(K.tr(b.kicker || '')) + K.t(' • لینک: ', ' • Link: ') + K.esc(b.link || '—') + '</span></div>' +
          '<label class="switch" title="نمایش در اسلایدر"><input type="checkbox" data-slide-toggle="' + i + '"' + (b.active !== false ? ' checked' : '') + '><span class="switch-slider"></span></label>' +
          '<div class="row-actions">' +
            '<button type="button" class="icon-action" data-slide-edit="' + i + '" title="ویرایش">' + K.ICON.edit + '</button>' +
            '<button type="button" class="icon-action del" data-slide-del="' + i + '" title="حذف">' + K.ICON.trash + '</button>' +
          '</div>' +
        '</div>';
      }).join('');
      sec.innerHTML =
        '<div class="admin-card">' +
          '<div class="admin-card-head">' +
            '<div><h3>اسلایدر صفحهٔ اصلی</h3><p>بنرها و متن‌های اسلایدر بالای صفحهٔ اصلی را مدیریت کنید</p></div>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-sm btn-primary" id="addSlideBtn">+ اسلاید جدید</button><button type="button" class="btn btn-sm btn-ghost" id="resetSlidesBtn">بازگردانی پیش‌فرض</button></div>' +
          '</div>' +
          (items ? '<div class="slide-admin-list">' + items + '</div>' : '<div class="empty-state" style="box-shadow:none;padding:24px"><div class="emoji">🖼️</div><h3>اسلایدی وجود ندارد</h3><p>یک اسلاید جدید اضافه کنید.</p></div>') +
        '</div>';

      sec.querySelectorAll('[data-slide-toggle]').forEach(function (chk) {
        chk.addEventListener('change', function () {
          var arr = K.banners().map(function (b) { return Object.assign({}, b); });
          var i = +chk.getAttribute('data-slide-toggle');
          arr[i].active = chk.checked;
          K.saveBanners(arr);
          K.toast(chk.checked ? 'اسلاید فعال شد' : 'اسلاید غیرفعال شد', 'ok');
        });
      });
      sec.querySelectorAll('[data-slide-edit]').forEach(function (b) {
        b.addEventListener('click', function () { openSlideModal(+b.getAttribute('data-slide-edit')); });
      });
      sec.querySelectorAll('[data-slide-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-slide-del');
          var arr = K.banners().map(function (x) { return Object.assign({}, x); });
          if (!arr[i]) return;
          confirmModal(K.en('Delete Slide'), K.isEn() ? 'Delete the slide ' + '<b>' + K.esc(K.tr(arr[i].title)) + '</b>' + '?' : 'اسلاید «<b>' + K.esc(arr[i].title) + '</b>» حذف شود؟', K.en('Delete Slide'), function () {
            arr.splice(i, 1);
            K.saveBanners(arr);
            renderSlides();
            K.toast('اسلاید حذف شد', '');
          }, true);
        });
      });
      document.getElementById('addSlideBtn').addEventListener('click', function () { openSlideModal(-1); });
      document.getElementById('resetSlidesBtn').addEventListener('click', function () {
        confirmModal('بازگردانی اسلایدرها', 'اسلایدرهای صفحهٔ اصلی به حالت پیش‌فرض اولیه برمی‌گردند.', 'بازگردان', function () {
          K.resetBanners();
          renderSlides();
          K.toast('اسلایدرها بازگردانی شدند', 'ok');
        }, true);
      });
    }
    function openSlideModal(index) {
      var isNew = index < 0;
      var arr = K.banners().map(function (b) { return Object.assign({}, b); });
      var b = isNew ? { title: '', kicker: '', subtitle: '', btn: 'مشاهدهٔ رمان‌ها', link: 'shop.html', image: 'assets/hero-novels.webp', theme: 'blue', active: true } : arr[index];
      var imgOpts = SLIDE_IMAGES.map(function (im) { return '<option value="' + im.v + '"' + (im.v === b.image ? ' selected' : '') + '>' + im.l + '</option>'; }).join('');
      var body =
        '<div class="form-grid">' +
          '<div class="field full"><label for="sfKicker">متن کوچک بالای عنوان</label><input class="input" id="sfKicker" type="text" value="' + K.esc(b.kicker || '') + '"></div>' +
          '<div class="field full"><label for="sfTitle">عنوان اسلاید</label><input class="input" id="sfTitle" type="text" value="' + K.esc(b.title || '') + '"></div>' +
          '<div class="field full"><label for="sfSub">توضیح کوتاه</label><textarea id="sfSub" style="min-height:70px">' + K.esc(b.subtitle || '') + '</textarea></div>' +
          '<div class="field"><label for="sfBtn">متن دکمه</label><input class="input" id="sfBtn" type="text" value="' + K.esc(b.btn || '') + '"></div>' +
          '<div class="field"><label for="sfLink">لینک دکمه <small>(مثلاً shop.html?cat=fantasy)</small></label><input class="input en" id="sfLink" type="text" style="direction:ltr;text-align:left" value="' + K.esc(b.link || 'shop.html') + '"></div>' +
          '<div class="field"><label for="sfImage">تصویر پس‌زمینه</label><select id="sfImage">' + imgOpts + '</select></div>' +
          '<div class="field"><label for="sfTheme">رنگ‌بندی</label><select id="sfTheme">' + [['blue', 'آبی'], ['rose', 'صورتی'], ['indigo', 'بنفش']].map(function (t) { return '<option value="' + t[0] + '"' + (b.theme === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select></div>' +
          '<div class="field full"><label><input type="checkbox" id="sfActive"' + (b.active !== false ? ' checked' : '') + '> نمایش در اسلایدر صفحهٔ اصلی</label></div>' +
        '</div>' +
        '<p class="field-error" id="sfError" style="margin-top:8px">عنوان اسلاید را وارد کنید.</p>';
      openModal({
        title: isNew ? 'افزودن اسلاید جدید' : 'ویرایش اسلاید',
        wide: true, body: body,
        foot: '<button type="button" class="btn btn-ghost" id="sfCancel">انصراف</button><button type="button" class="btn btn-primary" id="sfSave">ذخیرهٔ اسلاید</button>',
        onMount: function (bd) {
          bd.querySelector('#sfCancel').addEventListener('click', closeModal);
          bd.querySelector('#sfSave').addEventListener('click', function () {
            var title = bd.querySelector('#sfTitle').value.trim();
            if (!title) { bd.querySelector('#sfError').classList.add('show'); return; }
            var nb = {
              id: b.id || ('b' + Date.now()),
              kicker: bd.querySelector('#sfKicker').value.trim(),
              title: title,
              subtitle: bd.querySelector('#sfSub').value.trim(),
              btn: bd.querySelector('#sfBtn').value.trim(),
              link: bd.querySelector('#sfLink').value.trim() || 'shop.html',
              image: bd.querySelector('#sfImage').value,
              theme: bd.querySelector('#sfTheme').value,
              active: bd.querySelector('#sfActive').checked
            };
            if (isNew) arr.push(nb); else arr[index] = nb;
            K.saveBanners(arr);
            closeModal();
            renderSlides();
            K.toast(isNew ? 'اسلاید جدید اضافه شد' : 'اسلاید ذخیره شد', 'ok');
          });
        }
      });
    }

    /* ============================================================
       BLOG
       ============================================================ */
    function renderBlog() {
      var sec = document.getElementById('sec-blog');
      var posts = K.blogPosts();
      var rows = posts.map(function (p, i) {
        return '<tr>' +
          '<td><span style="display:inline-block;width:34px;height:34px;border-radius:9px;background:linear-gradient(135deg,' + K.esc(p.grad || '#1c61e7,#4f8cff') + ')"></span></td>' +
          '<td data-no-i18n><b style="font-size:12.5px;color:var(--ink)">' + K.esc(p.title) + '</b><br><small style="color:var(--muted)">' + K.esc(String(p.excerpt || '').slice(0, 80)) + '…</small></td>' +
          '<td>' + K.esc(p.cat || '') + '</td>' +
          '<td>' + K.esc(p.date || '') + '</td>' +
          '<td><div class="row-actions">' +
            '<a class="icon-action" href="' + K.href('blog', { post: p.id }) + '" title="مشاهده در سایت">👁</a>' +
            '<button type="button" class="icon-action" data-post-edit="' + i + '" title="ویرایش">' + K.ICON.edit + '</button>' +
            '<button type="button" class="icon-action del" data-post-del="' + i + '" title="حذف">' + K.ICON.trash + '</button>' +
          '</div></td>' +
        '</tr>';
      }).join('');
      sec.innerHTML =
        '<div class="admin-card">' +
          '<div class="admin-card-head">' +
            '<div><h3>مدیریت وبلاگ و مجله</h3><p>مقالات مجلهٔ کوکوبوک را اضافه، ویرایش یا حذف کنید</p></div>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn btn-sm btn-primary" id="addPostBtn">+ مقالهٔ جدید</button><button type="button" class="btn btn-sm btn-ghost" id="resetBlogBtn">بازگردانی پیش‌فرض</button></div>' +
          '</div>' +
          (posts.length ? '<div class="table-wrap"><table class="admin-table"><thead><tr><th>رنگ</th><th>عنوان مقاله</th><th>دسته</th><th>تاریخ</th><th>عملیات</th></tr></thead><tbody>' + rows + '</tbody></table></div>'
            : '<div class="empty-state" style="box-shadow:none;padding:24px"><div class="emoji">📝</div><h3>مقاله‌ای وجود ندارد</h3><p>یک مقالهٔ جدید بنویسید.</p></div>') +
        '</div>';
      sec.querySelectorAll('[data-post-edit]').forEach(function (b) { b.addEventListener('click', function () { openPostModal(+b.getAttribute('data-post-edit')); }); });
      sec.querySelectorAll('[data-post-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          var i = +b.getAttribute('data-post-del');
          var arr = K.blogPosts().map(function (p) { return Object.assign({}, p); });
          if (!arr[i]) return;
          confirmModal(K.en('Delete Article'), K.isEn() ? 'Delete the article ' + '<b>' + K.esc(K.tr(arr[i].title)) + '</b>' + '?' : 'مقالهٔ «<b>' + K.esc(arr[i].title) + '</b>» حذف شود؟', K.en('Delete Article'), function () {
            arr.splice(i, 1);
            K.saveBlog(arr);
            renderBlog();
            K.toast('مقاله حذف شد', '');
          }, true);
        });
      });
      document.getElementById('addPostBtn').addEventListener('click', function () { openPostModal(-1); });
      document.getElementById('resetBlogBtn').addEventListener('click', function () {
        confirmModal('بازگردانی وبلاگ', 'مقالات مجله به حالت پیش‌فرض اولیه برمی‌گردند.', 'بازگردان', function () {
          K.resetBlog();
          renderBlog();
          K.toast('مقالات بازگردانی شدند', 'ok');
        }, true);
      });
    }
    function openPostModal(index) {
      var isNew = index < 0;
      var posts = K.blogPosts().map(function (p) { return Object.assign({}, p); });
      var p = isNew ? { title: '', cat: 'معرفی ژانر', date: 'امروز', readTime: '۴ دقیقه', grad: '#1c61e7,#4f8cff', excerpt: '', body: [] } : posts[index];
      var bodyText = (p.body || []).join('\n\n');
      var body =
        '<div class="form-grid">' +
          '<div class="field full"><label for="bfTitle">عنوان مقاله</label><input class="input" id="bfTitle" type="text" value="' + K.esc(p.title || '') + '"></div>' +
          '<div class="field"><label for="bfCat">دسته‌بندی</label><input class="input" id="bfCat" type="text" value="' + K.esc(p.cat || '') + '"></div>' +
          '<div class="field"><label for="bfDate">تاریخ</label><input class="input" id="bfDate" type="text" value="' + K.esc(p.date || '') + '"></div>' +
          '<div class="field"><label for="bfRead">زمان مطالعه</label><input class="input" id="bfRead" type="text" value="' + K.esc(p.readTime || '۵ دقیقه') + '"></div>' +
          '<div class="field"><label for="bfGrad">رنگ کاور (گرادیان)</label><input class="input en" id="bfGrad" type="text" style="direction:ltr;text-align:left" value="' + K.esc(p.grad || '#1c61e7,#4f8cff') + '"></div>' +
          '<div class="field full"><label for="bfExcerpt">خلاصهٔ مقاله</label><textarea id="bfExcerpt" style="min-height:64px">' + K.esc(p.excerpt || '') + '</textarea></div>' +
          '<div class="field full"><label for="bfBody">متن مقاله <small>(هر پاراگراف را در یک خط جدا بنویسید)</small></label><textarea id="bfBody" style="min-height:210px;line-height:2">' + K.esc(bodyText) + '</textarea></div>' +
        '</div>' +
        '<p class="field-error" id="bfError" style="margin-top:8px">عنوان مقاله و متن آن را وارد کنید.</p>';
      openModal({
        title: isNew ? 'مقالهٔ جدید' : 'ویرایش مقاله',
        wide: true, body: body,
        foot: '<button type="button" class="btn btn-ghost" id="bfCancel">انصراف</button><button type="button" class="btn btn-primary" id="bfSave">ذخیرهٔ مقاله</button>',
        onMount: function (bd) {
          bd.querySelector('#bfCancel').addEventListener('click', closeModal);
          bd.querySelector('#bfSave').addEventListener('click', function () {
            var title = bd.querySelector('#bfTitle').value.trim();
            var text = bd.querySelector('#bfBody').value.trim();
            if (!title || !text) { bd.querySelector('#bfError').classList.add('show'); return; }
            var paras = text.split(/\n\s*\n|\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            var np = {
              id: p.id || ('post-' + Date.now()),
              title: title,
              cat: bd.querySelector('#bfCat').value.trim() || 'مقاله',
              date: bd.querySelector('#bfDate').value.trim() || 'امروز',
              readTime: bd.querySelector('#bfRead').value.trim() || '۵ دقیقه',
              grad: bd.querySelector('#bfGrad').value.trim() || '#1c61e7,#4f8cff',
              excerpt: bd.querySelector('#bfExcerpt').value.trim() || paras[0].slice(0, 150),
              body: paras
            };
            if (isNew) posts.unshift(np); else posts[index] = np;
            K.saveBlog(posts);
            closeModal();
            renderBlog();
            K.toast(isNew ? 'مقالهٔ جدید ذخیره شد' : 'مقاله ذخیره شد', 'ok');
          });
        }
      });
    }

    /* ============================================================
       BACKUP
       ============================================================ */
    /* هش گذرواژهٔ مدیر (kb_admin_auth) عمداً در خروجی و بازیابی نیست */
    var BACKUP_KEYS = ['kb_catalog', 'kb_orders', 'kb_order_meta', 'kb_customer_notes', 'kb_banners', 'kb_blog', 'kb_wish', 'kb_cart'];
    function backupIsPlain(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
    function backupIsUnsafeKey(k) { return k === '__proto__' || k === 'constructor' || k === 'prototype'; }
    function backupClean(v, depth) {
      if (depth > 8) return undefined;
      if (v === null) return null;
      var t = typeof v;
      if (t === 'string') return v.length > 200000 ? v.slice(0, 200000) : v;
      if (t === 'number') return isFinite(v) ? v : 0;
      if (t === 'boolean') return v;
      if (t !== 'object') return undefined;
      if (Array.isArray(v)) {
        var arr = [];
        for (var i = 0; i < v.length && i < 5000; i++) { var cv = backupClean(v[i], depth + 1); if (cv !== undefined) arr.push(cv); }
        return arr;
      }
      var out = {};
      var keys = Object.keys(v);
      for (var j = 0; j < keys.length; j++) {
        var k = keys[j];
        if (backupIsUnsafeKey(k)) continue;
        var c2 = backupClean(v[k], depth + 1);
        if (c2 !== undefined) out[k] = c2;
      }
      return out;
    }
    function backupIsIdArray(v) { return Array.isArray(v) && v.every(function (x) { return typeof x === 'string' || typeof x === 'number'; }); }
    function backupIsObjArray(v) { return Array.isArray(v) && v.every(function (x) { return backupIsPlain(x); }); }
    /* اعتبارسنجی ساختار فایل پشتیبان؛ خروجی: {data، bad} */
    function backupValidateKeys(keys) {
      var data = {};
      var bad = [];
      var has = function (k) { return Object.prototype.hasOwnProperty.call(keys, k); };
      if (has('kb_catalog')) {
        var c = keys.kb_catalog;
        if (c === null) data.kb_catalog = null;
        else if (backupIsPlain(c) && (c.deleted === undefined || backupIsIdArray(c.deleted)) && (c.edits === undefined || backupIsPlain(c.edits)) && (c.added === undefined || backupIsObjArray(c.added))) {
          var cl = backupClean(c, 0);
          cl.deleted = (cl.deleted || []).map(String);
          cl.added = (cl.added || []).filter(function (n) { return n && n.id !== undefined && n.id !== null; });
          cl.edits = cl.edits || {};
          data.kb_catalog = cl;
        } else bad.push('kb_catalog');
      }
      if (has('kb_orders')) {
        var o = keys.kb_orders;
        if (o === null) data.kb_orders = null;
        else if (backupIsObjArray(o) && o.every(function (x) { return x.id !== undefined && (x.items === undefined || backupIsObjArray(x.items)); })) data.kb_orders = backupClean(o, 0);
        else bad.push('kb_orders');
      }
      ['kb_order_meta', 'kb_customer_notes'].forEach(function (k) {
        if (!has(k)) return;
        if (keys[k] === null) data[k] = null;
        else if (backupIsPlain(keys[k])) data[k] = backupClean(keys[k], 0);
        else bad.push(k);
      });
      ['kb_banners', 'kb_blog'].forEach(function (k) {
        if (!has(k)) return;
        if (keys[k] === null) data[k] = null;
        else if (backupIsObjArray(keys[k])) data[k] = backupClean(keys[k], 0);
        else bad.push(k);
      });
      if (has('kb_wish')) {
        if (keys.kb_wish === null) data.kb_wish = null;
        else if (backupIsIdArray(keys.kb_wish)) data.kb_wish = backupClean(keys.kb_wish, 0);
        else bad.push('kb_wish');
      }
      if (has('kb_cart')) {
        if (keys.kb_cart === null) data.kb_cart = null;
        else if (backupIsObjArray(keys.kb_cart) && keys.kb_cart.every(function (x) { return x.key !== undefined && x.key !== null; })) data.kb_cart = backupClean(keys.kb_cart, 0);
        else bad.push('kb_cart');
      }
      return { data: data, bad: bad };
    }
    function collectBackup() {
      var data = { app: 'kokobook', version: 2, exportedAt: new Date().toISOString(), keys: {} };
      BACKUP_KEYS.forEach(function (k) {
        var v = K.lsGet(k, null);
        if (v !== null) data.keys[k] = v;
      });
      return data;
    }
    function renderBackup() {
      var sec = document.getElementById('sec-backup');
      var data = collectBackup();
      var count = Object.keys(data.keys).length;
      sec.innerHTML =
        '<div class="admin-card">' +
          '<div class="admin-card-head"><div><h3>خروجی پشتیبان داده‌ها</h3><p>از تغییرات فروشگاه (کاتالوگ، سفارش‌ها، مشتریان، اسلایدر و وبلاگ) فایل JSON بگیرید</p></div></div>' +
          '<p style="font-size:13px;line-height:2;color:#42506a;margin-bottom:12px">این فایل شامل همهٔ داده‌های ذخیره‌شده در این مرورگر است: تغییرات کاتالوگ رمان‌ها، سفارش‌های ثبت‌شده، یادداشت مشتریان، اسلایدرها، مقالات وبلاگ و تنظیمات ورود مدیریت. می‌توانید آن را نگه دارید و بعداً از همین صفحه بازیابی کنید.</p>' +
          '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">' +
            '<button type="button" class="btn btn-primary" id="downloadBackupBtn">' + K.ICON.download + 'خروجی پشتیبان JSON</button>' +
            '<label class="btn btn-soft" for="importBackupFile" style="cursor:pointer">بازیابی از فایل پشتیبان</label>' +
            '<input type="file" id="importBackupFile" accept="application/json,.json" class="hidden">' +
          '</div>' +
          '<div class="cred-defaults">' + K.t('داده‌های حاضر برای پشتیبان‌گیری: ', 'Data available for backup: ') + '<b>' + K.faDigits(count) + '</b>' + K.t(' بخش ذخیره‌شده • رمان‌ها: ', ' saved sections • Novels: ') + '<b>' + K.faDigits(K.allNovels().length) + '</b>' + K.t(' • سفارش‌ها: ', ' • Orders: ') + '<b>' + K.faDigits(K.getOrders().length) + '</b></div>' +
          '<div class="help-text" style="margin-top:10px">داده‌های فروشگاه در حافظهٔ همین مینی‌اپ/مرورگر (localStorage) نگهداری می‌شوند؛ با پاک شدن حافظه، به فایل پشتیبان نیاز خواهید داشت.</div>' +
        '</div>';
      document.getElementById('downloadBackupBtn').addEventListener('click', function () {
        var payload = JSON.stringify(collectBackup(), null, 2);
        var blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        var d = new Date();
        var stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        a.download = 'kokobook-backup-' + stamp + '.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
        K.toast('فایل پشتیبان ساخته شد', 'ok');
      });
      document.getElementById('importBackupFile').addEventListener('change', function (e) {
        var file = e.target.files && e.target.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          var parsed;
          if (typeof reader.result !== 'string' || reader.result.length > 20000000) { K.toast('فایل پشتیبان معتبر نیست', 'err'); return; }
          try { parsed = JSON.parse(reader.result); } catch (err) { K.toast('فایل پشتیبان معتبر نیست', 'err'); return; }
          if (!parsed || !backupIsPlain(parsed.keys) || (parsed.app !== undefined && parsed.app !== 'kokobook')) { K.toast('ساختار فایل پشتیبان درست نیست', 'err'); return; }
          var vres = backupValidateKeys(parsed.keys);
          if (vres.bad.length || !Object.keys(vres.data).length) { K.toast('ساختار فایل پشتیبان درست نیست', 'err'); return; }
          confirmModal('بازیابی از پشتیبان', 'داده‌های فعلی فروشگاه با محتوای فایل پشتیبان جایگزین می‌شوند. ادامه می‌دهید؟', 'بازیابی کن', function () {
            BACKUP_KEYS.forEach(function (k) {
              if (Object.prototype.hasOwnProperty.call(vres.data, k)) {
                if (vres.data[k] === null) K.lsDel(k); else K.lsSet(k, vres.data[k]);
              } else K.lsDel(k);
            });
            K.invalidateCatalog();
            K.toast('داده‌ها بازیابی شدند؛ در حال بازخوانی…', 'ok');
            setTimeout(function () {
              if (K.isRouter()) K.go('admin');
              else window.location.reload();
            }, 700);
          }, true);
        };
        reader.readAsText(file);
      });
    }

    /* ============================================================
       SETTINGS
       ============================================================ */
    function renderSettings() {
      var sec = document.getElementById('sec-settings');
      sec.innerHTML =
        '<div class="settings-grid">' +
          '<div class="admin-card">' +
            '<div class="admin-card-head"><div><h3>تغییر نام کاربری و رمز عبور</h3><p>اطلاعات ورود پنل مدیریت را به‌روز کنید</p></div></div>' +
            '<form id="credForm" class="form-grid" autocomplete="off">' +
              '<div class="field full"><label for="curPass">رمز عبور فعلی <small>(برای تأیید هویت)</small></label><input class="input" id="curPass" type="password" autocomplete="current-password"></div>' +
              '<div class="field"><label for="newUser">نام کاربری جدید <small>(خالی = بدون تغییر)</small></label><input class="input en" id="newUser" type="text" autocomplete="off" style="direction:ltr;text-align:left" placeholder="username"></div>' +
              '<div class="field"><label for="newPass">رمز عبور جدید <small>(حداقل ۴ کاراکتر)</small></label><input class="input" id="newPass" type="password" autocomplete="new-password"></div>' +
              '<div class="field"><label for="newPass2">تکرار رمز عبور جدید</label><input class="input" id="newPass2" type="password" autocomplete="new-password"></div>' +
              '<div class="field" style="justify-content:flex-end"><button type="submit" class="btn btn-primary" id="saveCredBtn">ذخیرهٔ تغییرات ورود</button></div>' +
            '</form>' +
            '<div class="login-error" id="credError" style="margin-top:10px;text-align:right"></div>' +
            '<div class="login-error" id="credOk" style="margin-top:10px;text-align:right;background:var(--green-soft);color:#0b7a46;border-color:#bbe8cf"></div>' +
            '<hr class="divider">' +
            '<h4 style="font-size:13px;font-weight:800;color:var(--ink);margin-bottom:6px">بازگردانی ورود به مقدار پیش‌فرض</h4>' +
            (K.isEn() ? '<p class="help-text" style="margin-bottom:8px">The panel default is username <b>admin</b> and password <b>admin</b>. Use this button to reset back to those values.</p>' : '<p class="help-text" style="margin-bottom:8px">مقدار پیش‌فرض اولیهٔ پنل: نام کاربری <b>admin</b> و رمز عبور <b>admin</b> است. با این دکمه می‌توانید دوباره به همان مقدار برگردید.</p>') +
            '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-ghost btn-sm" id="resetCredBtn">بازگردانی به admin / admin</button></div>' +
          '</div>' +
          '<div class="admin-card">' +
            '<div class="admin-card-head"><div><h3>امنیت ورود</h3><p>چطور از پنل محافظت می‌شود؟</p></div></div>' +
            '<div class="cred-defaults" style="line-height:2.05">' +
              (K.isEn() ? '<p>🔐 The username and password are stored in the browser as a <b>SHA-256 hash</b> and the plain password is never kept anywhere.</p>' : '<p>🔐 نام کاربری و رمز عبور به‌صورت <b>هش SHA-256</b> در مرورگر ذخیره می‌شوند و متن سادهٔ رمز جایی نگه داشته نمی‌شود.</p>') +
              (K.isEn() ? '<p style="margin-top:8px">📱 Your login is kept in <b>sessionStorage</b>; unless you ticked “Remember me”, in which case it stays in localStorage.</p>' : '<p style="margin-top:8px">📱 ورود شما در <b>sessionStorage</b> نگهداری می‌شود؛ مگر گزینهٔ «مرا به خاطر بسپار» را زده باشید که در آن صورت در localStorage می‌ماند.</p>') +
              (K.isEn() ? '<p style="margin-top:8px">⚠️ <b>Honest note:</b> This is a static, browser-side panel; the login only guards the interface, and store data is saved in this same browser. If you ever publish the store online with a server, implement authentication and access control on the server.</p>' : '<p style="margin-top:8px">⚠️ <b>یادداشت صادقانه:</b> این یک پنل استاتیک سمت مرورگر است؛ ورود فقط از رابط کاربری محافظت می‌کند و داده‌های فروشگاه هم در همین مرورگر ذخیره می‌شوند. اگر روزی فروشگاه را روی اینترنت با سرور منتشر کردید، حتماً احراز هویت و کنترل دسترسی را سمت سرور پیاده کنید.</p>') +
            '</div>' +
            '<hr class="divider">' +
            '<h4 style="font-size:13px;font-weight:800;color:var(--ink);margin-bottom:6px">وضعیت نشست فعلی</h4>' +
            '<p class="help-text">برای خروج کامل از پنل از دکمهٔ «خروج از پنل» در پایین منوی کناری استفاده کنید.</p>' +
          '</div>' +
        '</div>';

      function showCredErr(msg) {
        var el = document.getElementById('credError');
        el.textContent = msg;
        el.classList.add('show');
        document.getElementById('credOk').classList.remove('show');
      }
      function showCredOk(msg) {
        var el = document.getElementById('credOk');
        el.textContent = msg;
        el.classList.add('show');
        document.getElementById('credError').classList.remove('show');
      }

      document.getElementById('credForm').addEventListener('submit', function (e) { e.preventDefault(); document.getElementById('saveCredBtn').click(); });
      document.getElementById('saveCredBtn').addEventListener('click', function (e) {
        e.preventDefault();
        var cur = document.getElementById('curPass').value;
        var nu = document.getElementById('newUser').value.trim();
        var np = document.getElementById('newPass').value;
        var np2 = document.getElementById('newPass2').value;
        if (!cur) { showCredErr('رمز عبور فعلی را وارد کنید.'); return; }
        if (!nu && !np) { showCredErr('نام کاربری یا رمز عبور جدید را وارد کنید.'); return; }
        if (np && np.length < 4) { showCredErr('رمز عبور جدید باید حداقل ۴ کاراکتر باشد.'); return; }
        if (np && np !== np2) { showCredErr('رمز عبور جدید با تکرار آن یکسان نیست.'); return; }
        K.sha256Hex(cur).then(function (curHash) {
          var auth = K.getAdminAuth();
          if (curHash !== auth.p) { showCredErr('رمز عبور فعلی اشتباه است.'); return; }
          var jobs = [Promise.resolve(auth.u), Promise.resolve(auth.p)];
          if (nu) jobs[0] = K.sha256Hex(nu);
          if (np) jobs[1] = K.sha256Hex(np);
          Promise.all(jobs).then(function (res) {
            K.lsSet('kb_admin_auth', { u: res[0], p: res[1] });
            document.getElementById('curPass').value = '';
            document.getElementById('newUser').value = '';
            document.getElementById('newPass').value = '';
            document.getElementById('newPass2').value = '';
            showCredOk('اطلاعات ورود با موفقیت به‌روز شد. از این پس با اطلاعات جدید وارد شوید.');
            K.toast('اطلاعات ورود به‌روز شد', 'ok');
          });
        });
      });

      document.getElementById('resetCredBtn').addEventListener('click', function () {
        confirmModal(K.en('Restore Login Credentials'), K.isEn() ? 'The panel username and password will reset to the default <b>admin / admin</b>. Continue?' : 'نام کاربری و رمز عبور پنل به حالت پیش‌فرض <b>admin / admin</b> برمی‌گردد. ادامه می‌دهید؟', K.en('Restore'), function () {
          K.lsDel('kb_admin_auth');
          showCredOk('اطلاعات ورود به حالت پیش‌فرض admin / admin بازگشت.');
          K.toast('اطلاعات ورود به admin / admin بازگشت', 'ok');
        }, true);
      });
    }

    /* ---------- renderers map ---------- */
    var RENDERERS = {
      dashboard: renderDashboard,
      products: renderProducts,
      orders: renderOrders,
      customers: renderCustomers,
      slides: renderSlides,
      blog: renderBlog,
      backup: renderBackup,
      settings: renderSettings
    };

    /* ---------- boot ---------- */
    if (hasSession()) enterAdmin();
    else K.go('auth', {}, { replace: true });
  };
})();
