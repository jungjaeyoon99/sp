/* =========================================================
   중계중 전교 부회장 기호 6 정재윤 — campaign landing page
   - 클래식 스크립트(classic script)입니다. import/export 없음.
   - Firebase SDK v10 compat + firebase-config.js 를 먼저 불러옵니다.
   ========================================================= */

(function () {
  'use strict';

  /* ─────────────── 설정 (여기만 고치면 됩니다) ─────────────── */

  // 발표 슬라이드 이미지 목록.
  // jjyschoolpresident.pptx 를 PNG 로 내보낸 뒤 slides/1.png, slides/2.png … 로 넣고
  // 아래 배열에 순서대로 추가하세요. 파일이 없으면 화면에 안내 박스가 대신 나옵니다.
  var SLIDES = ['slides/1.png', 'slides/2.png', 'slides/3.png'];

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

    var ticking = false;

    function render() {
      ticking = false;
      var range = hero.offsetHeight - window.innerHeight;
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

  /* ─────────────── 2. 슬라이드 가로 이동 + 스냅 ─────────────── */

  function initSlides() {
    var section = document.getElementById('slides');
    var track = document.getElementById('slideTrack');
    var dotsBox = document.getElementById('slideDots');
    var counter = document.getElementById('slideCounter');
    if (!section || !track) return;

    var total = SLIDES.length;
    section.style.setProperty('--slide-count', String(total || 1));

    // 슬라이드 DOM 생성
    SLIDES.forEach(function (src, i) {
      var slide = el('div', 'slide');

      var frame = el('div', 'slide__frame');
      var img = document.createElement('img');
      img.src = src;
      img.alt = '발표 슬라이드 ' + (i + 1);
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', function () {
        slide.classList.add('is-missing');
      });

      var placeholder = el('div', 'slide__placeholder');
      placeholder.appendChild(el('span', null, '슬라이드 ' + (i + 1) + ' 이미지를 아직 넣지 않았어요.'));
      placeholder.appendChild(document.createElement('br'));
      placeholder.appendChild(el('code', null, src + ' 파일을 추가해 주세요.'));

      frame.appendChild(img);
      frame.appendChild(placeholder);
      slide.appendChild(frame);
      track.appendChild(slide);
    });

    if (total === 0) {
      if (counter) counter.textContent = '0 / 0';
      return;
    }

    // 점 표시
    var dots = [];
    if (dotsBox) {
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

    var step = 0; // 슬라이드 한 칸 (폭 + 간격)
    var baseLeft = 0; // 첫 슬라이드의 트랙 안쪽 위치
    var centerOffset = 0;
    var activeIndex = -1;

    function measure() {
      var first = track.querySelector('.slide');
      if (!first) return;
      var slideWidth = first.getBoundingClientRect().width;
      var styles = window.getComputedStyle(track);
      var gap = parseFloat(styles.columnGap || styles.gap || '16');
      if (!gap || isNaN(gap)) gap = 16;
      step = slideWidth + gap;
      baseLeft = first.offsetLeft;
      var viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      centerOffset = (viewportWidth - slideWidth) / 2;
    }

    function setActive(index) {
      var i = Math.max(0, Math.min(total - 1, index));
      if (i === activeIndex) return;
      activeIndex = i;
      dots.forEach(function (dot, d) {
        dot.setAttribute('aria-selected', d === i ? 'true' : 'false');
      });
      if (counter) counter.textContent = i + 1 + ' / ' + total;
    }

    // 슬라이드 인덱스 → 그 지점에 필요한 페이지 스크롤 위치
    function scrollTopForIndex(index, smooth) {
      var range = section.offsetHeight - window.innerHeight;
      var top = section.offsetTop;
      var p = total > 1 ? index / (total - 1) : 0;
      window.scrollTo({ top: top + p * range, behavior: smooth ? 'smooth' : 'auto' });
    }

    function attachDots() {
      dots.forEach(function (dot) {
        dot.addEventListener('click', function () {
          scrollTopForIndex(Number(dot.dataset.index), true);
        });
      });
    }

    var reduced = prefersReducedMotion();

    if (reduced) {
      // 움직임 줄이기: 그냥 가로 스크롤 + 스냅
      track.style.transform = 'none';
      track.addEventListener(
        'scroll',
        function () {
          if (!step) return;
          setActive(Math.round(track.scrollLeft / step));
        },
        { passive: true }
      );
      dots.forEach(function (dot) {
        dot.addEventListener('click', function () {
          track.scrollTo({ left: Number(dot.dataset.index) * step, behavior: 'smooth' });
        });
      });
      setActive(0);
      window.addEventListener('resize', measure);
      measure();
      return;
    }

    attachDots();

    var ticking = false;

    function render() {
      ticking = false;
      if (!step) measure();
      var range = section.offsetHeight - window.innerHeight;
      var p = range > 0 ? clamp01((window.scrollY - section.offsetTop) / range) : 0;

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

    // 키보드 ← →
    document.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      var rect = section.getBoundingClientRect();
      var inView = rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4;
      if (!inView) return;
      var target = activeIndex + (event.key === 'ArrowRight' ? 1 : -1);
      if (target < 0 || target > total - 1) return;
      event.preventDefault();
      scrollTopForIndex(target, true);
    });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    measure();
    render();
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
              listEl.appendChild(options.render(item, index));
            });
          }
          if (emptyEl) emptyEl.hidden = items.length > 0;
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

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (!db) {
        setStatus(status, '지금은 제출을 받을 수 없어요. firebase-config.js 설정을 확인해 주세요.', 'error');
        return;
      }

      var text = textInput ? textInput.value.trim() : '';
      var studentId = studentIdInput ? studentIdInput.value.trim() : '';
      var author = authorInput ? authorInput.value.trim() : '';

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
      if (!/^[0-9A-Za-z가-힣\-\s]{2,20}$/.test(studentId)) {
        setStatus(status, '학번을 입력해 주세요. 예: 1-2-15', 'error');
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
    initHero();
    initSlides();

    db = initFirebase();

    var pledgeSection = document.getElementById('pledge');
    var qnaSection = document.getElementById('qna');

    if (!db) {
      // 설정이 없으면 폼 섹션은 숨긴 채로 둡니다. (히어로·슬라이드는 정상 동작)
      if (pledgeSection) pledgeSection.hidden = true;
      if (qnaSection) qnaSection.hidden = true;
      return;
    }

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
