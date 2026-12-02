(function () {
  var env = window.NroEnv || {
    isStatic: true,
    basePath: '',
    assetUrl: function (p) { return p || ''; },
    apiFetch: async function (url, opts) {
      var res = await fetch(url, opts);
      var data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Có lỗi xảy ra.');
      return data;
    }
  };

  var appRoot = document.getElementById('app-root');
  var navEl = document.getElementById('site-navigation');
  var accountEl = document.getElementById('site-account');
  var toastContainer = document.getElementById('toast-container');

  var state = {
    config: null,
    user: null,
    gameCleanup: null
  };

  function asset(p) {
    return env.assetUrl(p);
  }

  function escapeHtml(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeExternalUrl(url) {
    var u = String(url || '').trim();
    if (/^https?:\/\//i.test(u)) return u;
    return '#';
  }

  function navHref(route) {
    var r = String(route || '/');
    if (r.charAt(0) !== '/') r = '/' + r;
    if (env.isStatic) return '#' + r;
    return (env.basePath || '') + r;
  }

  function linkAttrs(route) {
    return 'href="' + escapeHtml(navHref(route)) + '" data-nav data-route="' + escapeHtml(route) + '"';
  }

  function showToast(message, type) {
    if (!toastContainer) return;
    var toast = document.createElement('div');
    toast.className = 'toast' + (type ? ' is-' + type : '');
    toast.textContent = message;
    toastContainer.appendChild(toast);
    setTimeout(function () {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity .25s ease';
      setTimeout(function () {
        if (toast.parentNode) toast.remove();
      }, 260);
    }, 3400);
  }
  window.nroToast = showToast;

  function rewriteContentAssets(html) {
    if (!html) return '';
    try {
      var parser = new DOMParser();
      var doc = parser.parseFromString(String(html), 'text/html');
      doc.querySelectorAll('script, iframe, object, embed').forEach(function (n) { n.remove(); });
      doc.querySelectorAll('*').forEach(function (el) {
        Array.from(el.attributes).forEach(function (attr) {
          if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
        });
      });
      doc.querySelectorAll('img[src]').forEach(function (img) {
        var src = img.getAttribute('src') || '';
        if (/^\/?(?:public\/)?images\//i.test(src)) {
          img.setAttribute('src', asset(src));
        } else if (!/^(https?:\/\/)/i.test(src)) {
          img.removeAttribute('src');
        }
        if (!img.hasAttribute('loading')) img.setAttribute('loading', 'lazy');
      });
      doc.querySelectorAll('a[href]').forEach(function (a) {
        var href = (a.getAttribute('href') || '').trim();
        if (/^(javascript|data|vbscript):/i.test(href)) {
          a.setAttribute('href', '#');
          return;
        }
        if (/^\/(?!\/)/.test(href) && !/^\/?(?:public\/)?(?:images|Assets)\//i.test(href)) {
          a.setAttribute('data-nav', '');
          a.setAttribute('data-route', href);
          a.setAttribute('href', navHref(href));
          a.removeAttribute('target');
        } else if (/^https?:\/\//i.test(href)) {
          a.setAttribute('target', '_blank');
          a.setAttribute('rel', 'noopener noreferrer');
        }
      });
      return doc.body.innerHTML;
    } catch (_err) {
      return String(html).replace(/(["'])\/?(?:public\/)?images\//g, '$1' + asset('/images/'));
    }
  }

  function applyConfigChrome() {
    var cfg = state.config;
    if (!cfg) return;
    var brand = cfg.brand || {};
    var links = cfg.links || {};

    var ageText = document.getElementById('age-notice-text');
    if (ageText && brand.ageNotice) ageText.textContent = brand.ageNotice;

    var brandLogo = document.getElementById('brand-logo-img');
    if (brandLogo && brand.logo) brandLogo.src = asset(brand.logo);

    var footerLogo = document.getElementById('footer-logo-img');
    if (footerLogo && brand.logo) footerLogo.src = asset(brand.logo);

    var footerDesc = document.getElementById('footer-desc');
    if (footerDesc && brand.footerDesc) footerDesc.textContent = brand.footerDesc;

    var footerCopy = document.getElementById('footer-copyright');
    if (footerCopy && brand.copyright) footerCopy.textContent = brand.copyright;

    var footerQuote = document.getElementById('footer-quote');
    if (footerQuote && brand.footerQuote) footerQuote.textContent = brand.footerQuote;

    var footerZalo = document.getElementById('footer-zalo-link');
    if (footerZalo && links.zalo) footerZalo.href = safeExternalUrl(links.zalo);

    var chatbotEl = document.getElementById('nro-chatbot');
    if (chatbotEl) {
      if (links.zalo) chatbotEl.setAttribute('data-zalo', safeExternalUrl(links.zalo));
      if (cfg.chatbot && cfg.chatbot.invite) chatbotEl.setAttribute('data-moi', cfg.chatbot.invite);
    }
  }

  function renderAccountHeader() {
    if (!accountEl) return;
    if (!state.user) {
      accountEl.innerHTML =
        '<a class="button button-outline account-login" ' + linkAttrs('/dang-nhap') + '>' +
        '  <i class="bi bi-person" aria-hidden="true"></i> Đăng nhập' +
        '</a>';
      return;
    }
    var u = state.user;
    accountEl.innerHTML =
      '<details class="account-menu">' +
      '  <summary>' +
      '    <img src="' + escapeHtml(asset(u.avatar || '/images/avatar/traidat.png')) + '" alt="' + escapeHtml(u.characterName || u.username) + '" width="28" height="28">' +
      '    <span>' + escapeHtml(u.characterName || u.username) + '</span>' +
      '    <i class="bi bi-chevron-down" aria-hidden="true"></i>' +
      '  </summary>' +
      '  <div class="account-menu-panel">' +
      '    <div class="account-menu-balance">' +
      '      <i class="bi bi-coin" aria-hidden="true"></i> ' + escapeHtml(Number(u.goldBars || 0).toLocaleString('en-US')) + ' TV • ' + escapeHtml(Number(u.gems || 0).toLocaleString('en-US')) + ' Ngọc' +
      '    </div>' +
      '    <a ' + linkAttrs('/tai-khoan') + '><i class="bi bi-person-badge" aria-hidden="true"></i> Hồ sơ nhân vật</a>' +
      '    <a ' + linkAttrs('/giftcode') + '><i class="bi bi-gift" aria-hidden="true"></i> Đổi Giftcode</a>' +
      '    <a ' + linkAttrs('/bang-xep-hang') + '><i class="bi bi-trophy" aria-hidden="true"></i> Bảng xếp hạng</a>' +
      '    <a ' + linkAttrs('/DoiMatKhau') + '><i class="bi bi-key" aria-hidden="true"></i> Đổi mật khẩu</a>' +
      '    <button type="button" id="header-logout-btn" class="account-logout" style="border:0;width:100%;text-align:left;cursor:pointer;display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:8px;font:inherit;">' +
      '      <i class="bi bi-box-arrow-right" aria-hidden="true"></i> Đăng xuất' +
      '    </button>' +
      '  </div>' +
      '</details>';

    var logoutBtn = document.getElementById('header-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async function () {
        try {
          await env.apiFetch('/api/auth/logout', { method: 'POST' });
          state.user = null;
          renderAccountHeader();
          showToast('Đã đăng xuất tài khoản xem trước.', 'success');
          navigateTo('/');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  function updateActiveNav(routePath) {
    if (navEl) {
      navEl.querySelectorAll('a[data-route]').forEach(function (a) {
        var r = a.getAttribute('data-route');
        var active = r === routePath ||
          (routePath.indexOf('/forum') === 0 && r === '/forum') ||
          (routePath.indexOf('/gioi-thieu') === 0 && r === '/gioi-thieu');
        a.classList.toggle('is-active', !!active);
        if (active) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      });
    }

    document.querySelectorAll('.quick-links a[data-route]').forEach(function (a) {
      var dr = a.getAttribute('data-route') || '';
      var qMatch = (routePath === '/game/index' && dr === '/game/index') ||
        (routePath === '/iphone' && dr === '/iphone') ||
        (routePath === '/vps' && dr === '/vps') ||
        (routePath.indexOf('/tai-game') === 0 && dr.indexOf('/tai-game') === 0 && dr === routePath);
      a.classList.toggle('is-active', !!qMatch);
    });
  }

  function articleCardHtml(item) {
    var artRoute = '/bai-viet/' + encodeURIComponent(item.slug);
    var badgeNew = item.isNew
      ? '<img class="article-card-new" src="' + escapeHtml(asset('/images/gif/new.gif')) + '" alt="Bài mới ghim" width="23" height="12">'
      : '';
    var img = asset(item.image || '/images/cache/thumb-08fae20f4597dfeb.jpg');
    return (
      '<article class="article-card">' +
      '  <a class="article-card-image" ' + linkAttrs(artRoute) + '>' +
      '    <img src="' + escapeHtml(img) + '" alt="' + escapeHtml(item.title) + '" width="1000" height="585" loading="lazy">' +
      '  </a>' +
      '  <div class="article-card-body">' +
      '    <p class="article-card-meta">' +
      '      <strong>' + escapeHtml(item.author || 'Admin') + '</strong>' +
      '      <span>• ' + escapeHtml(item.relativeTime || '') + '</span>' +
      '      <span>• ' + escapeHtml(item.dateDisplay || '') + '</span>' +
      '    </p>' +
      '    <h3 class="article-card-title">' +
      '      <a ' + linkAttrs(artRoute) + '>' + escapeHtml(item.title) + '</a>' +
      '      ' + badgeNew +
      '    </h3>' +
      '    <p class="article-card-excerpt">' + escapeHtml(item.excerpt || '') + '</p>' +
      '    <a class="article-card-read" ' + linkAttrs(artRoute) + '>Đọc bài viết</a>' +
      '  </div>' +
      '</article>'
    );
  }

  function setupCopyButtons(scopeEl) {
    (scopeEl || document).querySelectorAll('[data-copy-text]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var text = btn.getAttribute('data-copy-text') || '';
        var fillId = btn.getAttribute('data-fill-input');
        if (fillId) {
          var inp = document.getElementById(fillId);
          if (inp) inp.value = text;
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).catch(function () {});
        } else {
          var ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          try { document.execCommand('copy'); } catch (_e) {}
          ta.remove();
        }
        showToast('Đã sao chép "' + text + '"!', 'success');
      });
    });
  }

  function setupPasswordToggles(scopeEl) {
    (scopeEl || document).querySelectorAll('[data-toggle-pw]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var targetId = btn.getAttribute('data-toggle-pw');
        var input = document.getElementById(targetId);
        if (!input) return;
        var show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.classList.toggle('is-visible', show);
        btn.setAttribute('aria-label', show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
      });
    });
  }

  async function renderHome() {
    var cfg = state.config || {};
    var hero = cfg.hero || {};
    var links = cfg.links || {};
    var newsRes = await env.apiFetch('/api/articles?category=news&limit=3&page=1');
    var guideRes = await env.apiFetch('/api/articles?category=guide&limit=3&page=1');
    var zaloHref = safeExternalUrl(links.zalo || 'https://zalo.me/g/nmighv153');

    appRoot.innerHTML =
      '<div class="home-page">' +
      '  <section class="home-hero">' +
      '    <img class="home-hero-image" src="' + escapeHtml(asset('/images/banner-hoasen.jpg')) + '" alt="Thế giới Ngọc Rồng Hoa Sen" width="1280" height="720">' +
      '    <div class="home-hero-shade"></div>' +
      '    <div class="home-hero-content">' +
      '      <span class="eyebrow"><i class="bi bi-stars" aria-hidden="true"></i> ' + escapeHtml(hero.eyebrow || 'Chào mừng chiến binh') + '</span>' +
      '      <h1>' + escapeHtml(hero.titleLine1 || 'Hành trình mới') + '<br><span>' + escapeHtml(hero.titleHighlight || 'bắt đầu tại đây') + '</span></h1>' +
      '      <p>' + escapeHtml(hero.subtitle || 'Gia nhập vũ trụ Ngọc Rồng Hoa Sen, gặp gỡ bạn bè, săn Boss huyền thoại và viết nên hành trình của riêng mình.') + '</p>' +
      '      <div class="home-hero-actions">' +
      '        <a class="button button-primary" ' + linkAttrs('/game/index') + '><i class="bi bi-controller" aria-hidden="true"></i> Chơi ngay</a>' +
      '        <a class="button button-zalo" href="' + escapeHtml(zaloHref) + '" target="_blank" rel="noopener noreferrer"><i class="bi bi-people" aria-hidden="true"></i> Nhóm Zalo</a>' +
      '      </div>' +
      '      <div class="home-hero-note"><i class="bi bi-info-circle" aria-hidden="true"></i> ' + escapeHtml(hero.note || 'Chơi vui, an toàn và bảo vệ thông tin tài khoản của bạn.') + '</div>' +
      '    </div>' +
      '  </section>' +
      '  <div class="home-article-sections">' +
      '    <section class="home-article-section" aria-labelledby="home-news-title">' +
      '      <div class="home-article-heading">' +
      '        <div><span class="eyebrow">Cập nhật mới nhất</span><h2 id="home-news-title">Tin tức mới</h2></div>' +
      '        <a class="home-section-link" ' + linkAttrs('/forum') + '>Xem tất cả <i class="bi bi-arrow-right" aria-hidden="true"></i></a>' +
      '      </div>' +
      '      <div class="article-grid">' + newsRes.items.map(articleCardHtml).join('') + '</div>' +
      '    </section>' +
      '    <section class="home-article-section" aria-labelledby="home-intro-title">' +
      '      <div class="home-article-heading">' +
      '        <div><span class="eyebrow">Khám phá máy chủ</span><h2 id="home-intro-title">Giới thiệu</h2></div>' +
      '        <a class="home-section-link" ' + linkAttrs('/gioi-thieu') + '>Xem tất cả <i class="bi bi-arrow-right" aria-hidden="true"></i></a>' +
      '      </div>' +
      '      <div class="article-grid">' + guideRes.items.map(articleCardHtml).join('') + '</div>' +
      '    </section>' +
      '  </div>' +
      '  <section class="community-banner">' +
      '    <div><span class="eyebrow">Cùng nhau phiêu lưu</span><h2>Sẵn sàng trở thành chiến binh?</h2><p>Tham gia nhóm Zalo Ngọc Rồng Hoa Sen để chia sẻ trải nghiệm và nhận hỗ trợ từ Admin.</p></div>' +
      '    <a class="button button-primary" href="' + escapeHtml(zaloHref) + '" target="_blank" rel="noopener noreferrer">Tham gia ngay <i class="bi bi-arrow-right" aria-hidden="true"></i></a>' +
      '  </section>' +
      '</div>';
  }

  function forumUrl(pageOneIdx, tag, q) {
    var ps = new URLSearchParams();
    if (tag && tag !== 'Tất cả') ps.set('tag', tag);
    if (q) ps.set('q', q);
    if (pageOneIdx > 1) ps.set('p', String(pageOneIdx - 1));
    var qs = ps.toString();
    return '/forum' + (qs ? '?' + qs : '');
  }

  async function renderForum(searchParams) {
    var cfg = state.config || {};
    var brand = cfg.brand || {};
    var tag = searchParams.get('tag') || 'Tất cả';
    var q = searchParams.get('q') || '';
    var pZero = searchParams.has('p') ? parseInt(searchParams.get('p'), 10) : NaN;
    var page = !isNaN(pZero) ? Math.max(1, pZero + 1) : Math.max(1, parseInt(searchParams.get('page'), 10) || 1);

    var apiUrl = '/api/articles?category=news&limit=9&page=' + page + '&tag=' + encodeURIComponent(tag) + '&q=' + encodeURIComponent(q);
    var res = await env.apiFetch(apiUrl);
    var tags = ['Tất cả', 'Sự kiện', 'Cập nhật'];

    var pagHtml = '';
    if (res.pagination.totalPages > 1) {
      var pagesLinks = [];
      if (res.pagination.page > 1) {
        pagesLinks.push('<a class="pagination-link" ' + linkAttrs(forumUrl(res.pagination.page - 1, tag, q)) + ' aria-label="Trang trước">&laquo;</a>');
      }
      for (var i = 1; i <= res.pagination.totalPages; i++) {
        if (i === res.pagination.page) {
          pagesLinks.push('<span class="pagination-link pagination-current" aria-current="page">' + i + '</span>');
        } else {
          pagesLinks.push('<a class="pagination-link" ' + linkAttrs(forumUrl(i, tag, q)) + '>' + i + '</a>');
        }
      }
      if (res.pagination.page < res.pagination.totalPages) {
        pagesLinks.push('<a class="pagination-link" ' + linkAttrs(forumUrl(res.pagination.page + 1, tag, q)) + ' aria-label="Trang sau">&raquo;</a>');
      }
      pagHtml = '<nav class="forum-pagination-bar" aria-label="Phân trang tin tức"><div class="pagination">' + pagesLinks.join('') + '</div></nav>';
    }

    appRoot.innerHTML =
      '<section class="forum-layout">' +
      '  <h1 class="page-section-title">Tin tức</h1>' +
      '  <p class="forum-welcome" role="note">' + escapeHtml(brand.welcomeBanner || 'Chào mừng các cư dân đến với Ngọc Rồng Hoa Sen') + '</p>' +
      '  <div class="forum-feature-links">' +
      '    <a ' + linkAttrs('/giftcode') + '>' +
      '      <img src="' + escapeHtml(asset('/images/avatar/6101.gif')) + '" alt="Giftcode" width="48" height="48">' +
      '      <span><strong>Giftcode</strong><small>Tổng hợp Giftcode Ngọc Rồng Hoa Sen mới nhất</small></span>' +
      '    </a>' +
      '    <a ' + linkAttrs('/bang-xep-hang') + '>' +
      '      <img src="' + escapeHtml(asset('/images/avatar/6101.gif')) + '" alt="Bảng Xếp Hạng" width="48" height="48">' +
      '      <span><strong>Bảng Xếp Hạng</strong><small>Bảng Xếp Hạng Sức Mạnh, Nhiệm Vụ &amp; Nạp Coin</small></span>' +
      '    </a>' +
      '  </div>' +
      '  <div class="forum-filter-bar">' +
      '    <div class="filter-pills">' +
      tags.map(function (t) {
        return '<a class="filter-pill' + (tag === t ? ' is-active' : '') + '" ' + linkAttrs(forumUrl(1, t, q)) + '>' + escapeHtml(t) + '</a>';
      }).join('') +
      '    </div>' +
      '    <form class="filter-search" id="forum-search-form">' +
      '      <input type="text" id="forum-search-input" value="' + escapeHtml(q) + '" placeholder="Tìm bài viết...">' +
      '      <button type="submit" class="button button-secondary" style="min-height:38px;padding:6px 14px;">Tìm</button>' +
      '    </form>' +
      '  </div>' +
      (res.items.length
        ? '<div class="article-grid">' + res.items.map(articleCardHtml).join('') + '</div>'
        : '<p class="home-article-empty">Không tìm thấy bài viết phù hợp.</p>') +
      pagHtml +
      '</section>';

    var sf = document.getElementById('forum-search-form');
    if (sf) {
      sf.addEventListener('submit', function (e) {
        e.preventDefault();
        var val = (document.getElementById('forum-search-input').value || '').trim();
        navigateTo(forumUrl(1, tag, val));
      });
    }
  }

  async function renderGuides() {
    var res = await env.apiFetch('/api/articles?category=guide&limit=12&page=1');
    appRoot.innerHTML =
      '<section class="forum-layout">' +
      '  <h1 class="page-section-title">Giới thiệu</h1>' +
      '  <div class="article-grid">' + res.items.map(articleCardHtml).join('') + '</div>' +
      '</section>';
  }

  async function renderArticleDetail(slug) {
    var art;
    try {
      art = await env.apiFetch('/api/articles/' + encodeURIComponent(slug));
    } catch (_e) {
      return renderNotFound();
    }
    document.title = art.title + ' — Ngọc Rồng Hoa Sen';
    var backRoute = art.category === 'guide' ? '/gioi-thieu' : '/forum';
    var backLabel = art.category === 'guide' ? 'Quay lại Giới thiệu' : 'Quay lại Tin tức';
    updateActiveNav(backRoute);

    var emojis = ['😀', '😂', '🥰', '😎', '🔥', '🪷', '🐉', '💎', '⭐', '🎉', '👍', '❤️', '🙏', '💪', '🎮', '⚡'];

    function commentItemHtml(c) {
      return (
        '<div class="post-comment">' +
        '  <img class="post-comment-avatar" src="' + escapeHtml(asset(c.avatar || '/images/avatar/traidat.png')) + '" alt="' + escapeHtml(c.author) + '" width="40" height="40">' +
        '  <div class="post-comment-main">' +
        '    <div class="post-comment-header">' +
        '      <span class="post-comment-author">' + escapeHtml(c.author) + '</span>' +
        '      <span class="post-comment-time">' + escapeHtml(c.time) + '</span>' +
        '    </div>' +
        '    <div class="post-comment-content">' + escapeHtml(c.content) + '</div>' +
        '  </div>' +
        '</div>'
      );
    }

    var composerHtml = state.user
      ? '<div class="comment-error" id="comment-error"></div>' +
        '<form class="comment-composer" id="comment-form">' +
        '  <div class="emoji-picker" id="emoji-picker" role="listbox" aria-label="Chọn emoji">' +
        emojis.map(function (em) {
          return '<span role="button" tabindex="0" data-emoji="' + escapeHtml(em) + '">' + escapeHtml(em) + '</span>';
        }).join('') +
        '  </div>' +
        '  <button type="button" class="emoji-button" id="emoji-toggle" aria-label="Chèn emoji">😊</button>' +
        '  <textarea class="comment-input" id="comment-content" rows="2" maxlength="400" placeholder="Viết bình luận của bạn (2 - 400 ký tự)..."></textarea>' +
        '  <button type="submit" class="button button-primary">Gửi</button>' +
        '</form>'
      : '<p class="comment-login-note">Bạn cần <a ' + linkAttrs('/dang-nhap') + '>Đăng nhập</a> chế độ xem trước để gửi bình luận.</p>';

    appRoot.innerHTML =
      '<section class="post-page">' +
      '  <div class="return-bar"><a class="home-section-link" ' + linkAttrs(backRoute) + '><i class="bi bi-arrow-left" aria-hidden="true"></i> ' + escapeHtml(backLabel) + '</a></div>' +
      '  <article class="about-article">' +
      '    <header class="about-article-heading">' +
      '      <img class="about-article-author-avatar" src="' + escapeHtml(asset(art.authorAvatar || '/images/avatar/6101.gif')) + '" alt="' + escapeHtml(art.author || 'Admin') + '" width="44" height="44">' +
      '      <div>' +
      '        <p class="article-card-meta"><strong>' + escapeHtml(art.author || 'Admin') + '</strong><span>• ' + escapeHtml(art.relativeTime || '') + '</span><span>• ' + escapeHtml(art.dateDisplay || '') + '</span></p>' +
      '        <h1>' + escapeHtml(art.title) + '</h1>' +
      '      </div>' +
      '    </header>' +
      '    <div class="post-rich-content">' + rewriteContentAssets(art.contentHtml) + '</div>' +
      '    <hr style="border:0;border-top:1px solid var(--line);margin:24px 0 18px;">' +
      '    <section class="post-comments" aria-label="Bình luận bài viết">' +
      '      <h2>Bình luận (<span id="comment-count">' + art.comments.length + '</span>)</h2>' +
      '      <div class="post-comment-list" id="comment-list">' +
      (art.comments.length ? art.comments.map(commentItemHtml).join('') : '<p class="comment-login-note" id="empty-comments-note">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ!</p>') +
      '      </div>' +
      '      <div class="box_comment_new">' + composerHtml + '</div>' +
      '    </section>' +
      '  </article>' +
      '</section>';

    var picker = document.getElementById('emoji-picker');
    var toggle = document.getElementById('emoji-toggle');
    var textarea = document.getElementById('comment-content');
    if (toggle && picker && textarea) {
      toggle.addEventListener('click', function () {
        picker.classList.toggle('is-open');
      });
      picker.querySelectorAll('[data-emoji]').forEach(function (sp) {
        function insertEm() {
          textarea.value += sp.getAttribute('data-emoji') || '';
          picker.classList.remove('is-open');
          textarea.focus();
        }
        sp.addEventListener('click', insertEm);
        sp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            insertEm();
          }
        });
      });
    }

    var form = document.getElementById('comment-form');
    if (form) {
      form.addEventListener('submit', async function (e) {
        e.preventDefault();
        var errBox = document.getElementById('comment-error');
        errBox.style.display = 'none';
        try {
          var data = await env.apiFetch('/api/articles/' + encodeURIComponent(art.slug) + '/comments', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ content: textarea.value })
          });
          textarea.value = '';
          var emptyNote = document.getElementById('empty-comments-note');
          if (emptyNote) emptyNote.remove();
          document.getElementById('comment-list').insertAdjacentHTML('afterbegin', commentItemHtml(data.comment));
          var cnt = document.getElementById('comment-count');
          cnt.textContent = String(Number(cnt.textContent || 0) + 1);
          showToast('Đã đăng bình luận!', 'success');
        } catch (err) {
          errBox.textContent = err.message;
          errBox.style.display = 'block';
        }
      });
    }
  }

  async function renderGiftcodes() {
    var res = await env.apiFetch('/api/giftcodes');
    var redeemHint = state.user
      ? 'Nhân vật nhận thưởng: <strong>' + escapeHtml(state.user.characterName) + '</strong> • Bấm vào mã bên dưới để sao chép nhanh'
      : 'Bấm vào mã để sao chép hoặc <a ' + linkAttrs('/dang-nhap') + ' style="color:var(--purple-700);font-weight:700;">Đăng nhập</a> chế độ xem trước để lưu và nhận quà';

    appRoot.innerHTML =
      '<section class="giftcode-page">' +
      '  <h1 class="page-section-title">Giftcode</h1>' +
      '  <div class="giftcode-redeem-box">' +
      '    <div style="flex:1 1 240px;">' +
      '      <strong style="color:var(--ink);">Nhập mã Giftcode tại web</strong>' +
      '      <div style="color:var(--muted);font-size:13px;">' + redeemHint + '</div>' +
      '    </div>' +
      '    <form class="giftcode-redeem-form" id="redeem-form">' +
      '      <input type="text" id="redeem-input" placeholder="Nhập mã giftcode..." autocomplete="off">' +
      '      <button class="button button-primary" type="submit">Nhận quà</button>' +
      '    </form>' +
      '  </div>' +
      '  <div class="giftcode-panel">' +
      res.items.map(function (g) {
        var pill = g.redeemed ? '<span class="giftcode-status-pill">Đã nhận</span>' : '';
        return (
          '<article class="giftcode-post" data-giftcode-card="' + escapeHtml(String(g.code).toLowerCase()) + '">' +
          '  <div class="giftcode-post-header">' +
          '    <img class="giftcode-avatar" src="' + escapeHtml(asset(g.authorAvatar || '/images/avatar/6101.gif')) + '" alt="' + escapeHtml(g.author || 'Admin') + '" width="44" height="44">' +
          '    <div class="giftcode-author-info">' +
          '      <span class="giftcode-author">' + escapeHtml(g.author || 'Admin') + '</span>' +
          '      <div class="giftcode-meta"><span>' + escapeHtml(g.timeAgo || 'Đang phát hành') + '</span></div>' +
          '    </div>' +
          pill +
          '    <button type="button" class="giftcode-code" data-copy-text="' + escapeHtml(g.code) + '" data-fill-input="redeem-input" title="Bấm để sao chép và điền mã">' + escapeHtml(g.code) + '</button>' +
          '  </div>' +
          '  <div class="giftcode-post-content">' +
          '    <div class="giftcode-item-list">' +
          (g.items || []).map(function (it) {
            return (
              '<div class="giftcode-item">' +
              '  <img class="giftcode-item-icon" src="' + escapeHtml(asset(it.icon || '/images/icons/item-missing.png')) + '" alt="' + escapeHtml(it.name) + '" width="24" height="24" loading="lazy">' +
              '  <span>' + escapeHtml(it.name) + (it.qty ? ' ' + escapeHtml(it.qty) : '') + '</span>' +
              '</div>'
            );
          }).join('') +
          '    </div>' +
          '  </div>' +
          '</article>'
        );
      }).join('') +
      '  </div>' +
      '</section>';

    setupCopyButtons(appRoot);

    var rForm = document.getElementById('redeem-form');
    if (rForm) {
      rForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var inp = document.getElementById('redeem-input');
        var code = inp ? inp.value.trim() : '';
        if (!code) {
          showToast('Bạn chưa nhập mã Giftcode.', 'error');
          return;
        }
        try {
          var data = await env.apiFetch('/api/giftcodes/redeem', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code: code })
          });
          if (data.user) state.user = data.user;
          showToast(data.message || 'Nhận Giftcode thành công!', 'success');
          renderGiftcodes();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  async function renderRankings(searchParams) {
    var q = searchParams.get('q') || '';
    var res = await env.apiFetch('/api/rankings');

    appRoot.innerHTML =
      '<section class="bxh-page">' +
      '  <div class="ranking-heading">' +
      '    <h1 class="page-section-title">Bảng Xếp Hạng</h1>' +
      '    <div class="filter-search">' +
      '      <input type="text" id="bxh-search-input" value="' + escapeHtml(q) + '" placeholder="Tìm nhân vật trong BXH...">' +
      '    </div>' +
      '  </div>' +
      '  <div class="bxh-grid">' +
      res.boards.map(function (b) {
        return (
          '<article class="bxh-box" id="' + escapeHtml(b.id) + '">' +
          '  <h2>' + escapeHtml(b.title) + '</h2>' +
          (b.note ? '<p class="ranking-note">' + escapeHtml(b.note) + '</p>' : '') +
          '  <div class="ranking-table-wrap">' +
          '    <table class="ranking-table ranking-contribution-table ranking-score-table">' +
          '      <thead>' +
          '        <tr>' +
          '          <th>Top</th>' +
          '          <th>Avatar</th>' +
          '          <th><span class="ranking-th-day-du">Tên nhân vật</span><span class="ranking-th-gon">Tên</span></th>' +
          '          <th><span class="ranking-th-day-du">' + escapeHtml(b.scoreLabel || 'Điểm') + '</span><span class="ranking-th-gon">' + escapeHtml(b.scoreShort || 'Điểm') + '</span></th>' +
          '          <th>Phần thưởng</th>' +
          '        </tr>' +
          '      </thead>' +
          '      <tbody>' +
          (b.entries.length ? b.entries.map(function (r) {
            var posCls = r.rank <= 3 ? ' ranking-position-' + r.rank : '';
            var rwHtml = (r.rewards && r.rewards.length)
              ? '<div class="ranking-reward-grid" style="--cot:' + Number(r.cols || 3) + '">' +
                r.rewards.map(function (rw) {
                  return '<span class="ranking-reward-item" title="' + escapeHtml(rw.name) + '"><img class="ranking-reward-icon" src="' + escapeHtml(asset(rw.icon)) + '" alt="' + escapeHtml(rw.name) + '" width="32" height="32"><span>' + escapeHtml(rw.qty || rw.name) + '</span></span>';
                }).join('') +
                '</div>'
              : '<span class="ranking-reward-empty">-</span>';
            return (
              '<tr data-char="' + escapeHtml(r.name) + '">' +
              '  <td class="ranking-position' + posCls + '">' + Number(r.rank) + '</td>' +
              '  <td class="ranking-avatar"><img src="' + escapeHtml(asset(r.avatar || '/images/avatar/traidat.png')) + '" alt="' + escapeHtml(r.name) + '" width="40" height="40" loading="lazy"></td>' +
              '  <td class="ranking-character-name">' + escapeHtml(r.name) + '</td>' +
              '  <td class="ranking-score">' + escapeHtml(r.score) + '</td>' +
              '  <td class="ranking-reward-cell">' + rwHtml + '</td>' +
              '</tr>'
            );
          }).join('') : '<tr><td colspan="5" style="padding:20px;color:var(--muted);">Chưa có dữ liệu xếp hạng.</td></tr>') +
          '      </tbody>' +
          '    </table>' +
          '  </div>' +
          '</article>'
        );
      }).join('') +
      '  </div>' +
      '</section>';

    var searchInp = document.getElementById('bxh-search-input');
    function filterRows(term) {
      var needle = String(term || '').toLowerCase().trim();
      appRoot.querySelectorAll('tr[data-char]').forEach(function (tr) {
        var name = (tr.getAttribute('data-char') || '').toLowerCase();
        tr.style.display = (!needle || name.indexOf(needle) !== -1) ? '' : 'none';
      });
    }
    if (searchInp) {
      if (q) filterRows(q);
      searchInp.addEventListener('input', function () {
        filterRows(searchInp.value);
      });
    }
  }

  async function renderFeedback() {
    var res = await env.apiFetch('/api/feedback');
    var authorField = state.user
      ? '<p style="margin:0 0 8px;color:var(--muted);font-size:13px;">Đang gửi với tên nhân vật: <strong>' + escapeHtml(state.user.characterName) + '</strong></p>'
      : '<label class="form-field"><span>Tên nhân vật (không bắt buộc)</span><input type="text" id="fb-author" maxlength="25" placeholder="Chiến binh ẩn danh"></label>';

    appRoot.innerHTML =
      '<section class="feedback-page">' +
      '  <h1 class="page-section-title">Góp ý &amp; Báo lỗi</h1>' +
      '  <div class="feedback-layout">' +
      '    <article class="feedback-card">' +
      '      <h2 style="font-size:18px;margin:0 0 12px;">Gửi góp ý tới Admin</h2>' +
      '      <form id="feedback-form">' +
      authorField +
      '        <label class="form-field"><span>Chủ đề</span>' +
      '          <select id="fb-category">' +
      '            <option value="Đề xuất tính năng">Đề xuất tính năng</option>' +
      '            <option value="Báo lỗi game / web">Báo lỗi game / web</option>' +
      '            <option value="Cân bằng sức mạnh & Boss">Cân bằng sức mạnh &amp; Boss</option>' +
      '            <option value="Sự kiện & Giftcode">Sự kiện &amp; Giftcode</option>' +
      '          </select>' +
      '        </label>' +
      '        <label class="form-field"><span>Tiêu đề</span><input type="text" id="fb-title" minlength="4" maxlength="100" placeholder="Tóm tắt ngắn gọn ý kiến..." required></label>' +
      '        <label class="form-field"><span>Nội dung chi tiết</span><textarea id="fb-content" rows="4" minlength="10" maxlength="1000" placeholder="Mô tả chi tiết góp ý hoặc lỗi gặp phải..." required></textarea></label>' +
      '        <button class="button button-primary" type="submit"><i class="bi bi-send-fill" aria-hidden="true"></i> Gửi góp ý</button>' +
      '      </form>' +
      '    </article>' +
      '    <div class="feedback-list" id="feedback-list">' +
      res.items.map(function (fb) {
        var done = fb.status === 'Đã phản hồi' || fb.status === 'Đã xử lý';
        return (
          '<article class="feedback-item">' +
          '  <div class="feedback-item-head">' +
          '    <strong>' + escapeHtml(fb.title) + '</strong>' +
          '    <span class="feedback-badge' + (done ? ' is-done' : '') + '">' + escapeHtml(fb.status || 'Đang tiếp nhận') + '</span>' +
          '  </div>' +
          '  <div style="color:var(--muted);font-size:12px;margin-bottom:6px;"><strong>' + escapeHtml(fb.author) + '</strong> • ' + escapeHtml(fb.category) + '</div>' +
          '  <p style="margin:0;color:#543236;">' + escapeHtml(fb.content) + '</p>' +
          (fb.reply ? '<div class="feedback-reply"><strong>Admin:</strong> ' + escapeHtml(fb.reply) + '</div>' : '') +
          '</article>'
        );
      }).join('') +
      '    </div>' +
      '  </div>' +
      '</section>';

    var fbForm = document.getElementById('feedback-form');
    if (fbForm) {
      fbForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var auInp = document.getElementById('fb-author');
        try {
          var resPost = await env.apiFetch('/api/feedback', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              author: auInp ? auInp.value : '',
              category: document.getElementById('fb-category').value,
              title: document.getElementById('fb-title').value,
              content: document.getElementById('fb-content').value
            })
          });
          showToast(resPost.message || 'Gửi góp ý thành công!', 'success');
          renderFeedback();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  function renderAuth(routePath, searchParams) {
    if (state.user) {
      var u = state.user;
      var codesHtml = (u.redeemedCodes && u.redeemedCodes.length)
        ? u.redeemedCodes.map(function (c) { return '<span class="feedback-badge is-done">' + escapeHtml(c) + '</span>'; }).join(' ')
        : '<span style="color:var(--muted);font-size:13px;">Chưa nhận Giftcode nào.</span>';

      appRoot.innerHTML =
        '<section class="auth-container" style="max-width:680px;">' +
        '  <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;flex-wrap:wrap;">' +
        '    <img src="' + escapeHtml(asset(u.avatar || '/images/avatar/traidat.png')) + '" alt="' + escapeHtml(u.characterName) + '" width="58" height="58" style="border-radius:50%;border:2px solid var(--line);object-fit:cover;">' +
        '    <div style="flex:1;min-width:180px;">' +
        '      <span class="eyebrow">Hồ sơ chiến binh (Xem trước)</span>' +
        '      <h1 style="margin:2px 0;">' + escapeHtml(u.characterName) + '</h1>' +
        '    </div>' +
        '    <span class="feedback-badge is-done">GitHub Pages Demo</span>' +
        '  </div>' +
        '  <div class="account-overview-grid">' +
        '    <div class="stat-tile"><small>Tài khoản</small><strong>' + escapeHtml(u.username) + '</strong></div>' +
        '    <div class="stat-tile"><small>Hành tinh</small><strong>' + escapeHtml(u.planet || 'Trái Đất') + '</strong></div>' +
        '    <div class="stat-tile"><small>Thỏi vàng / Ngọc</small><strong style="color:var(--purple-700);">' + escapeHtml(Number(u.goldBars || 0).toLocaleString('en-US')) + ' TV • ' + escapeHtml(Number(u.gems || 0).toLocaleString('en-US')) + ' Ngọc</strong></div>' +
        '    <div class="stat-tile"><small>Sức mạnh</small><strong>' + escapeHtml(u.power || '2,450,000,000') + '</strong></div>' +
        '  </div>' +
        '  <div style="margin-top:16px;"><strong style="font-size:13.5px;color:var(--ink);">Giftcode đã nhận trên trình duyệt:</strong><div style="margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;">' + codesHtml + '</div></div>' +
        '  <hr style="border:0;border-top:1px solid var(--line);margin:20px 0;">' +
        '  <h2 style="font-size:17px;margin:0 0 10px;">Đổi mật khẩu (lưu trên trình duyệt)</h2>' +
        '  <form id="pw-change-form">' +
        '    <label class="form-field"><span>Mật khẩu hiện tại (bỏ trống nếu đang dùng nút xem trước mặc định)</span><input type="password" id="old-pw" autocomplete="current-password"></label>' +
        '    <label class="form-field"><span>Mật khẩu mới</span><input type="password" id="new-pw" minlength="4" maxlength="30" autocomplete="new-password" required></label>' +
        '    <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:4px;">' +
        '      <button type="submit" class="button button-primary"><i class="bi bi-key" aria-hidden="true"></i> Cập nhật mật khẩu</button>' +
        '      <button type="button" id="account-logout-btn" class="button button-outline-dark"><i class="bi bi-box-arrow-right" aria-hidden="true"></i> Đăng xuất</button>' +
        '    </div>' +
        '  </form>' +
        '  <p class="auth-note"><i class="bi bi-info-circle" aria-hidden="true"></i> Bản tĩnh trên GitHub Pages lưu dữ liệu xem trước trong trình duyệt của bạn. Các tính năng kết nối MySQL &amp; Nạp ATM/Thẻ cào chạy trên phiên bản PHP/VPS.</p>' +
        '</section>';

      var pwForm = document.getElementById('pw-change-form');
      if (pwForm) {
        pwForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          try {
            var res = await env.apiFetch('/api/auth/password', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                oldPassword: document.getElementById('old-pw').value,
                newPassword: document.getElementById('new-pw').value
              })
            });
            showToast(res.message || 'Đã cập nhật mật khẩu!', 'success');
            document.getElementById('old-pw').value = '';
            document.getElementById('new-pw').value = '';
          } catch (err) {
            showToast(err.message, 'error');
          }
        });
      }

      var loBtn = document.getElementById('account-logout-btn');
      if (loBtn) {
        loBtn.addEventListener('click', async function () {
          await env.apiFetch('/api/auth/logout', { method: 'POST' });
          state.user = null;
          renderAccountHeader();
          showToast('Đã đăng xuất!', 'success');
          renderAuth('/dang-nhap', new URLSearchParams());
        });
      }
      return;
    }

    var mode = (routePath === '/dang-ky' || routePath === '/Register' || searchParams.get('tab') === 'register') ? 'register' : 'login';

    appRoot.innerHTML =
      '<section class="auth-container">' +
      '  <div class="auth-tabs">' +
      '    <button type="button" class="auth-tab' + (mode === 'login' ? ' is-active' : '') + '" data-auth-tab="login">Đăng nhập</button>' +
      '    <button type="button" class="auth-tab' + (mode === 'register' ? ' is-active' : '') + '" data-auth-tab="register">Đăng ký mới</button>' +
      '  </div>' +
      '  <span class="eyebrow">' + (mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản mới') + '</span>' +
      '  <h1>' + (mode === 'login' ? 'Đăng nhập Ngọc Rồng Hoa Sen' : 'Đăng ký Ngọc Rồng Hoa Sen') + '</h1>' +
      '  <p class="auth-description">' +
      (mode === 'login'
        ? 'Đăng nhập chế độ xem trước để nhận Giftcode, đổi hồ sơ và bình luận bài viết trên GitHub Pages.'
        : 'Tạo tài khoản xem trước cục bộ trên trình duyệt để trải nghiệm cổng thông tin Ngọc Rồng Hoa Sen.') +
      '  </p>' +
      (mode === 'login'
        ? '<form id="login-form">' +
          '  <label class="form-field"><span>Tài khoản</span><input type="text" id="login-username" minlength="4" maxlength="20" placeholder="Nhập tài khoản..." autocomplete="username" required></label>' +
          '  <label class="form-field"><span>Mật khẩu</span><span class="password-field"><input type="password" id="login-password" minlength="4" maxlength="30" autocomplete="current-password" required><button type="button" class="toggle-password" data-toggle-pw="login-password" aria-label="Hiện mật khẩu"><svg class="eye-icon eye-icon-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg><svg class="eye-icon eye-icon-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.7A11 11 0 0 1 22 12s-1.5 2.8-4.2 4.6"/><path d="M6.4 6.4C3.5 8.4 2 12 2 12s3.5 6.5 10 6.5a10.4 10.4 0 0 0 4.5-1"/></svg></button></span></label>' +
          '  <button type="submit" class="button button-primary"><i class="bi bi-box-arrow-in-right" aria-hidden="true"></i> Đăng nhập</button>' +
          '  <button type="button" id="demo-login-btn" class="button button-secondary"><i class="bi bi-lightning-charge" aria-hidden="true"></i> Vào nhanh xem trước (HoaSenWar)</button>' +
          '</form>'
        : '<form id="register-form">' +
          '  <label class="form-field"><span>Tài khoản</span><input type="text" id="reg-username" minlength="4" maxlength="20" placeholder="4-20 ký tự chữ hoặc số" autocomplete="username" required></label>' +
          '  <label class="form-field"><span>Tên nhân vật</span><input type="text" id="reg-character" minlength="2" maxlength="20" placeholder="Tên hiển thị trong cổng web" required></label>' +
          '  <label class="form-field"><span>Hành tinh yêu thích</span><select id="reg-planet"><option value="Trái Đất">Trái Đất</option><option value="Namếc">Namếc</option><option value="Xayda">Xayda</option></select></label>' +
          '  <label class="form-field"><span>Mật khẩu</span><span class="password-field"><input type="password" id="reg-password" minlength="4" maxlength="30" autocomplete="new-password" required><button type="button" class="toggle-password" data-toggle-pw="reg-password" aria-label="Hiện mật khẩu"><svg class="eye-icon eye-icon-open" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/></svg><svg class="eye-icon eye-icon-closed" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.7A11 11 0 0 1 22 12s-1.5 2.8-4.2 4.6"/><path d="M6.4 6.4C3.5 8.4 2 12 2 12s3.5 6.5 10 6.5a10.4 10.4 0 0 0 4.5-1"/></svg></button></span></label>' +
          '  <label class="form-field"><span>Nhập lại mật khẩu</span><input type="password" id="reg-repassword" minlength="4" maxlength="30" autocomplete="new-password" required></label>' +
          '  <button type="submit" class="button button-primary"><i class="bi bi-person-plus" aria-hidden="true"></i> Tạo tài khoản xem trước</button>' +
          '</form>') +
      '  <p class="auth-note"><i class="bi bi-shield-check" aria-hidden="true"></i> Bảo mật bản tĩnh: Không lưu mật khẩu Admin mặc định dưới dạng văn bản thuần. Bạn có thể bấm "Vào nhanh xem trước" hoặc tạo tài khoản mới trên trình duyệt.</p>' +
      '</section>';

    setupPasswordToggles(appRoot);

    appRoot.querySelectorAll('[data-auth-tab]').forEach(function (tabBtn) {
      tabBtn.addEventListener('click', function () {
        var nextMode = tabBtn.getAttribute('data-auth-tab');
        renderAuth(nextMode === 'register' ? '/dang-ky' : '/dang-nhap', new URLSearchParams());
      });
    });

    var demoBtn = document.getElementById('demo-login-btn');
    if (demoBtn) {
      demoBtn.addEventListener('click', async function () {
        try {
          var res = await env.apiFetch('/api/auth/demo', { method: 'POST' });
          state.user = res.user;
          renderAccountHeader();
          showToast(res.message || 'Đã bật chế độ xem trước!', 'success');
          navigateTo('/tai-khoan');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    var loginForm = document.getElementById('login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        try {
          var res = await env.apiFetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: document.getElementById('login-username').value,
              password: document.getElementById('login-password').value
            })
          });
          state.user = res.user;
          renderAccountHeader();
          showToast(res.message || 'Đăng nhập thành công!', 'success');
          navigateTo('/tai-khoan');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }

    var regForm = document.getElementById('register-form');
    if (regForm) {
      regForm.addEventListener('submit', async function (e) {
        e.preventDefault();
        var p1 = document.getElementById('reg-password').value;
        var p2 = document.getElementById('reg-repassword').value;
        if (p1 !== p2) {
          showToast('Mật khẩu nhập lại không khớp.', 'error');
          return;
        }
        try {
          var res = await env.apiFetch('/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: document.getElementById('reg-username').value,
              characterName: document.getElementById('reg-character').value,
              planet: document.getElementById('reg-planet').value,
              password: p1
            })
          });
          state.user = res.user;
          renderAccountHeader();
          showToast(res.message || 'Tạo tài khoản thành công!', 'success');
          navigateTo('/tai-khoan');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  }

  function mountMiniGame(canvas, loadingBar, loadingText, progressBar, container) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return function () {};
    var playerName = state.user ? state.user.characterName : 'Chiến Binh Hoa Sen';

    var progress = 0;
    var started = false;
    var rafId = 0;
    var W = canvas.width;
    var H = canvas.height;
    var groundY = H - 86;

    var player = { x: 160, y: groundY - 56, vx: 0, vy: 0, dir: 1, frame: 0, hp: 100, ki: 100, score: 0, name: playerName };
    var keys = {};
    var blasts = [];
    var dragonBalls = [];
    var petals = [];
    var particles = [];

    for (var i = 0; i < 24; i++) {
      petals.push({
        x: Math.random() * W,
        y: Math.random() * (H - 120),
        r: Math.random() * 4 + 3,
        vx: -0.4 - Math.random() * 0.5,
        vy: 0.3 + Math.random() * 0.5,
        rot: Math.random() * Math.PI * 2,
        a: 0.4 + Math.random() * 0.45
      });
    }

    function spawnBall() {
      dragonBalls.push({
        x: Math.random() * (W - 140) + 70,
        y: groundY - 35 - Math.random() * 140,
        stars: Math.floor(Math.random() * 7) + 1,
        bob: Math.random() * Math.PI * 2
      });
    }
    for (var b = 0; b < 5; b++) spawnBall();

    function fireKi() {
      if (player.ki < 10) return;
      player.ki = Math.max(0, player.ki - 10);
      blasts.push({ x: player.x + (player.dir > 0 ? 34 : -34), y: player.y + 20, vx: player.dir * 11, life: 70 });
      for (var k = 0; k < 8; k++) {
        particles.push({ x: player.x + player.dir * 26, y: player.y + 20, vx: (Math.random() - 0.5) * 4 + player.dir * 2, vy: (Math.random() - 0.5) * 4, life: 22, color: '#ffe38c' });
      }
    }

    function onKeyDown(e) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].indexOf(e.code) !== -1) {
        e.preventDefault();
      }
      keys[e.code] = true;
      if ((e.code === 'Space' || e.code === 'KeyJ') && started) fireKi();
    }
    function onKeyUp(e) { keys[e.code] = false; }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    var fsBtn = document.getElementById('unity-fullscreen-button');
    if (fsBtn && container) {
      fsBtn.addEventListener('click', function () {
        if (!document.fullscreenElement) container.requestFullscreen().catch(function () {});
        else document.exitFullscreen().catch(function () {});
      });
    }

    var kbToggle1 = document.getElementById('mobile-keyboard-button');
    var kbToggle2 = document.getElementById('mobile-keyboard-footer-button');
    var vpadBar = document.getElementById('vpad-bar');
    [kbToggle1, kbToggle2].forEach(function (btn) {
      if (btn && vpadBar) btn.addEventListener('click', function () { vpadBar.hidden = !vpadBar.hidden; });
    });

    if (vpadBar) {
      vpadBar.querySelectorAll('[data-vkey]').forEach(function (btn) {
        var code = btn.getAttribute('data-vkey');
        function down(e) { e.preventDefault(); keys[code] = true; if (code === 'Space' && started) fireKi(); }
        function up(e) { e.preventDefault(); keys[code] = false; }
        btn.addEventListener('touchstart', down, { passive: false });
        btn.addEventListener('touchend', up, { passive: false });
        btn.addEventListener('mousedown', down);
        btn.addEventListener('mouseup', up);
        btn.addEventListener('mouseleave', up);
      });
    }

    var loaderTimer = setInterval(function () {
      progress += Math.random() * 24 + 14;
      if (progress >= 100) {
        progress = 100;
        clearInterval(loaderTimer);
        if (progressBar) progressBar.style.width = '100%';
        if (loadingText) loadingText.textContent = 'Sẵn sàng! Đang vào Vũ Trụ Hoa Sen...';
        setTimeout(function () {
          if (loadingBar) loadingBar.style.display = 'none';
          started = true;
        }, 220);
      } else {
        if (progressBar) progressBar.style.width = Math.round(progress) + '%';
        if (loadingText) loadingText.textContent = 'Đang tải thế giới Ngọc Rồng Hoa Sen... ' + Math.round(progress) + '%';
      }
    }, 65);

    function drawWarrior(x, y, dir, frame) {
      ctx.save();
      ctx.translate(x, y);
      if (dir < 0) ctx.scale(-1, 1);

      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(0, 54, 22, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      var bob = Math.sin(frame * 0.22) * 2.5;
      ctx.fillStyle = '#d4332a';
      ctx.fillRect(-13, 18 + bob, 26, 22);
      ctx.fillStyle = '#8b1623';
      ctx.fillRect(-13, 32 + bob, 26, 6);
      ctx.fillStyle = '#ffe5bc';
      ctx.beginPath();
      ctx.arc(0, 7 + bob, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#231419';
      ctx.beginPath();
      ctx.moveTo(-14, 4 + bob);
      ctx.lineTo(-19, -8 + bob);
      ctx.lineTo(-5, -3 + bob);
      ctx.lineTo(0, -14 + bob);
      ctx.lineTo(6, -3 + bob);
      ctx.lineTo(18, -7 + bob);
      ctx.lineTo(13, 5 + bob);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#1e1015';
      ctx.fillRect(4, 5 + bob, 3, 4);
      ctx.fillStyle = '#f2c14e';
      ctx.fillRect(-10, 40 + bob, 8, 12);
      ctx.fillRect(2, 40 + bob, 8, 12);
      ctx.restore();

      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe8ae';
      ctx.fillText(player.name, x, y - 22);
    }

    function drawLoop() {
      rafId = requestAnimationFrame(drawLoop);
      if (!started) return;

      if (keys['ArrowLeft'] || keys['KeyA']) { player.vx = -4.8; player.dir = -1; player.frame++; }
      else if (keys['ArrowRight'] || keys['KeyD']) { player.vx = 4.8; player.dir = 1; player.frame++; }
      else { player.vx *= 0.8; }

      if ((keys['ArrowUp'] || keys['KeyW']) && player.y >= groundY - 58) player.vy = -12.5;
      player.vy += 0.62;
      player.x = Math.max(40, Math.min(W - 40, player.x + player.vx));
      player.y += player.vy;
      if (player.y > groundY - 56) { player.y = groundY - 56; player.vy = 0; }
      player.ki = Math.min(100, player.ki + 0.14);

      var sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#5c0e18');
      sky.addColorStop(0.55, '#c4362c');
      sky.addColorStop(1, '#ffe3a8');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = 'rgba(255, 224, 150, 0.25)';
      ctx.beginPath();
      ctx.arc(W - 180, 140, 86, 0, Math.PI * 2);
      ctx.fill();

      petals.forEach(function (pt) {
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.rot += 0.02;
        if (pt.x < -10) pt.x = W + 10;
        if (pt.y > groundY) pt.y = -10;
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = 'rgba(255, 214, 226, ' + pt.a + ')';
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.r * 1.5, pt.r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      ctx.fillStyle = '#731622';
      ctx.beginPath();
      ctx.moveTo(0, groundY + 12);
      ctx.quadraticCurveTo(220, groundY - 90, 440, groundY + 4);
      ctx.quadraticCurveTo(680, groundY - 72, W, groundY + 10);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();

      ctx.fillStyle = '#4e1918';
      ctx.fillRect(0, groundY, W, H - groundY);
      ctx.fillStyle = '#d99a32';
      ctx.fillRect(0, groundY, W, 6);

      for (var d = dragonBalls.length - 1; d >= 0; d--) {
        var db = dragonBalls[d];
        db.bob += 0.05;
        var by = db.y + Math.sin(db.bob) * 5;
        ctx.fillStyle = '#ffb300';
        ctx.beginPath();
        ctx.arc(db.x, by, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.arc(db.x - 4, by - 4, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#a81c20';
        ctx.font = 'bold 10px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(db.stars + '★', db.x, by + 3.5);
        if (Math.hypot(player.x - db.x, (player.y + 24) - by) < 36) {
          player.score += db.stars * 100;
          dragonBalls.splice(d, 1);
          spawnBall();
        }
      }

      for (var j = blasts.length - 1; j >= 0; j--) {
        var bl = blasts[j];
        bl.x += bl.vx;
        bl.life--;
        ctx.fillStyle = 'rgba(255, 224, 118, 0.92)';
        ctx.beginPath();
        ctx.arc(bl.x, bl.y, 12, 0, Math.PI * 2);
        ctx.fill();
        if (bl.life <= 0 || bl.x < 0 || bl.x > W) blasts.splice(j, 1);
      }

      for (var p = particles.length - 1; p >= 0; p--) {
        var pr = particles[p];
        pr.x += pr.vx;
        pr.y += pr.vy;
        pr.life--;
        ctx.fillStyle = pr.color;
        ctx.fillRect(pr.x, pr.y, 4, 4);
        if (pr.life <= 0) particles.splice(p, 1);
      }

      drawWarrior(player.x, player.y, player.dir, player.frame);

      ctx.fillStyle = 'rgba(54, 10, 18, 0.78)';
      ctx.fillRect(18, 16, 260, 68);
      ctx.strokeStyle = 'rgba(255, 210, 122, 0.5)';
      ctx.strokeRect(18, 16, 260, 68);

      ctx.fillStyle = '#ffe5ae';
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('HP: ' + player.hp + '%', 30, 38);
      ctx.fillStyle = '#d9382e';
      ctx.fillRect(92, 28, Math.round(player.hp * 1.65), 10);

      ctx.fillStyle = '#ffe5ae';
      ctx.fillText('KI: ' + Math.round(player.ki) + '%', 30, 58);
      ctx.fillStyle = '#f2b840';
      ctx.fillRect(92, 48, Math.round(player.ki * 1.65), 10);

      ctx.fillStyle = '#ffd166';
      ctx.fillText('Điểm Ngọc Rồng: ' + player.score, 30, 77);
    }

    drawLoop();

    return function cleanup() {
      clearInterval(loaderTimer);
      cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }

  function renderPlayWebGL() {
    var cfg = state.config || {};
    var brandName = (cfg.brand && cfg.brand.name) || 'Ngọc Rồng Hoa Sen';
    appRoot.innerHTML =
      '<section class="game-page">' +
      '  <div class="game-card" id="game-card">' +
      '    <div id="unity-container" class="unity-desktop">' +
      '      <canvas id="unity-canvas" width="1024" height="600" tabindex="-1"></canvas>' +
      '      <div id="unity-loading-bar">' +
      '        <div id="unity-logo"></div>' +
      '        <p id="unity-loading-text">Đang tải thế giới Ngọc Rồng Hoa Sen... 0%</p>' +
      '        <div id="unity-progress-bar-empty"><div id="unity-progress-bar-full"></div></div>' +
      '      </div>' +
      '      <div class="vpad-bar" id="vpad-bar" hidden>' +
      '        <div class="vpad-group">' +
      '          <button type="button" class="vpad-btn" data-vkey="ArrowLeft">◀</button>' +
      '          <button type="button" class="vpad-btn" data-vkey="ArrowUp">▲</button>' +
      '          <button type="button" class="vpad-btn" data-vkey="ArrowRight">▶</button>' +
      '        </div>' +
      '        <div class="vpad-group"><button type="button" class="vpad-btn" data-vkey="Space">Chưởng</button></div>' +
      '      </div>' +
      '      <button type="button" id="mobile-keyboard-button" aria-label="Bàn phím ảo">⌨</button>' +
      '      <div id="unity-footer">' +
      '        <div id="unity-webgl-logo"></div>' +
      '        <div id="unity-build-title">' + escapeHtml(brandName) + '</div>' +
      '        <button type="button" id="mobile-keyboard-footer-button" aria-label="Bàn phím ảo">⌨</button>' +
      '        <button type="button" id="unity-fullscreen-button">Toàn màn hình</button>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <p class="game-note">Trải nghiệm tốt nhất trên Google Chrome • Di chuyển: A / D / W hoặc Phím mũi tên • Chưởng Ki: Space / J</p>' +
      '</section>';

    state.gameCleanup = mountMiniGame(
      document.getElementById('unity-canvas'),
      document.getElementById('unity-loading-bar'),
      document.getElementById('unity-loading-text'),
      document.getElementById('unity-progress-bar-full'),
      document.getElementById('unity-container')
    );
  }

  function renderDownloads(searchParams) {
    var cfg = state.config || {};
    var selected = searchParams.get('platform') || '';
    var dls = cfg.downloads || [];

    appRoot.innerHTML =
      '<section>' +
      '  <h1 class="page-section-title">Tải game ' + escapeHtml((cfg.brand && cfg.brand.name) || 'Ngọc Rồng Hoa Sen') + '</h1>' +
      '  <div class="platform-grid">' +
      dls.map(function (dl) {
        var isSel = selected && selected === dl.id;
        var url = safeExternalUrl(dl.url);
        var hasLink = url !== '#';
        var actionBtn = hasLink
          ? '<a class="button button-primary" href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer"><i class="bi bi-download"></i> Tải ' + escapeHtml(dl.fileName || 'Game') + '</a>'
          : '<button type="button" class="button button-primary" data-dl-pending="' + escapeHtml(dl.name) + '"><i class="bi bi-download"></i> Tải ' + escapeHtml(dl.fileName || 'Game') + '</button>';
        var extraBtn = dl.id === 'iphone'
          ? '<a class="button button-secondary" ' + linkAttrs('/iphone') + '><i class="bi bi-apple"></i> Hướng dẫn iPhone</a>'
          : '';
        return (
          '<article class="platform-card' + (isSel ? ' is-highlighted' : '') + '">' +
          '  <div class="platform-card-head">' +
          '    <div class="platform-icon-box"><i class="bi ' + escapeHtml(dl.icon || 'bi-download') + '" aria-hidden="true"></i></div>' +
          '    <div>' +
          '      <strong style="font-size:17px;">' + escapeHtml(dl.name) + '</strong>' +
          '      <div style="color:var(--muted);font-size:12.5px;">Phiên bản ' + escapeHtml(dl.version || '') + ' • ' + escapeHtml(dl.size || '') + ' • ' + escapeHtml(dl.updatedAt || '') + '</div>' +
          '    </div>' +
          '  </div>' +
          '  <p style="margin:4px 0;font-size:14px;">' + escapeHtml(dl.notes || '') + '</p>' +
          '  <div style="color:var(--muted);font-size:12.5px;">Yêu cầu: ' + escapeHtml(dl.requirements || '') + '</div>' +
          '  <div style="margin-top:auto;padding-top:8px;display:flex;gap:8px;flex-wrap:wrap;">' + actionBtn + extraBtn + '</div>' +
          '</article>'
        );
      }).join('') +
      '  </div>' +
      '</section>';

    appRoot.querySelectorAll('[data-dl-pending]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        showToast('Link tải bản ' + btn.getAttribute('data-dl-pending') + ' đang được Admin cập nhật!', 'error');
      });
    });
  }

  async function renderIphone() {
    var page = await env.apiFetch('/api/pages/iphone');
    var ipaUrl = safeExternalUrl(page.ipaUrl);
    var btnHtml = ipaUrl !== '#'
      ? '<a class="button button-primary" href="' + escapeHtml(ipaUrl) + '" target="_blank" rel="noopener noreferrer"><i class="bi bi-download" aria-hidden="true"></i> ' + escapeHtml(page.ipaLabel || 'Tải tệp cài đặt (.ipa)') + '</a>'
      : '<a class="button button-primary" ' + linkAttrs('/tai-game?platform=iphone') + '><i class="bi bi-download" aria-hidden="true"></i> ' + escapeHtml(page.ipaLabel || 'Tải tệp cài đặt (.ipa)') + '</a>';

    appRoot.innerHTML =
      '<section class="post-page iphone-page">' +
      '  <article class="about-article">' +
      '    <h1 class="page-section-title">' + escapeHtml(page.title) + '</h1>' +
      '    <div class="post-rich-content">' + rewriteContentAssets(page.contentHtml) + '</div>' +
      '    <div class="iphone-download" style="display:flex;gap:10px;flex-wrap:wrap;">' + btnHtml + '</div>' +
      '  </article>' +
      '</section>';
  }

  async function renderVps() {
    var page = await env.apiFetch('/api/pages/vps');
    appRoot.innerHTML =
      '<section class="post-page vps-page">' +
      '  <article class="about-article">' +
      '    <h1 class="page-section-title">' + escapeHtml(page.title) + '</h1>' +
      '    <div class="post-rich-content">' + rewriteContentAssets(page.contentHtml) + '</div>' +
      '  </article>' +
      '</section>';
  }

  function renderPhpOnlyFeature(title) {
    appRoot.innerHTML =
      '<section class="hs-card" style="max-width:640px;margin:20px auto;">' +
      '  <span class="eyebrow">Phiên bản GitHub Pages (Static)</span>' +
      '  <h1 style="margin:6px 0 10px;">' + escapeHtml(title) + '</h1>' +
      '  <p>Tính năng này cần kết nối trực tiếp cơ sở dữ liệu MySQL &amp; cổng thanh toán trên máy chủ PHP. Bạn đang xem bản cổng thông tin tĩnh chạy trên GitHub Pages.</p>' +
      '  <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px;">' +
      '    <a class="button button-primary" ' + linkAttrs('/') + '>Về trang chủ</a>' +
      '    <a class="button button-outline-dark" ' + linkAttrs('/tai-khoan') + '>Xem tài khoản demo</a>' +
      '  </div>' +
      '</section>';
  }

  function renderNotFound() {
    document.title = 'Không tìm thấy trang — Ngọc Rồng Hoa Sen';
    appRoot.innerHTML =
      '<section class="not-found">' +
      '  <h1>404</h1>' +
      '  <p>Không tìm thấy bài viết hoặc trang bạn yêu cầu.</p>' +
      '  <a class="button button-primary" ' + linkAttrs('/') + '>Về trang chủ</a>' +
      '</section>';
  }

  function parseRouteTarget(target) {
    var str = String(target || '/');
    var qIdx = str.indexOf('?');
    var path = qIdx >= 0 ? str.slice(0, qIdx) : str;
    var qs = qIdx >= 0 ? str.slice(qIdx + 1) : '';
    if (!path || path.charAt(0) !== '/') path = '/' + path;
    if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
    return { path: path, searchParams: new URLSearchParams(qs), full: path + (qs ? '?' + qs : '') };
  }

  function currentRoute() {
    var h = location.hash || '';
    if (h.indexOf('#/') === 0) {
      return h.slice(1);
    }
    var p = location.pathname;
    if (env.basePath && p.indexOf(env.basePath) === 0) {
      p = p.slice(env.basePath.length) || '/';
    }
    if (p === '/index.html') p = '/';
    return p + location.search;
  }

  function navigateTo(target, skipPush) {
    var parsed = parseRouteTarget(target);
    if (!skipPush) {
      var newHash = '#' + parsed.full;
      if (location.hash !== newHash) {
        history.pushState(null, '', newHash);
      }
    }
    document.querySelectorAll('details.account-menu[open]').forEach(function (menu) {
      menu.removeAttribute('open');
    });
    window.scrollTo({ top: 0, behavior: 'auto' });
    renderRoute(parsed);
  }

  async function renderRoute(parsed) {
    if (typeof state.gameCleanup === 'function') {
      state.gameCleanup();
      state.gameCleanup = null;
    }

    var p = parsed.path;
    var sp = parsed.searchParams;
    var titleMap = {
      '/': 'Ngọc Rồng Hoa Sen — Khám phá vũ trụ Ngọc Rồng',
      '/trang-chu': 'Ngọc Rồng Hoa Sen — Khám phá vũ trụ Ngọc Rồng',
      '/forum': 'Tin tức — Ngọc Rồng Hoa Sen',
      '/tin-tuc': 'Tin tức — Ngọc Rồng Hoa Sen',
      '/gioi-thieu': 'Giới thiệu — Ngọc Rồng Hoa Sen',
      '/giftcode': 'Giftcode — Ngọc Rồng Hoa Sen',
      '/Giftcode': 'Giftcode — Ngọc Rồng Hoa Sen',
      '/bang-xep-hang': 'Bảng xếp hạng — Ngọc Rồng Hoa Sen',
      '/BXH': 'Bảng xếp hạng — Ngọc Rồng Hoa Sen',
      '/users/feedback': 'Góp ý & Báo lỗi — Ngọc Rồng Hoa Sen',
      '/gop-y': 'Góp ý & Báo lỗi — Ngọc Rồng Hoa Sen',
      '/game/index': 'Chơi ngay — Ngọc Rồng Hoa Sen',
      '/choi-ngay': 'Chơi ngay — Ngọc Rồng Hoa Sen',
      '/game': 'Chơi ngay — Ngọc Rồng Hoa Sen',
      '/tai-game': 'Tải game — Ngọc Rồng Hoa Sen',
      '/iphone': 'Cài đặt trên iPhone — Ngọc Rồng Hoa Sen',
      '/vps': 'VPS Ngọc Rồng Hoa Sen',
      '/dang-nhap': 'Đăng nhập — Ngọc Rồng Hoa Sen',
      '/login': 'Đăng nhập — Ngọc Rồng Hoa Sen',
      '/Login': 'Đăng nhập — Ngọc Rồng Hoa Sen',
      '/api/login.php': 'Đăng nhập — Ngọc Rồng Hoa Sen',
      '/dang-ky': 'Đăng ký — Ngọc Rồng Hoa Sen',
      '/Register': 'Đăng ký — Ngọc Rồng Hoa Sen',
      '/tai-khoan': 'Hồ sơ tài khoản — Ngọc Rồng Hoa Sen',
      '/Profile': 'Hồ sơ tài khoản — Ngọc Rồng Hoa Sen',
      '/DoiMatKhau': 'Đổi mật khẩu — Ngọc Rồng Hoa Sen'
    };
    document.title = titleMap[p] || 'Ngọc Rồng Hoa Sen';
    updateActiveNav(parsed.full);

    try {
      if (p === '/' || p === '/trang-chu') return await renderHome();
      if (p === '/forum' || p === '/tin-tuc') return await renderForum(sp);
      if (p === '/gioi-thieu') return await renderGuides();
      if (p === '/giftcode' || p === '/Giftcode') return await renderGiftcodes();
      if (p === '/bang-xep-hang' || p === '/BXH') return await renderRankings(sp);
      if (p === '/users/feedback' || p === '/gop-y') return await renderFeedback();
      if (p === '/game/index' || p === '/choi-ngay' || p === '/game') return renderPlayWebGL();
      if (p === '/tai-game') return renderDownloads(sp);
      if (p === '/iphone') return await renderIphone();
      if (p === '/vps') return await renderVps();
      if (['/dang-nhap', '/login', '/Login', '/api/login.php', '/dang-ky', '/Register', '/tai-khoan', '/Profile', '/DoiMatKhau'].indexOf(p) !== -1) {
        return renderAuth(p, sp);
      }
      if (['/napATM', '/napCARD', '/DoiThoiVang', '/KichHoat', '/SHOPS'].indexOf(p) !== -1) {
        return renderPhpOnlyFeature('Tính năng máy chủ PHP (' + p.slice(1) + ')');
      }
      if (p.indexOf('/bai-viet/') === 0) {
        return await renderArticleDetail(decodeURIComponent(p.slice('/bai-viet/'.length)));
      }
      if (/^\/[a-z0-9-]+$/i.test(p)) {
        return await renderArticleDetail(p.slice(1));
      }
      return renderNotFound();
    } catch (err) {
      appRoot.innerHTML = '<section class="not-found"><h1>Lỗi tải trang</h1><p>' + escapeHtml(err.message) + '</p><a class="button button-primary" ' + linkAttrs('/') + '>Về trang chủ</a></section>';
    }
  }

  document.addEventListener('click', function (e) {
    document.querySelectorAll('details.account-menu[open]').forEach(function (menu) {
      if (!menu.contains(e.target)) menu.removeAttribute('open');
    });

    var link = e.target.closest('a[data-nav]');
    if (!link) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    var route = link.getAttribute('data-route') || link.getAttribute('href') || '/';
    if (route.charAt(0) === '#') route = route.slice(1) || '/';
    navigateTo(route);
  });

  window.addEventListener('hashchange', function () {
    renderRoute(parseRouteTarget(currentRoute()));
  });

  window.addEventListener('popstate', function () {
    renderRoute(parseRouteTarget(currentRoute()));
  });

  async function boot() {
    try {
      state.config = await env.apiFetch('/api/config');
      applyConfigChrome();
    } catch (_e) { /* keep defaults */ }

    try {
      var me = await env.apiFetch('/api/auth/me');
      state.user = me.user || null;
    } catch (_e) {
      state.user = null;
    }

    renderAccountHeader();
    renderRoute(parseRouteTarget(currentRoute()));
  }

  boot();
})();
