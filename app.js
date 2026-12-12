/* =========================================================
   중계중 전교 부회장 기호 6 정재윤 — campaign landing page
   - 클래식 스크립트(classic script)입니다. import/export 없음.
   - Firebase SDK v10 compat + firebase-config.js 를 먼저 불러옵니다.
   ========================================================= */

(function () {
  'use strict';

  /* ─────────────── 설정 (여기만 고치면 됩니다) ─────────────── */

  // 발표 슬라이드는 slides/1.jpg, slides/2.jpg, … 를 순서대로 찾아서 자동으로 셉니다.
  // (jpg 가 없으면 jpeg → png → gif 순서로 찾습니다. 최대 SLIDE_MAX 장까지.)
  // slides/manifest.json 이 있으면 그 목록을 먼저 씁니다.
  var SLIDE_PATH = 'slides/';
  var SLIDE_MAX = 30; // 자동으로 찾을 최대 장수
  var SLIDE_MANIFEST = SLIDE_PATH + 'manifest.json';
  // 1번 파일을 찾을 때 확인하는 확장자 순서 (앞에서부터)
  var SLIDE_EXTS = ['jpg', 'jpeg', 'png', 'gif'];

  // 맨 위 띠 / 맨 아래 문구의 기본값 (Firebase settings 값이 없을 때)
  var DEFAULT_TOP_TEXT = '기호 6번, 로딩 없이 바로 실행';
  var DEFAULT_BOTTOM_TEXT = '크리스마스엔 기호 6번 정재윤';

  // 중계 온(ON) — 지금도 실제로 돌아가는 학생 플랫폼 주소입니다.
  // 주소를 바꿀 때는 이 한 곳만 고치면 됩니다. (HTML 의 href 는 JS 가 켜지기 전 예비값)
  var ON_PLATFORM_URL = 'https://junggye.jjy0205.site/';

  // 주요 공약 기본값 (settings/mainPledges 가 비어 있을 때)
  var DEFAULT_MAIN_PLEDGES = [
    '중계 온(ON) — 학습·소통 통합 웹 플랫폼',
    '전교생 배드민턴 리그 개최',
    '빈 교실 활용 학생 자습실 운영',
  ];
  var MAX_MAIN_PLEDGES = 12;

  var MAX_FEED = 100; // 목록에 보여줄 최근 항목 수
  var SUBMIT_COOLDOWN_MS = 30000; // 같은 브라우저에서 연속 제출 제한 (30초)
  var IP_TIMEOUT_MS = 2500; // 접속 IP 조회 제한 시간

  var STATUS_LABEL = {
    possible: '가능',
    impossible: '불가능',
    pending: '검토 중',
  };

  /* ─────────────── 작은 도구들 ─────────────── */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clamp01(n) {
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  function easeOutCubic(t) {
    var p = 1 - clamp01(t);
    return 1 - p * p * p;
  }

  function easeInQuad(t) {
    var p = clamp01(t);
    return p * p;
  }

  function easeInOutCubic(t) {
    var p = clamp01(t);
    return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  }

  function segment(p, from, to) {
    if (to <= from) return p >= to ? 1 : 0;
    return clamp01((p - from) / (to - from));
  }

  function prefersReducedMotion() {
    return (
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function relativeTime(ms) {
    if (!ms || typeof ms !== 'number') return '방금 전';
    var diff = Date.now() - ms;
    if (diff < 0) diff = 0;
    var min = Math.floor(diff / 60000);
    if (min < 1) return '방금 전';
    if (min < 60) return min + '분 전';
    var hour = Math.floor(min / 60);
    if (hour < 24) return hour + '시간 전';
    var day = Math.floor(hour / 24);
    if (day < 30) return day + '일 전';
    var d = new Date(ms);
    return d.getMonth() + 1 + '월 ' + d.getDate() + '일';
  }

  function authorLabel(item) {
    var name = item && item.author;
    return name && String(name).trim() ? String(name).trim() : '익명';
  }

  /* ─────────────── 0. 맨 위 띠 높이 ─────────────── */

  function bannerHeight() {
    var banner = document.getElementById('topBanner');
    if (banner && banner.offsetHeight) return banner.offsetHeight;
    try {
      var styles = window.getComputedStyle(document.documentElement);
      if (styles && typeof styles.getPropertyValue === 'function') {
        var n = parseFloat(styles.getPropertyValue('--banner-h'));
        if (!isNaN(n)) return n;
      }
    } catch (err) {
      /* 무시하고 기본값 */
    }
    return 46;
  }

  // 맨 위 띠 높이를 실제 값으로 CSS 변수에 맞춥니다(문구가 바뀌어도 레이아웃 유지).
  function syncBannerHeight() {
    var banner = document.getElementById('topBanner');
    if (!banner || !banner.offsetHeight) return;
    var root = document.documentElement;
    if (root && root.style && typeof root.style.setProperty === 'function') {
      root.style.setProperty('--banner-h', banner.offsetHeight + 'px');
    }
  }

  /* ─────────────── 0-1. 스크롤 등장 애니메이션 ─────────────── */

  var revealObserver = null;
  var REVEAL_CLEANUP_MS = 1250;

  function initReveal() {
    if (prefersReducedMotion()) return;
    if (typeof window.IntersectionObserver !== 'function') return;
    if (!document.documentElement || !document.documentElement.classList) return;

    document.documentElement.classList.add('js-reveal');

    revealObserver = new window.IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          revealTarget(entry.target);
        });
      },
      // 아래쪽으로 살짝 넓혀, 화면 아래 끝에 붙은 요소(슬라이드 점 등)도
      // 등장 애니메이션이 잘리지 않고 바로 드러나게 합니다.
      { threshold: 0.05, rootMargin: '0px 0px 96px 0px' }
    );

    var nodes = document.querySelectorAll('[data-reveal]');
    Array.prototype.forEach.call(nodes, function (node, index) {
      node.style.transitionDelay = Math.min(index % 5, 4) * 90 + 'ms';
      revealObserver.observe(node);
    });
  }

  function revealTarget(node) {
    if (!node || !revealObserver) return;
    node.classList.add('is-revealed');
    revealObserver.unobserve(node);

    // 등장이 끝나면 원래 상태로 되돌려 hover·다른 애니메이션과 부딪지지 않게 합니다.
    window.setTimeout(function () {
      node.style.transitionDelay = '';
      if (node.hasAttribute && node.hasAttribute('data-reveal')) {
        node.removeAttribute('data-reveal');
        node.classList.remove('is-revealed');
      } else {
        node.classList.remove('reveal-item');
        node.classList.remove('is-revealed');
      }
    }, REVEAL_CLEANUP_MS);
  }

  // Firebase 목록처럼 나중에 그려지는 항목도 스크롤에 맞춰 크게 띄웁니다.
  function revealNewItem(node, index) {
    if (!revealObserver || !node) return;
    node.classList.add('reveal-item');
    node.style.transitionDelay = Math.min(index, 8) * 80 + 'ms';
    revealObserver.observe(node);
  }

  /* ─────────────── 0-2. 중계 온(ON) 링크 ─────────────── */

  // 히어로·공약 1·QR 의 링크를 한 곳(ON_PLATFORM_URL)에서 맞춥니다.
  function initOnPlatform() {
    var links = document.querySelectorAll('[data-on-link]');
    Array.prototype.forEach.call(links, function (link) {
      if (!link || typeof link.setAttribute !== 'function') return;
      link.setAttribute('href', ON_PLATFORM_URL);
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener');
    });
  }

  /* ─────────────── 1. 히어로 스크롤 효과 ─────────────── */

  function initHero() {
    var hero = document.getElementById('hero');
    var content = document.getElementById('heroContent');
    var photo = document.getElementById('heroPhoto');
    if (!hero || !content) return;

    // 사진이 없으면 깨진 이미지 대신 이름 플레이스홀더
    if (photo) {
      var img = photo.querySelector('img');
      if (img) {
        img.addEventListener('error', function () {
          photo.classList.add('is-missing');
        });
        if (img.complete && img.naturalWidth === 0) {
          photo.classList.add('is-missing');
        }
      }
    }

    if (prefersReducedMotion()) {
      content.style.opacity = '1';
      content.style.transform = 'none';
      return;
    }

    var stage = hero.querySelector('.hero__stage');
    var ticking = false;

    function stageHeight() {
      return stage && stage.offsetHeight ? stage.offsetHeight : window.innerHeight;
    }

    function render() {
      ticking = false;
      var range = hero.offsetHeight - stageHeight();
      if (range <= 0) {
        content.style.opacity = '1';
        content.style.transform = 'none';
        return;
      }
      var scrolled = -hero.getBoundingClientRect().top;
      var p = clamp01(scrolled / range);

      var fadeIn = easeOutCubic(segment(p, 0, 0.3));
      var fadeOut = easeInQuad(segment(p, 0.68, 1));

      // 처음에는 살짝 흐리게 시작해 스크롤하면 또렷해지고, 끝에서 사라집니다.
      var opacity = (0.7 + 0.3 * fadeIn) * (1 - fadeOut);
      var scale = 0.92 + 0.08 * fadeIn + 0.06 * easeInQuad(segment(p, 0.3, 1));

      content.style.opacity = opacity.toFixed(3);
      content.style.transform = 'scale(' + scale.toFixed(4) + ')';

      var hint = hero.querySelector('.hero__hint');
      if (hint) hint.style.opacity = String(1 - segment(p, 0, 0.18));
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(render);
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    render();
  }

  /* ─────────────── 2. 슬라이드 자동 감지 ─────────────── */

  function probeImage(url) {
    return new Promise(function (resolve) {
      if (!window.Image) {
        resolve(false);
        return;
      }
      var img = new window.Image();
      var settled = false;
      img.onload = function () {
        if (settled) return;
        settled = true;
        resolve(true);
      };
      img.onerror = function () {
        if (settled) return;
        settled = true;
        resolve(false);
      };
      img.src = url;
    });
  }

  // 파일이 있는지만 확인합니다. HEAD 요청이 막히면 이미지로 다시 확인합니다.
  function probeUrl(url) {
    if (typeof window.fetch !== 'function') return probeImage(url);
    return window
      .fetch(url, { method: 'HEAD' })
      .then(function (res) {
        if (!res) return probeImage(url);
        return !!res.ok;
      })
      .catch(function () {
        return probeImage(url);
      });
  }

  function normalizeManifest(data) {
    var list = null;
    if (Array.isArray(data)) list = data;
    else if (data && Array.isArray(data.slides)) list = data.slides;
    if (!list) return null;

    var out = [];
    list.forEach(function (raw) {
      if (typeof raw !== 'string') return;
      var name = raw.trim();
      if (!name) return;
      // 안전한 파일 이름만 (경로 이동 문자 금지)
      if (!/^[A-Za-z0-9][A-Za-z0-9._\-\/]*$/.test(name)) return;
      if (name.indexOf('..') !== -1) return;
      if (name.indexOf('/') === -1) name = SLIDE_PATH + name;
      out.push(name);
    });
    return out.length ? out.slice(0, SLIDE_MAX) : null;
  }

  function readManifest() {
    if (typeof window.fetch !== 'function') return Promise.resolve(null);
    return window
      .fetch(SLIDE_MANIFEST, { cache: 'no-cache' })
      .then(function (res) {
        return res && res.ok ? res.json() : null;
      })
      .then(function (data) {
        return normalizeManifest(data);
      })
      .catch(function () {
        return null;
      });
  }

  // 하나의 확장자로 2, 3, 4 … 를 이어서 확인하고, 처음 빠지는 번호에서 멈춥니다.
  // (한 번에 4개까지 동시에 확인해서 너무 느려지지 않게 합니다.)
  function probeChain(ext) {
    var list = [SLIDE_PATH + '1.' + ext];
    var BATCH = 4;

    function step(start) {
      if (start > SLIDE_MAX) return Promise.resolve();
      var indexes = [];
      for (var i = start; i < start + BATCH && i <= SLIDE_MAX; i += 1) indexes.push(i);
      if (!indexes.length) return Promise.resolve();

      var urls = indexes.map(function (i) {
        return SLIDE_PATH + i + '.' + ext;
      });

      return Promise.all(urls.map(probeUrl)).then(function (results) {
        for (var k = 0; k < results.length; k += 1) {
          if (!results[k]) return; // 첫 구멍에서 멈춤
          list.push(urls[k]);
        }
        return step(start + indexes.length);
      });
    }

    return step(2).then(function () {
      return list;
    });
  }

  // 1.jpg → 1.jpeg → 1.png → 1.gif 순서로 첫 장이 있는 확장자를 찾고,
  // 그 확장자로 2, 3, 4 … 를 이어서 확인합니다. 하나도 없으면 빈 목록.
  function detectSlides() {
    return readManifest().then(function (fromManifest) {
      if (fromManifest) return fromManifest;

      function probeExt(i) {
        if (i >= SLIDE_EXTS.length) return Promise.resolve([]);
        var ext = SLIDE_EXTS[i];
        return probeUrl(SLIDE_PATH + '1.' + ext).then(function (found) {
          if (found) return probeChain(ext);
          return probeExt(i + 1);
        });
      }

      return probeExt(0);
    });
  }

  /* ─────────────── 2-1. 슬라이드 가로 이동 + 스냅 ─────────────── */

  function initSlides() {
    var section = document.getElementById('slides');
    var track = document.getElementById('slideTrack');
    var dotsBox = document.getElementById('slideDots');
    var counter = document.getElementById('slideCounter');
    if (!section || !track) return;

    var viewport = section.querySelector('.slides__viewport');
    var reduced = prefersReducedMotion();

    var total = 0;
    var dots = [];
    var activeIndex = -1;
    var step = 0;
    var baseLeft = 0;
    var centerOffset = 0;
    var ready = false;

    /* ── 로딩 안내 ── */
    var loading = el('div', 'slide slide--loading');
    var loadingFrame = el('div', 'slide__frame');
    var loadingBox = el('div', 'slide__placeholder');
    loadingBox.appendChild(el('span', null, '발표 자료를 불러오는 중이에요…'));
    loadingFrame.appendChild(loadingBox);
    loading.appendChild(loadingFrame);
    track.appendChild(loading);

    function buildSlide(src, index) {
      var slide = el('div', 'slide');
      var frame = el('div', 'slide__frame');

      var img = document.createElement('img');
      img.src = src;
      img.alt = '발표 슬라이드 ' + (index + 1);
      img.setAttribute('loading', index < 2 ? 'eager' : 'lazy');
      img.decoding = 'async';
      img.addEventListener('error', function () {
        slide.classList.add('is-missing');
      });

      var placeholder = el('div', 'slide__placeholder');
      placeholder.appendChild(el('span', null, '슬라이드 ' + (index + 1) + ' 이미지를 아직 넣지 않았어요.'));
      placeholder.appendChild(document.createElement('br'));
      placeholder.appendChild(el('code', null, src + ' 파일을 추가해 주세요.'));

      frame.appendChild(img);
      frame.appendChild(placeholder);
      slide.appendChild(frame);
      track.appendChild(slide);
      return slide;
    }

    function buildDots() {
      dots = [];
      if (!dotsBox) return;
      dotsBox.textContent = '';
      for (var i = 0; i < total; i += 1) {
        var dot = el('button', 'slides__dot');
        dot.type = 'button';
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-label', (i + 1) + '번째 슬라이드');
        dot.setAttribute('aria-selected', i === 0 ? 'true' : 'false');
        dot.dataset.index = String(i);
        dotsBox.appendChild(dot);
        dots.push(dot);
      }
    }

    function setActive(index) {
      if (!total) {
        if (counter) counter.textContent = '- / -';
        return;
      }
      var i = Math.max(0, Math.min(total - 1, index));
      if (i === activeIndex) return;
      activeIndex = i;
      dots.forEach(function (dot, d) {
        dot.setAttribute('aria-selected', d === i ? 'true' : 'false');
      });
      if (counter) counter.textContent = i + 1 + ' / ' + total;
    }

    function measure() {
      var first = track.querySelector('.slide');
      if (!first) return;
      // offsetWidth / offsetLeft 는 등장 애니메이션의 transform(scale) 영향을 받지 않습니다.
      var slideWidth = first.offsetWidth || first.getBoundingClientRect().width;
      var styles = window.getComputedStyle(track);
      var gap = parseFloat(styles.columnGap || styles.gap || '0');
      if (!gap || isNaN(gap)) gap = 0;
      step = slideWidth + gap;
      baseLeft = first.offsetLeft;
      var viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      centerOffset = (viewportWidth - slideWidth) / 2;
    }

    // 슬라이드가 고정되어 보이는 구간의 시작점과 길이
    function geometry() {
      var viewportH = viewport && viewport.offsetHeight ? viewport.offsetHeight : window.innerHeight;
      var scrollTop = window.scrollY || window.pageYOffset || 0;
      var top = section.getBoundingClientRect().top + scrollTop - bannerHeight();
      if (top < 0) top = 0;
      var range = section.offsetHeight - viewportH;
      if (range < 0) range = 0;
      return { top: top, range: range };
    }

    function scrollToIndex(index, smooth) {
      var geo = geometry();
      var p = total > 1 ? index / (total - 1) : 0;
      window.scrollTo({ top: geo.top + p * geo.range, behavior: smooth ? 'smooth' : 'auto' });
    }

    function attachDots() {
      dots.forEach(function (dot) {
        dot.addEventListener('click', function () {
          var index = Number(dot.dataset.index);
          if (reduced) {
            if (step) {
              try {
                track.scrollTo({ left: index * step, behavior: 'smooth' });
              } catch (err) {
                /* 무시 */
              }
            }
            setActive(index);
            return;
          }
          scrollToIndex(index, true);
        });
      });
    }

    var ticking = false;

    function render() {
      ticking = false;
      if (!ready || !step) return;

      var geo = geometry();
      var p = geo.range > 0 ? clamp01((window.scrollY - geo.top) / geo.range) : 0;

      var raw = p * (total - 1);
      var lower = Math.floor(raw);
      var frac = raw - lower;
      // 한 장마다 잠깐 멈췄다가 부드럽게 넘어가는 느낌
      var pos = lower + easeInOutCubic(frac);

      var translate = centerOffset - baseLeft - pos * step;
      track.style.transform = 'translate3d(' + translate.toFixed(2) + 'px, 0, 0)';
      setActive(Math.round(pos));
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(render);
    }

    function onResize() {
      measure();
      onScroll();
    }

    function onKeyDown(event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      var rect = section.getBoundingClientRect();
      var inView = rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4;
      if (!inView) return;
      var target = (activeIndex < 0 ? 0 : activeIndex) + (event.key === 'ArrowRight' ? 1 : -1);
      if (target < 0 || target > total - 1) return;
      event.preventDefault();
      scrollToIndex(target, true);
    }

    function useDetected(list) {
      track.textContent = '';
      total = list.length;

      if (!total) {
        total = 1;
        var empty = buildSlide(SLIDE_PATH + '1.jpg', 0);
        empty.classList.add('is-missing');
      } else {
        list.forEach(function (src, i) {
          buildSlide(src, i);
        });
      }

      section.style.setProperty('--slide-count', String(total));
      buildDots();
      attachDots();

      if (reduced) {
        track.style.transform = 'none';
        track.addEventListener(
          'scroll',
          function () {
            if (!step) return;
            setActive(Math.round(track.scrollLeft / step));
          },
          { passive: true }
        );
        setActive(0);
      } else {
        document.addEventListener('keydown', onKeyDown);
        window.addEventListener('scroll', onScroll, { passive: true });
      }

      window.addEventListener('resize', onResize);

      // 화면 폭·높이가 바뀌면(회전·창 크기) 다시 잰다.
      if (typeof window.ResizeObserver === 'function') {
        var observer = new window.ResizeObserver(function () {
          measure();
          onScroll();
        });
        observer.observe(section);
      }

      ready = true;
      measure();
      if (reduced) setActive(0);
      else render();
    }

    detectSlides()
      .then(useDetected)
      .catch(function (err) {
        console.warn('[campaign] 슬라이드를 불러오지 못했습니다.', err);
        useDetected([]);
      });
  }

  /* ─────────────── 3. Firebase ─────────────── */

  var db = null;

  function initFirebase() {
    if (typeof window.firebase === 'undefined' || !window.firebase.database) {
      console.warn('[campaign] Firebase SDK 를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.');
      return null;
    }
    var cfg = window.FIREBASE_CONFIG;
    if (!cfg || typeof cfg !== 'object') {
      console.warn('[campaign] firebase-config.js 파일이 없습니다. firebase-config.example.js 를 복사해 채워 주세요.');
      return null;
    }
    var raw = '';
    try {
      raw = JSON.stringify(cfg);
    } catch (err) {
      return null;
    }
    if (raw.indexOf('YOUR_') !== -1 || !cfg.databaseURL) {
      console.warn('[campaign] firebase-config.js 값이 아직 예시 그대로입니다. 실제 Firebase 설정을 넣어 주세요.');
      return null;
    }
    try {
      if (!window.firebase.apps.length) window.firebase.initializeApp(cfg);
      return window.firebase.database();
    } catch (err) {
      console.warn('[campaign] Firebase 초기화에 실패했습니다.', err);
      return null;
    }
  }

  /* ─────────────── 3-1. 맨 위 띠 / 맨 아래 문구 ─────────────── */

  function initSiteText() {
    var top = document.getElementById('topBannerText');
    var bottom = document.getElementById('bottomText');

    function apply(node, value, fallback) {
      if (!node) return;
      var text = typeof value === 'string' && value.trim() ? value.trim() : fallback;
      node.textContent = text;
    }

    if (!db) return;

    db.ref('settings/topText').on(
      'value',
      function (snapshot) {
        apply(top, snapshot.val(), DEFAULT_TOP_TEXT);
        syncBannerHeight();
      },
      function (err) {
        console.warn('[campaign] settings/topText 를 읽을 수 없습니다.', err);
      }
    );

    db.ref('settings/bottomText').on(
      'value',
      function (snapshot) {
        apply(bottom, snapshot.val(), DEFAULT_BOTTOM_TEXT);
      },
      function (err) {
        console.warn('[campaign] settings/bottomText 를 읽을 수 없습니다.', err);
      }
    );
  }

  /* ─────────────── 3-2. 주요 공약 (히어로 바로 아래) ─────────────── */

  function parseMainPledges(value) {
    if (!value) return [];
    var raw = [];

    if (Array.isArray(value)) {
      raw = value.slice();
    } else if (typeof value === 'object') {
      Object.keys(value)
        .sort(function (a, b) {
          return Number(a) - Number(b);
        })
        .forEach(function (key) {
          raw.push(value[key]);
        });
    }

    var items = [];
    raw.forEach(function (entry) {
      var title = '';
      var desc = '';
      if (typeof entry === 'string') {
        title = entry.trim();
      } else if (entry && typeof entry === 'object') {
        title = typeof entry.title === 'string' ? entry.title.trim() : '';
        desc = typeof entry.desc === 'string' ? entry.desc.trim() : '';
        if (!title && desc) {
          title = desc;
          desc = '';
        }
      }
      if (title) items.push({ title: title, desc: desc });
    });

    return items.slice(0, MAX_MAIN_PLEDGES);
  }

  function initMainPledges() {
    var list = document.getElementById('mainPledgeList');
    if (!list) return;

    var hasCustom = false;

    function render(items) {
      list.textContent = '';
      items.forEach(function (item, index) {
        var li = el('li', 'pledges-main__item');
        li.appendChild(el('span', 'pledges-main__num', index + 1 + '.'));

        var body = el('div', 'pledges-main__body');
        body.appendChild(el('p', 'pledges-main__text', item.title));
        if (item.desc) body.appendChild(el('p', 'pledges-main__desc', item.desc));
        li.appendChild(body);

        list.appendChild(li);
        revealNewItem(li, index);
      });
    }

    if (!db) return;

    db.ref('settings/mainPledges').on(
      'value',
      function (snapshot) {
        var items = parseMainPledges(snapshot.val());
        if (items.length) {
          hasCustom = true;
          render(items);
          return;
        }
        if (hasCustom) {
          hasCustom = false;
          render(
            DEFAULT_MAIN_PLEDGES.map(function (text) {
              return { title: text, desc: '' };
            })
          );
        }
      },
      function (err) {
        console.warn('[campaign] settings/mainPledges 를 읽을 수 없습니다.', err);
      }
    );
  }

  /* ─────────────── 3-3. 접속 기록 (/access, 관리자만 읽기) ─────────────── */

  var accessLogged = false;

  function logVisit() {
    if (!db || accessLogged) return;
    accessLogged = true;

    getVisitorIp()
      .then(function (ip) {
        return db.ref('access').push({
          ip: ip || 'unknown',
          createdAt: window.firebase.database.ServerValue.TIMESTAMP,
        });
      })
      .catch(function (err) {
        console.warn('[campaign] 접속 기록을 남기지 못했습니다.', err);
      });
  }

  // 섹션 표시/숨김: feature/pledge, feature/QandA 가 true 일 때만 보입니다.
  function watchFlag(path, section) {
    if (!db || !section) return;
    db.ref(path).on(
      'value',
      function (snapshot) {
        var on = snapshot.val() === true;
        section.hidden = !on;
        // 섹션이 열리면 접속 IP 를 미리 한 번만 조회해 둡니다.
        if (on) getVisitorIp();
      },
      function (err) {
        console.warn('[campaign] ' + path + ' 를 읽을 수 없습니다.', err);
        section.hidden = true;
      }
    );
  }

  /* ─────────────── 4. 접속 IP (관리자 확인용) ─────────────── */

  var ipPromise = null;

  function readSession(key) {
    try {
      return window.sessionStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function writeSession(key, value) {
    try {
      window.sessionStorage.setItem(key, value);
    } catch (err) {
      /* 저장할 수 없으면 넘어갑니다 */
    }
  }

  function getVisitorIp() {
    if (ipPromise) return ipPromise;

    var cached = readSession('jjy-campaign:ip');
    if (cached) {
      ipPromise = Promise.resolve(cached);
      return ipPromise;
    }

    ipPromise = new Promise(function (resolve) {
      var settled = false;
      var controller = typeof window.AbortController !== 'undefined' ? new window.AbortController() : null;

      function finish(value) {
        if (settled) return;
        settled = true;
        resolve(value);
      }

      var timer = window.setTimeout(function () {
        if (controller) {
          try {
            controller.abort();
          } catch (err) {
            /* 무시 */
          }
        }
        finish('unknown');
      }, IP_TIMEOUT_MS);

      fetch('https://api.ipify.org?format=json', {
        method: 'GET',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined,
      })
        .then(function (response) {
          return response.ok ? response.json() : null;
        })
        .then(function (data) {
          window.clearTimeout(timer);
          var ip = data && typeof data.ip === 'string' ? data.ip.slice(0, 45) : 'unknown';
          if (ip !== 'unknown') writeSession('jjy-campaign:ip', ip);
          finish(ip);
        })
        .catch(function () {
          window.clearTimeout(timer);
          finish('unknown');
        });
    });

    return ipPromise;
  }

  /* ─────────────── 5. 목록 렌더링 ─────────────── */

  function watchFeed(options) {
    if (!db) return;
    var listEl = document.getElementById(options.listId);
    var emptyEl = document.getElementById(options.emptyId);
    var firstDraw = true;

    db.ref(options.path)
      .orderByChild('createdAt')
      .limitToLast(MAX_FEED)
      .on(
        'value',
        function (snapshot) {
          var items = [];
          snapshot.forEach(function (child) {
            var value = child.val() || {};
            value.$id = child.key;
            items.push(value);
          });
          items.reverse(); // 최신순

          if (listEl) {
            listEl.textContent = '';
            items.forEach(function (item, index) {
              var row = options.render(item, index);
              listEl.appendChild(row);
              if (firstDraw) revealNewItem(row, index);
            });
          }
          if (emptyEl) emptyEl.hidden = items.length > 0;
          firstDraw = false;
        },
        function (err) {
          console.warn('[campaign] ' + options.path + ' 목록을 읽을 수 없습니다.', err);
          if (listEl) {
            listEl.textContent = '';
            listEl.appendChild(
              el('p', 'empty', '목록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.')
            );
          }
          if (emptyEl) emptyEl.hidden = true;
        }
      );
  }

  function renderPledge(item) {
    var row = el('article', 'pledge');
    var body = el('div', 'pledge__body');
    body.appendChild(el('p', 'pledge__text', item.text || ''));
    body.appendChild(
      el('p', 'pledge__meta', authorLabel(item) + ' · ' + relativeTime(item.createdAt))
    );

    var key = STATUS_LABEL[item.status] ? item.status : 'pending';
    var badge = el('span', 'badge badge--' + key, STATUS_LABEL[key]);

    row.appendChild(body);
    row.appendChild(badge);
    return row;
  }

  function renderQuestion(item, index) {
    var wrap = el('div', 'qa__item');
    var panelId = 'qa-panel-' + index;
    var buttonId = 'qa-button-' + index;

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'qa__q';
    button.id = buttonId;
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', panelId);

    var left = el('span', 'qa__q-main');
    left.appendChild(el('span', 'qa__q-text', item.question || ''));
    left.appendChild(
      el('span', 'qa__q-meta', authorLabel(item) + ' · ' + relativeTime(item.createdAt))
    );

    var icon = el('span', 'qa__icon', '+');
    icon.setAttribute('aria-hidden', 'true');

    button.appendChild(left);
    button.appendChild(icon);

    var panel = el('div', 'qa__panel');
    panel.id = panelId;
    panel.setAttribute('role', 'region');
    panel.setAttribute('aria-labelledby', buttonId);

    var inner = el('div', 'qa__panel-inner');
    var answerText = item.answer && String(item.answer).trim()
      ? String(item.answer)
      : '아직 답변이 없습니다. 곧 답변해 드릴게요.';
    var answer = el('p', 'qa__answer', answerText);
    if (!item.answer || !String(item.answer).trim()) answer.classList.add('is-empty');

    inner.appendChild(answer);
    panel.appendChild(inner);

    wrap.appendChild(button);
    wrap.appendChild(panel);

    button.addEventListener('click', function () {
      var open = button.getAttribute('aria-expanded') === 'true';
      // 한 번에 하나만 열리도록
      var allItems = wrap.parentNode ? wrap.parentNode.querySelectorAll('.qa__item') : [];
      Array.prototype.forEach.call(allItems, function (other) {
        if (other === wrap) return;
        other.classList.remove('is-open');
        var otherButton = other.querySelector('.qa__q');
        if (otherButton) otherButton.setAttribute('aria-expanded', 'false');
      });

      button.setAttribute('aria-expanded', open ? 'false' : 'true');
      wrap.classList.toggle('is-open', !open);
    });

    return wrap;
  }

  /* ─────────────── 6. 제출 폼 ─────────────── */

  function readCooldown(key) {
    try {
      var value = window.localStorage.getItem(key);
      return value ? Number(value) : 0;
    } catch (err) {
      return 0;
    }
  }

  function writeCooldown(key) {
    try {
      window.localStorage.setItem(key, String(Date.now()));
    } catch (err) {
      /* 무시 */
    }
  }

  function setStatus(node, message, kind) {
    if (!node) return;
    node.textContent = message || '';
    node.className = 'form-status' + (kind ? ' is-' + kind : '');
  }

  function digitsOnly(value, max) {
    var digits = String(value === undefined || value === null ? '' : value).replace(/[^0-9]/g, '');
    if (max && digits.length > max) digits = digits.slice(0, max);
    return digits;
  }

  function setupForm(options) {
    var form = document.getElementById(options.formId);
    if (!form) return;

    var textInput = form.querySelector('textarea');
    var studentIdInput = form.querySelector('input[name="studentId"]');
    var authorInput = form.querySelector('input[name="author"]');
    var submit = form.querySelector('button[type="submit"]');
    var status = document.getElementById(options.statusId);
    var counter = options.counterId ? document.getElementById(options.counterId) : null;
    var cooldownKey = 'jjy-campaign:last:' + options.path;

    if (textInput && counter) {
      textInput.addEventListener('input', function () {
        counter.textContent = String(textInput.value.length);
      });
    }

    if (textInput) {
      // 첫 입력 때 접속 IP 를 미리 조회해 두어 제출이 느려지지 않게 합니다.
      textInput.addEventListener('focus', function () {
        if (db) getVisitorIp();
      });
    }

    if (studentIdInput) {
      // 학번은 숫자만 남깁니다. (붙여넣기·한글 입력 모두)
      studentIdInput.addEventListener('input', function () {
        var digits = digitsOnly(studentIdInput.value, 20);
        if (digits !== studentIdInput.value) studentIdInput.value = digits;
      });
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!db) {
        setStatus(status, '지금은 제출을 받을 수 없어요. firebase-config.js 설정을 확인해 주세요.', 'error');
        return;
      }

      var text = textInput ? textInput.value.trim() : '';
      var studentId = studentIdInput ? digitsOnly(studentIdInput.value, 20) : '';
      var author = authorInput ? authorInput.value.trim() : '';

      if (studentIdInput && studentIdInput.value !== studentId) studentIdInput.value = studentId;

      if (text.length < 2) {
        setStatus(status, '내용을 2자 이상 적어주세요.', 'error');
        if (textInput) textInput.focus();
        return;
      }
      if (text.length > 300) {
        setStatus(status, '내용은 300자까지 적을 수 있어요.', 'error');
        if (textInput) textInput.focus();
        return;
      }
      if (!/^[0-9]{2,20}$/.test(studentId)) {
        setStatus(status, '학번은 숫자만 입력해 주세요. 예) 10224', 'error');
        if (studentIdInput) studentIdInput.focus();
        return;
      }
      if (author.length > 20) {
        setStatus(status, '이름은 20자까지 쓸 수 있어요.', 'error');
        if (authorInput) authorInput.focus();
        return;
      }

      var last = readCooldown(cooldownKey);
      if (last && Date.now() - last < SUBMIT_COOLDOWN_MS) {
        var wait = Math.ceil((SUBMIT_COOLDOWN_MS - (Date.now() - last)) / 1000);
        setStatus(status, '잠시 후 다시 시도해 주세요. (' + wait + '초)', 'error');
        return;
      }

      if (submit) submit.disabled = true;
      setStatus(status, '등록 중…');

      getVisitorIp()
        .then(function (ip) {
          var payload = {
            studentId: studentId,
            author: author || null,
            createdAt: window.firebase.database.ServerValue.TIMESTAMP,
            ip: ip || 'unknown',
          };
          payload[options.textKey] = text;
          if (options.path === 'pledges') payload.status = 'pending';
          return db.ref(options.path).push(payload);
        })
        .then(function () {
          writeCooldown(cooldownKey);
          setStatus(status, options.successMessage, 'ok');
          form.reset();
          if (counter) counter.textContent = '0';
        })
        .catch(function (err) {
          console.warn('[campaign] 저장에 실패했습니다.', err);
          setStatus(status, '등록에 실패했어요. 잠시 후 다시 시도해 주세요.', 'error');
        })
        .then(function () {
          if (submit) submit.disabled = false;
        });
    });
  }

  /* ─────────────── 시작 ─────────────── */

  function start() {
    initOnPlatform();
    initReveal();
    initHero();
    initSlides();
    syncBannerHeight();

    window.addEventListener('resize', syncBannerHeight);

    db = initFirebase();

    var pledgeSection = document.getElementById('pledge');
    var qnaSection = document.getElementById('qna');

    if (!db) {
      // 설정이 없으면 폼 섹션은 숨긴 채로 둡니다. (히어로·슬라이드·띠 문구는 정상 동작)
      if (pledgeSection) pledgeSection.hidden = true;
      if (qnaSection) qnaSection.hidden = true;
      return;
    }

    initSiteText();
    initMainPledges();
    logVisit();
    watchFlag('feature/pledge', pledgeSection);
    watchFlag('feature/QandA', qnaSection);

    watchFeed({
      path: 'pledges',
      listId: 'pledgeList',
      emptyId: 'pledgeEmpty',
      render: renderPledge,
    });

    watchFeed({
      path: 'qna',
      listId: 'qnaList',
      emptyId: 'qnaEmpty',
      render: renderQuestion,
    });

    setupForm({
      formId: 'pledgeForm',
      statusId: 'pledgeStatus',
      counterId: 'pledgeCount',
      path: 'pledges',
      textKey: 'text',
      successMessage: '등록되었습니다! 감사합니다. 확인 후 답변 드릴게요.',
    });

    setupForm({
      formId: 'qnaForm',
      statusId: 'qnaStatus',
      counterId: 'qnaCount',
      path: 'qna',
      textKey: 'question',
      successMessage: '질문이 등록되었습니다! 곧 답변해 드릴게요.',
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
