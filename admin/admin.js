/* =========================================================
   기호 6 정재윤 — 관리자 콘솔 (/admin/)
   - 클래식 스크립트(classic script)입니다. import/export 없음.
   - Firebase SDK v10 compat + ../firebase-config.js 를 먼저 불러옵니다.
   - 로그인: Firebase Authentication 이메일/비밀번호
   - 권한: Realtime Database 의 roles/{uid} === 'admin'
           또는 roles/admin/{uid} === true 인 계정만
   - 사용자 데이터는 전부 textContent 로만 화면에 넣습니다(innerHTML 사용 안 함).
   ========================================================= */

(function () {
  'use strict';

  /* ─────────────── 상수 ─────────────── */

  var STATUS_LABEL = {
    possible: '가능',
    impossible: '불가능',
    pending: '검토 중',
  };

  var STATUS_ORDER = ['possible', 'impossible', 'pending'];

  var MAX_ANSWER = 2000;

  var MAX_SITE_TEXT = 120;
  var MAX_PLEDGE_TEXT = 120;
  var MAX_MAIN_PLEDGES = 12;
  var MAX_ACCESS_ROWS = 200;

  var DEFAULT_SITE_TEXT = {
    topText: '기호 6번 정재윤',
    bottomText: '크리스마스엔 기호 6번 정재윤',
  };

  var DEFAULT_MAIN_PLEDGES = [
    '중계 온(ON) — 학습·소통 통합 웹 플랫폼',
    '전교생 배드민턴 리그 개최',
    '빈 교실 활용 학생 자습실 운영',
  ];

  var FLAGS = [
    { key: 'pledge', name: '공약 제안', button: 'flagPledge', state: 'flagPledgeState' },
    { key: 'QandA', name: '질문과 답변', button: 'flagQna', state: 'flagQnaState' },
  ];

  /* ─────────────── DOM 도우미 ─────────────── */

  function $(id) {
    return document.getElementById(id);
  }

  // 사용자 데이터는 반드시 이 함수로만 넣습니다. (textContent)
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function setStatus(node, message, kind) {
    if (!node) return;
    node.textContent = message || '';
    node.className = 'status' + (kind ? ' is-' + kind : '');
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function formatDate(ms) {
    var n = Number(ms);
    if (!n || !isFinite(n)) return '시각 없음';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '시각 없음';
    return (
      d.getFullYear() +
      '.' +
      pad2(d.getMonth() + 1) +
      '.' +
      pad2(d.getDate()) +
      ' ' +
      pad2(d.getHours()) +
      ':' +
      pad2(d.getMinutes())
    );
  }

  function authorLabel(item) {
    var name = item && item.author;
    var text = name === undefined || name === null ? '' : String(name).trim();
    return text || '익명';
  }

  function hasAnswer(item) {
    return !!(item && item.answer !== undefined && item.answer !== null && String(item.answer).trim());
  }

  function statusKey(value) {
    return STATUS_LABEL[value] ? value : 'pending';
  }

  /* ─────────────── 상태 ─────────────── */

  var auth = null;
  var db = null;
  var currentUser = null;
  var roleCheckToken = 0;
  var watchers = []; // { ref, event, cb }

  var siteText = { topText: null, bottomText: null };
  var mainPledges = [];

  var els = {};

  /* ─────────────── 화면 전환 ─────────────── */

  function showOnly(name) {
    els.loadingCard.hidden = name !== 'loading';
    els.fatalCard.hidden = name !== 'fatal';
    els.loginCard.hidden = name !== 'login';
    els.deniedCard.hidden = name !== 'denied';
    els.consoleBox.hidden = name !== 'console';
  }

  function fail(message) {
    showOnly('fatal');
    if (els.fatalText) els.fatalText.textContent = message;
  }

  /* ─────────────── Firebase 시작 ─────────────── */

  function boot() {
    cacheElements();

    if (!window.firebase || !window.firebase.auth || !window.firebase.database) {
      fail('Firebase SDK 를 불러오지 못했습니다. 인터넷 연결이나 광고 차단 설정을 확인해 주세요.');
      return;
    }

    var cfg = window.FIREBASE_CONFIG;
    if (!cfg || typeof cfg !== 'object' || !cfg.databaseURL || !cfg.apiKey) {
      fail('firebase-config.js 를 찾지 못했습니다. 사이트 루트의 firebase-config.js 파일을 확인해 주세요.');
      return;
    }
    var raw = '';
    try {
      raw = JSON.stringify(cfg);
    } catch (err) {
      raw = '';
    }
    if (raw.indexOf('YOUR_') !== -1) {
      fail('firebase-config.js 값이 아직 예시 그대로입니다. 실제 Firebase 프로젝트 값을 넣어 주세요.');
      return;
    }

    try {
      if (!window.firebase.apps.length) window.firebase.initializeApp(cfg);
      auth = window.firebase.auth();
      db = window.firebase.database();
    } catch (err) {
      fail('Firebase 초기화에 실패했습니다. firebase-config.js 값을 확인해 주세요.');
      return;
    }

    bindEvents();

    auth.onAuthStateChanged(
      function (user) {
        handleAuthChange(user);
      },
      function (err) {
        fail('로그인 상태를 확인하지 못했습니다. ' + describeError(err));
      }
    );
  }

  function cacheElements() {
    els.loadingCard = $('loadingCard');
    els.fatalCard = $('fatalCard');
    els.fatalText = $('fatalText');
    els.loginCard = $('loginCard');
    els.loginForm = $('loginForm');
    els.email = $('email');
    els.password = $('password');
    els.loginBtn = $('loginBtn');
    els.loginStatus = $('loginStatus');
    els.deniedCard = $('deniedCard');
    els.deniedText = $('deniedText');
    els.myUid = $('myUid');
    els.copyUidBtn = $('copyUidBtn');
    els.copyNote = $('copyNote');
    els.recheckBtn = $('recheckBtn');
    els.deniedStatus = $('deniedStatus');
    els.userBox = $('userBox');
    els.userEmail = $('userEmail');
    els.signOutBtn = $('signOutBtn');
    els.consoleBox = $('console');
    els.flagStatus = $('flagStatus');
    els.pledgeList = $('pledgeList');
    els.pledgeEmpty = $('pledgeEmpty');
    els.pledgeCount = $('pledgeCount');
    els.pledgeStatus = $('pledgeStatus');
    els.qnaList = $('qnaList');
    els.qnaEmpty = $('qnaEmpty');
    els.qnaCount = $('qnaCount');
    els.qnaStatus = $('qnaStatus');

    els.settingsForm = $('settingsForm');
    els.topTextInput = $('topTextInput');
    els.bottomTextInput = $('bottomTextInput');
    els.settingsSave = $('settingsSave');
    els.settingsReset = $('settingsReset');
    els.settingsStatus = $('settingsStatus');

    els.mainPledgeEditor = $('mainPledgeEditor');
    els.mainPledgeCount = $('mainPledgeCount');
    els.mainPledgeAdd = $('mainPledgeAdd');
    els.mainPledgeSave = $('mainPledgeSave');
    els.mainPledgeReset = $('mainPledgeReset');
    els.mainPledgeStatus = $('mainPledgeStatus');

    els.accessList = $('accessList');
    els.accessEmpty = $('accessEmpty');
    els.accessCount = $('accessCount');
    els.accessTotal = $('accessTotal');
    els.accessUnique = $('accessUnique');
    els.accessClear = $('accessClear');
    els.accessStatus = $('accessStatus');
  }

  /* ─────────────── 이벤트 ─────────────── */

  function bindEvents() {
    els.loginForm.addEventListener('submit', onLoginSubmit);
    els.signOutBtn.addEventListener('click', onSignOut);
    els.recheckBtn.addEventListener('click', onRecheck);
    els.copyUidBtn.addEventListener('click', onCopyUid);

    if (els.settingsForm) els.settingsForm.addEventListener('submit', onSettingsSubmit);
    if (els.settingsReset) els.settingsReset.addEventListener('click', onSettingsReset);
    if (els.mainPledgeAdd) els.mainPledgeAdd.addEventListener('click', onMainPledgeAdd);
    if (els.mainPledgeSave) els.mainPledgeSave.addEventListener('click', onMainPledgeSave);
    if (els.mainPledgeReset) els.mainPledgeReset.addEventListener('click', onMainPledgeReset);
    if (els.accessClear) els.accessClear.addEventListener('click', onAccessClear);

    FLAGS.forEach(function (flag) {
      var button = $(flag.button);
      if (button) {
        button.addEventListener('click', function () {
          onToggleFlag(flag, button);
        });
      }
    });
  }

  function onLoginSubmit(event) {
    event.preventDefault();
    if (!auth) return;

    var email = els.email.value.trim();
    var password = els.password.value;

    if (!email) {
      setStatus(els.loginStatus, '이메일을 입력해 주세요.', 'error');
      els.email.focus();
      return;
    }
    if (!password) {
      setStatus(els.loginStatus, '비밀번호를 입력해 주세요.', 'error');
      els.password.focus();
      return;
    }

    els.loginBtn.disabled = true;
    setStatus(els.loginStatus, '로그인 중…');

    auth
      .signInWithEmailAndPassword(email, password)
      .then(function () {
        els.password.value = '';
        setStatus(els.loginStatus, '');
      })
      .catch(function (err) {
        setStatus(els.loginStatus, describeAuthError(err), 'error');
      })
      .then(function () {
        els.loginBtn.disabled = false;
      });
  }

  function onSignOut() {
    if (!auth) return;
    els.signOutBtn.disabled = true;
    setStatus(els.loginStatus, '');
    auth
      .signOut()
      .catch(function (err) {
        setStatus(els.loginStatus, '로그아웃하지 못했습니다. ' + describeError(err), 'error');
      })
      .then(function () {
        els.signOutBtn.disabled = false;
      });
  }

  function onRecheck() {
    if (!currentUser) return;
    els.recheckBtn.disabled = true;
    setStatus(els.deniedStatus, '권한을 다시 확인하는 중…');
    checkAdmin(currentUser.uid).then(function (result) {
      els.recheckBtn.disabled = false;
      if (result.admin) {
        setStatus(els.deniedStatus, '');
        startConsole();
        return;
      }
      setStatus(
        els.deniedStatus,
        result.error
          ? '권한을 확인하지 못했습니다. ' + describeError(result.error)
          : '아직 관리자로 등록되지 않았습니다. Firebase Console 에서 roles 를 확인해 주세요.',
        'error'
      );
    });
  }

  function onCopyUid() {
    var uid = (els.myUid.textContent || '').trim();
    if (!uid) return;
    copyText(uid).then(function (ok) {
      setStatus(
        els.copyNote,
        ok ? 'UID 를 복사했습니다.' : '복사하지 못했습니다. UID 를 길게 눌러 직접 복사해 주세요.',
        ok ? 'ok' : 'error'
      );
    });
  }

  function copyText(text) {
    if (window.navigator && navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        function () {
          return true;
        },
        function () {
          return legacyCopy(text);
        }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', 'readonly');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand('copy');
      document.body.removeChild(area);
      return !!ok;
    } catch (err) {
      return false;
    }
  }

  /* ─────────────── 로그인 상태 / 권한 ─────────────── */

  function handleAuthChange(user) {
    currentUser = user || null;
    stopWatching();
    roleCheckToken += 1;

    if (!currentUser) {
      els.userBox.hidden = true;
      els.userEmail.textContent = '';
      els.myUid.textContent = '';
      els.pledgeList.textContent = '';
      els.qnaList.textContent = '';
      if (els.topTextInput) els.topTextInput.value = '';
      if (els.bottomTextInput) els.bottomTextInput.value = '';
      if (els.mainPledgeEditor) els.mainPledgeEditor.textContent = '';
      if (els.mainPledgeCount) els.mainPledgeCount.textContent = '0';
      if (els.accessList) els.accessList.textContent = '';
      if (els.accessCount) els.accessCount.textContent = '0';
      if (els.accessTotal) els.accessTotal.textContent = '0';
      if (els.accessUnique) els.accessUnique.textContent = '0';
      if (els.accessEmpty) els.accessEmpty.hidden = true;
      siteText = { topText: null, bottomText: null };
      mainPledges = [];
      setStatus(els.loginStatus, '');
      setStatus(els.deniedStatus, '');
      setStatus(els.flagStatus, '');
      setStatus(els.pledgeStatus, '');
      setStatus(els.qnaStatus, '');
      setStatus(els.settingsStatus, '');
      setStatus(els.mainPledgeStatus, '');
      setStatus(els.accessStatus, '');
      showOnly('login');
      return;
    }

    els.userBox.hidden = false;
    els.userEmail.textContent = currentUser.email || '(이메일 없음)';
    els.userEmail.title = currentUser.email || '';
    els.myUid.textContent = currentUser.uid || '';
    showOnly('loading');
    if (els.loadingCard) {
      var note = els.loadingCard.querySelector('.muted');
      if (note) note.textContent = '관리자 권한을 확인하는 중입니다…';
    }

    var token = roleCheckToken;
    checkAdmin(currentUser.uid).then(function (result) {
      if (token !== roleCheckToken) return; // 그 사이 로그아웃/계정 변경
      if (result.admin) {
        startConsole();
      } else {
        showOnly('denied');
        if (result.error) {
          setStatus(
            els.deniedStatus,
            '권한을 확인하지 못했습니다(' + describeError(result.error) + '). 아래 UID 를 roles 에 추가했는지 확인해 주세요.',
            'error'
          );
        }
      }
    });
  }

  // roles/{uid} === 'admin'  또는  roles/admin/{uid} === true 이면 관리자.
  // roles 는 관리자만 읽을 수 있으므로, 권한이 없으면 PERMISSION_DENIED 가 납니다.
  function checkAdmin(uid) {
    function attempt(path) {
      return db.ref(path).once('value').then(
        function (snap) {
          return { value: snap.val() };
        },
        function (err) {
          return { error: err };
        }
      );
    }

    return Promise.all([attempt('roles/' + uid), attempt('roles/admin/' + uid)]).then(function (results) {
      var direct = results[0];
      var nested = results[1];

      if (direct.value === 'admin' || nested.value === true) {
        return { admin: true };
      }

      var errors = [];
      if (direct.error) errors.push(direct.error);
      if (nested.error) errors.push(nested.error);

      if (!errors.length) return { admin: false };

      var allDenied = errors.every(function (err) {
        return err && err.code === 'PERMISSION_DENIED';
      });
      if (allDenied) return { admin: false };

      return { admin: false, error: errors[0] };
    });
  }

  /* ─────────────── 콘솔 시작 ─────────────── */

  function startConsole() {
    if (!db) return;
    showOnly('console');
    setStatus(els.deniedStatus, '');

    FLAGS.forEach(function (flag) {
      watchFlag(flag);
    });

    watchSettings();
    watchMainPledges();
    watchAccess();

    watchList({
      path: 'pledges',
      listEl: els.pledgeList,
      emptyEl: els.pledgeEmpty,
      countEl: els.pledgeCount,
      statusEl: els.pledgeStatus,
      label: '공약 제안',
      render: renderPledge,
    });

    watchList({
      path: 'qna',
      listEl: els.qnaList,
      emptyEl: els.qnaEmpty,
      countEl: els.qnaCount,
      statusEl: els.qnaStatus,
      label: '질문',
      render: renderQuestion,
    });
  }

  function stopWatching() {
    watchers.forEach(function (item) {
      try {
        item.ref.off(item.event, item.cb);
      } catch (err) {
        /* 이미 정리된 경우 무시 */
      }
    });
    watchers = [];

    FLAGS.forEach(function (flag) {
      var button = $(flag.button);
      var state = $(flag.state);
      if (button) {
        button.disabled = true;
        button.setAttribute('aria-checked', 'false');
      }
      if (state) state.textContent = '불러오는 중…';
    });
  }

  /* ─────────────── 기능 스위치 ─────────────── */

  function watchFlag(flag) {
    var button = $(flag.button);
    var state = $(flag.state);
    if (!button) return;

    var ref = db.ref('feature/' + flag.key);
    var cb = function (snapshot) {
      setSwitch(button, state, snapshot.val() === true);
    };

    ref.on(
      'value',
      cb,
      function (err) {
        button.disabled = true;
        button.setAttribute('aria-checked', 'false');
        if (state) state.textContent = '알 수 없음';
        setStatus(els.flagStatus, flag.name + ' 스위치를 읽지 못했습니다. ' + describeError(err), 'error');
      }
    );

    watchers.push({ ref: ref, event: 'value', cb: cb });
  }

  function setSwitch(button, state, on) {
    button.disabled = false;
    button.setAttribute('aria-checked', on ? 'true' : 'false');
    if (state) state.textContent = on ? '켜짐' : '꺼짐';
  }

  function onToggleFlag(flag, button) {
    if (!db || button.disabled) return;

    var next = button.getAttribute('aria-checked') !== 'true';
    button.disabled = true;
    setStatus(els.flagStatus, flag.name + ' 섹션을 ' + (next ? '켜는 중…' : '끄는 중…'));

    db.ref('feature/' + flag.key)
      .set(next)
      .then(function () {
        setStatus(
          els.flagStatus,
          flag.name + ' 섹션을 ' + (next ? '켰습니다. 방문자 사이트에 바로 반영됩니다.' : '껐습니다.'),
          'ok'
        );
      })
      .catch(function (err) {
        setStatus(els.flagStatus, flag.name + ' 스위치를 바꾸지 못했습니다. ' + describeError(err), 'error');
      })
      .then(function () {
        // 성공하면 아래 value 이벤트가 상태를 다시 맞춰 줍니다.
        button.disabled = false;
      });
  }

  /* ─────────────── 목록 ─────────────── */

  function watchList(options) {
    var ref = db.ref(options.path).orderByChild('createdAt');

    var cb = function (snapshot) {
      var items = [];
      snapshot.forEach(function (child) {
        var value = child.val() || {};
        value.$id = child.key;
        items.push(value);
      });
      items.reverse(); // 최신순

      options.listEl.textContent = '';
      items.forEach(function (item) {
        options.listEl.appendChild(options.render(item));
      });

      if (options.countEl) options.countEl.textContent = String(items.length);
      if (options.emptyEl) options.emptyEl.hidden = items.length > 0;
      setStatus(options.statusEl, '');
    };

    ref.on(
      'value',
      cb,
      function (err) {
        options.listEl.textContent = '';
        options.listEl.appendChild(
          el('p', 'empty', options.label + ' 목록을 불러오지 못했습니다. 로그인 상태와 권한을 확인해 주세요.')
        );
        if (options.emptyEl) options.emptyEl.hidden = true;
        if (options.countEl) options.countEl.textContent = '0';
        setStatus(options.statusEl, describeError(err), 'error');
      }
    );

    watchers.push({ ref: ref, event: 'value', cb: cb });
  }

  function metaPair(label, value, mono) {
    var pair = el('span', 'meta__pair');
    pair.appendChild(el('span', 'meta__label', label));
    pair.appendChild(el('span', 'meta__value' + (mono ? ' is-mono' : ''), value));
    return pair;
  }

  function statusBadge(value) {
    var key = statusKey(value);
    return el('span', 'badge badge--' + key, STATUS_LABEL[key]);
  }

  /* ── 공약 제안 ── */

  function renderPledge(item) {
    var row = el('article', 'item');

    row.appendChild(el('p', 'item__text', item.text || '(내용 없음)'));

    var meta = el('div', 'meta');
    meta.appendChild(statusBadge(item.status));
    meta.appendChild(metaPair('이름', authorLabel(item)));
    meta.appendChild(metaPair('학번', item.studentId || '—', true));
    meta.appendChild(metaPair('IP', item.ip || '—', true));
    meta.appendChild(metaPair('등록', formatDate(item.createdAt)));
    row.appendChild(meta);

    var actions = el('div', 'actions');
    actions.appendChild(el('span', 'actions__label', '상태'));

    var current = statusKey(item.status);

    STATUS_ORDER.forEach(function (key) {
      var chip = el('button', 'chip' + (key === current ? ' is-active' : ''), STATUS_LABEL[key]);
      chip.type = 'button';
      chip.dataset.status = key;
      chip.setAttribute('aria-pressed', key === current ? 'true' : 'false');
      chip.addEventListener('click', function () {
        setPledgeStatus(item, key, chip);
      });
      actions.appendChild(chip);
    });

    var del = el('button', 'chip chip--danger', '삭제');
    del.type = 'button';
    del.addEventListener('click', function () {
      deleteItem('pledges', item, '공약 제안', del);
    });
    actions.appendChild(del);

    row.appendChild(actions);
    return row;
  }

  function setPledgeStatus(item, key, button) {
    if (!db) return;
    button.disabled = true;
    setStatus(els.pledgeStatus, '상태를 ' + STATUS_LABEL[key] + '(으)로 바꾸는 중…');

    db.ref('pledges/' + item.$id + '/status')
      .set(key)
      .then(function () {
        setStatus(els.pledgeStatus, '상태를 ' + STATUS_LABEL[key] + '(으)로 바꿨습니다.', 'ok');
      })
      .catch(function (err) {
        button.disabled = false;
        setStatus(els.pledgeStatus, '상태를 바꾸지 못했습니다. ' + describeError(err), 'error');
      });
  }

  function deleteItem(path, item, label, button) {
    if (!db) return;
    var ok = window.confirm(label + '을(를) 삭제할까요?\n되돌릴 수 없습니다.');
    if (!ok) return;

    button.disabled = true;
    var statusEl = path === 'pledges' ? els.pledgeStatus : els.qnaStatus;
    setStatus(statusEl, '삭제하는 중…');

    db.ref(path + '/' + item.$id)
      .remove()
      .then(function () {
        setStatus(statusEl, label + '을(를) 삭제했습니다.', 'ok');
      })
      .catch(function (err) {
        button.disabled = false;
        setStatus(statusEl, '삭제하지 못했습니다. ' + describeError(err), 'error');
      });
  }

  /* ── 질문과 답변 ── */

  function renderQuestion(item) {
    var row = el('article', 'item');

    row.appendChild(el('p', 'item__text', item.question || '(내용 없음)'));

    var meta = el('div', 'meta');
    meta.appendChild(
      hasAnswer(item)
        ? el('span', 'badge badge--possible', '답변 완료')
        : el('span', 'badge badge--muted', '답변 없음')
    );
    meta.appendChild(metaPair('이름', authorLabel(item)));
    meta.appendChild(metaPair('학번', item.studentId || '—', true));
    meta.appendChild(metaPair('IP', item.ip || '—', true));
    meta.appendChild(metaPair('등록', formatDate(item.createdAt)));
    row.appendChild(meta);

    var answerBox = el('div', 'answer');
    answerBox.appendChild(el('span', 'answer__label', '답변'));
    var answerText = el('p', 'answer__text', hasAnswer(item) ? String(item.answer) : '아직 답변이 없습니다.');
    if (!hasAnswer(item)) answerText.classList.add('is-empty');
    answerBox.appendChild(answerText);
    row.appendChild(answerBox);

    var reply = el('div', 'reply');

    var fieldId = 'answer-' + item.$id;
    var label = el('label', 'meta__label', '답변 쓰기');
    label.setAttribute('for', fieldId);

    var area = document.createElement('textarea');
    area.className = 'textarea';
    area.id = fieldId;
    area.rows = 3;
    area.maxLength = MAX_ANSWER;
    area.placeholder = '답변을 입력하세요 (2000자까지). 방문자 사이트에 그대로 보입니다.';
    area.value = hasAnswer(item) ? String(item.answer) : '';

    var rowActions = el('div', 'reply__row');

    var save = el('button', 'chip', '답변 저장');
    save.type = 'button';
    save.addEventListener('click', function () {
      saveAnswer(item, area, save);
    });

    var del = el('button', 'chip chip--danger', '삭제');
    del.type = 'button';
    del.addEventListener('click', function () {
      deleteItem('qna', item, '질문', del);
    });

    rowActions.appendChild(save);
    rowActions.appendChild(del);

    reply.appendChild(label);
    reply.appendChild(area);
    reply.appendChild(rowActions);
    row.appendChild(reply);

    return row;
  }

  function saveAnswer(item, area, button) {
    if (!db) return;

    var text = area.value.trim();

    if (text.length > MAX_ANSWER) {
      setStatus(els.qnaStatus, '답변은 ' + MAX_ANSWER + '자까지 쓸 수 있습니다.', 'error');
      return;
    }

    // 비어 있으면 답변을 지우는 것으로 처리합니다(기존 답변이 있을 때만 확인).
    if (!text) {
      if (!hasAnswer(item)) {
        setStatus(els.qnaStatus, '답변을 입력해 주세요.', 'error');
        area.focus();
        return;
      }
      var ok = window.confirm('답변을 지울까요?\n방문자 사이트에는 다시 "아직 답변이 없습니다" 로 보입니다.');
      if (!ok) return;

      button.disabled = true;
      setStatus(els.qnaStatus, '답변을 지우는 중…');
      db.ref('qna/' + item.$id + '/answer')
        .remove()
        .then(function () {
          setStatus(els.qnaStatus, '답변을 지웠습니다.', 'ok');
        })
        .catch(function (err) {
          button.disabled = false;
          setStatus(els.qnaStatus, '답변을 지우지 못했습니다. ' + describeError(err), 'error');
        });
      return;
    }

    button.disabled = true;
    setStatus(els.qnaStatus, '답변을 저장하는 중…');

    db.ref('qna/' + item.$id + '/answer')
      .set(text)
      .then(function () {
        setStatus(els.qnaStatus, '답변을 저장했습니다. 방문자 사이트에 바로 반영됩니다.', 'ok');
      })
      .catch(function (err) {
        button.disabled = false;
        setStatus(els.qnaStatus, '답변을 저장하지 못했습니다. ' + describeError(err), 'error');
      });
  }

  /* ─────────────── 사이트 문구 설정 (settings/topText, bottomText) ─────────────── */

  function watchSettings() {
    watchSiteText('topText', els.topTextInput);
    watchSiteText('bottomText', els.bottomTextInput);
  }

  function watchSiteText(key, input) {
    var ref = db.ref('settings/' + key);
    var cb = function (snapshot) {
      var value = snapshot.val();
      siteText[key] = typeof value === 'string' && value.trim() ? value : null;
      if (!input) return;
      if (document.activeElement === input) return; // 입력 중에는 덮어쓰지 않음
      input.value = siteText[key] || '';
    };

    ref.on(
      'value',
      cb,
      function (err) {
        setStatus(els.settingsStatus, '사이트 문구를 읽지 못했습니다. ' + describeError(err), 'error');
      }
    );

    watchers.push({ ref: ref, event: 'value', cb: cb });
  }

  function settingsPayload() {
    var top = els.topTextInput ? String(els.topTextInput.value || '').trim() : '';
    var bottom = els.bottomTextInput ? String(els.bottomTextInput.value || '').trim() : '';
    return {
      topText: top ? top.slice(0, MAX_SITE_TEXT) : null,
      bottomText: bottom ? bottom.slice(0, MAX_SITE_TEXT) : null,
    };
  }

  function onSettingsSubmit(event) {
    event.preventDefault();
    if (!db) return;

    var top = els.topTextInput ? String(els.topTextInput.value || '').trim() : '';
    var bottom = els.bottomTextInput ? String(els.bottomTextInput.value || '').trim() : '';

    if (top.length > MAX_SITE_TEXT || bottom.length > MAX_SITE_TEXT) {
      setStatus(els.settingsStatus, '문구는 각각 ' + MAX_SITE_TEXT + '자까지 쓸 수 있습니다.', 'error');
      return;
    }

    if (els.settingsSave) els.settingsSave.disabled = true;
    setStatus(els.settingsStatus, '문구를 저장하는 중…');

    db.ref('settings')
      .update(settingsPayload())
      .then(function () {
        setStatus(els.settingsStatus, '문구를 저장했습니다. 방문자 사이트에 바로 반영됩니다.', 'ok');
      })
      .catch(function (err) {
        setStatus(els.settingsStatus, '문구를 저장하지 못했습니다. ' + describeError(err), 'error');
      })
      .then(function () {
        if (els.settingsSave) els.settingsSave.disabled = false;
      });
  }

  function onSettingsReset() {
    if (!db) return;
    if (!window.confirm('맨 위 띠와 맨 아래 문구를 기본 문구로 되돌릴까요?')) return;

    if (els.topTextInput) els.topTextInput.value = '';
    if (els.bottomTextInput) els.bottomTextInput.value = '';
    if (els.settingsSave) els.settingsSave.disabled = true;
    setStatus(els.settingsStatus, '기본 문구로 되돌리는 중…');

    db.ref('settings')
      .update({ topText: null, bottomText: null })
      .then(function () {
        setStatus(
          els.settingsStatus,
          '기본 문구로 되돌렸습니다. (위: ' + DEFAULT_SITE_TEXT.topText + ' / 아래: ' + DEFAULT_SITE_TEXT.bottomText + ')',
          'ok'
        );
      })
      .catch(function (err) {
        setStatus(els.settingsStatus, '되돌리지 못했습니다. ' + describeError(err), 'error');
      })
      .then(function () {
        if (els.settingsSave) els.settingsSave.disabled = false;
      });
  }

  /* ─────────────── 주요 공약 (settings/mainPledges) ─────────────── */

  function normalizePledgeList(value) {
    var raw = [];
    if (Array.isArray(value)) {
      raw = value.slice();
    } else if (value && typeof value === 'object') {
      Object.keys(value)
        .sort(function (a, b) {
          return Number(a) - Number(b);
        })
        .forEach(function (key) {
          raw.push(value[key]);
        });
    }

    var out = [];
    raw.forEach(function (entry) {
      var text = '';
      if (typeof entry === 'string') {
        text = entry.trim();
      } else if (entry && typeof entry === 'object') {
        text = typeof entry.title === 'string' ? entry.title.trim() : '';
        if (!text && typeof entry.desc === 'string') text = entry.desc.trim();
      }
      if (text) out.push(text.slice(0, MAX_PLEDGE_TEXT));
    });

    return out.slice(0, MAX_MAIN_PLEDGES);
  }

  function watchMainPledges() {
    var ref = db.ref('settings/mainPledges');
    var cb = function (snapshot) {
      mainPledgesSetup(normalizePledgeList(snapshot.val()));
    };

    ref.on(
      'value',
      cb,
      function (err) {
        setStatus(els.mainPledgeStatus, '주요 공약을 읽지 못했습니다. ' + describeError(err), 'error');
      }
    );

    watchers.push({ ref: ref, event: 'value', cb: cb });
  }

  function mainPledgesSetup(list) {
    mainPledges = list;
    if (editorActive()) return;
    renderPledgeEditor(list);
  }

  function editorActive() {
    var editor = els.mainPledgeEditor;
    if (!editor) return false;
    var node = document.activeElement;
    while (node) {
      if (node === editor) return true;
      node = node.parentNode;
    }
    return false;
  }

  function renderPledgeEditor(list) {
    var editor = els.mainPledgeEditor;
    if (!editor) return;

    editor.textContent = '';

    if (!list.length) {
      editor.appendChild(
        el('p', 'pledge-edit__empty', '공약이 없습니다. 아래 “+ 공약 추가”로 하나씩 적어 보세요.')
      );
    }

    list.forEach(function (text, index) {
      editor.appendChild(buildPledgeRow(text, index));
    });

    updatePledgeNumbers();
  }

  function buildPledgeRow(text, index) {
    var row = el('div', 'pledge-edit__row');
    row.appendChild(el('span', 'pledge-edit__num', index + 1 + '.'));

    var input = document.createElement('input');
    input.type = 'text';
    input.maxLength = MAX_PLEDGE_TEXT;
    input.value = text || '';
    input.placeholder = '예) 전교생 배드민턴 리그 개최';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', index + 1 + '번 공약');

    var remove = el('button', 'pledge-edit__remove', '삭제');
    remove.type = 'button';
    remove.addEventListener('click', function () {
      var rowNode = remove.parentNode;
      if (rowNode && rowNode.parentNode) rowNode.parentNode.removeChild(rowNode);
      updatePledgeNumbers();
    });

    row.appendChild(input);
    row.appendChild(remove);
    return row;
  }

  function pledgeRows() {
    var editor = els.mainPledgeEditor;
    return editor ? editor.querySelectorAll('.pledge-edit__row') : [];
  }

  function updatePledgeNumbers() {
    var rows = pledgeRows();
    Array.prototype.forEach.call(rows, function (row, index) {
      var num = row.querySelector('.pledge-edit__num');
      if (num) num.textContent = index + 1 + '.';
      var input = row.querySelector('input');
      if (input) input.setAttribute('aria-label', index + 1 + '번 공약');
    });
    if (els.mainPledgeCount) els.mainPledgeCount.textContent = String(rows.length);
  }

  function onMainPledgeAdd() {
    var editor = els.mainPledgeEditor;
    if (!editor) return;

    var rows = pledgeRows();
    if (rows.length >= MAX_MAIN_PLEDGES) {
      setStatus(els.mainPledgeStatus, '공약은 최대 ' + MAX_MAIN_PLEDGES + '개까지 넣을 수 있습니다.', 'error');
      return;
    }

    var placeholder = editor.querySelector('.pledge-edit__empty');
    if (placeholder && placeholder.parentNode) placeholder.parentNode.removeChild(placeholder);

    editor.appendChild(buildPledgeRow('', rows.length));
    updatePledgeNumbers();

    var inputs = editor.querySelectorAll('input');
    var last = inputs[inputs.length - 1];
    if (last && last.focus) last.focus();
  }

  function collectPledgeValues() {
    var values = [];
    Array.prototype.forEach.call(pledgeRows(), function (row) {
      var input = row.querySelector('input');
      if (!input) return;
      var text = String(input.value || '').trim().slice(0, MAX_PLEDGE_TEXT);
      if (text) values.push(text);
    });
    return values.slice(0, MAX_MAIN_PLEDGES);
  }

  function onMainPledgeSave() {
    if (!db) return;

    var values = collectPledgeValues();

    if (els.mainPledgeSave) els.mainPledgeSave.disabled = true;
    setStatus(els.mainPledgeStatus, '주요 공약을 저장하는 중…');

    var write = values.length
      ? db.ref('settings/mainPledges').set(values)
      : db.ref('settings/mainPledges').remove();

    write
      .then(function () {
        mainPledges = values.slice();
        setStatus(
          els.mainPledgeStatus,
          values.length
            ? '주요 공약 ' + values.length + '개를 저장했습니다. 방문자 화면에 바로 반영됩니다.'
            : '공약을 모두 지웠습니다. 방문자 화면에는 기본 공약이 보입니다.',
          'ok'
        );
      })
      .catch(function (err) {
        setStatus(els.mainPledgeStatus, '주요 공약을 저장하지 못했습니다. ' + describeError(err), 'error');
      })
      .then(function () {
        if (els.mainPledgeSave) els.mainPledgeSave.disabled = false;
      });
  }

  function onMainPledgeReset() {
    if (!db) return;
    if (!window.confirm('주요 공약을 기본 3개로 되돌릴까요?')) return;

    if (els.mainPledgeSave) els.mainPledgeSave.disabled = true;
    setStatus(els.mainPledgeStatus, '기본 공약으로 되돌리는 중…');

    db.ref('settings/mainPledges')
      .set(DEFAULT_MAIN_PLEDGES.slice())
      .then(function () {
        renderPledgeEditor(DEFAULT_MAIN_PLEDGES.slice());
        setStatus(els.mainPledgeStatus, '기본 공약 3개로 되돌렸습니다.', 'ok');
      })
      .catch(function (err) {
        setStatus(els.mainPledgeStatus, '되돌리지 못했습니다. ' + describeError(err), 'error');
      })
      .then(function () {
        if (els.mainPledgeSave) els.mainPledgeSave.disabled = false;
      });
  }

  /* ─────────────── 접속 기록 (access) ─────────────── */

  function watchAccess() {
    var ref = db.ref('access');
    var cb = function (snapshot) {
      var items = [];
      snapshot.forEach(function (child) {
        var value = child.val() || {};
        items.push({
          id: child.key,
          ip: typeof value.ip === 'string' && value.ip.trim() ? value.ip.trim() : 'unknown',
          createdAt: typeof value.createdAt === 'number' ? value.createdAt : null,
        });
      });

      items.sort(function (a, b) {
        return (b.createdAt || 0) - (a.createdAt || 0);
      });

      var unique = {};
      items.forEach(function (item) {
        unique[item.ip] = true;
      });

      if (els.accessTotal) els.accessTotal.textContent = String(items.length);
      if (els.accessUnique) els.accessUnique.textContent = String(Object.keys(unique).length);
      if (els.accessCount) els.accessCount.textContent = String(items.length);

      if (els.accessList) {
        els.accessList.textContent = '';
        items.slice(0, MAX_ACCESS_ROWS).forEach(function (item) {
          els.accessList.appendChild(renderAccess(item));
        });
      }
      if (els.accessEmpty) els.accessEmpty.hidden = items.length > 0;
      setStatus(els.accessStatus, '');
    };

    ref.on(
      'value',
      cb,
      function (err) {
        if (els.accessList) {
          els.accessList.textContent = '';
          els.accessList.appendChild(
            el('p', 'empty', '접속 기록을 불러오지 못했습니다. 관리자 권한과 규칙 게시 여부를 확인해 주세요.')
          );
        }
        if (els.accessEmpty) els.accessEmpty.hidden = true;
        if (els.accessTotal) els.accessTotal.textContent = '0';
        if (els.accessUnique) els.accessUnique.textContent = '0';
        if (els.accessCount) els.accessCount.textContent = '0';
        setStatus(els.accessStatus, describeError(err), 'error');
      }
    );

    watchers.push({ ref: ref, event: 'value', cb: cb });
  }

  function renderAccess(item) {
    var row = el('article', 'item item--access');
    row.appendChild(el('p', 'item__text item__text--mono', item.ip));

    var meta = el('div', 'meta');
    meta.appendChild(metaPair('접속 시각', formatDate(item.createdAt)));
    row.appendChild(meta);
    return row;
  }

  function onAccessClear() {
    if (!db) return;

    var count = els.accessCount ? els.accessCount.textContent : '';
    var ok = window.confirm(
      '접속 기록 ' + count + '건을 모두 지울까요?\n되돌릴 수 없습니다.'
    );
    if (!ok) return;

    if (els.accessClear) els.accessClear.disabled = true;
    setStatus(els.accessStatus, '접속 기록을 지우는 중…');

    db.ref('access')
      .remove()
      .then(function () {
        setStatus(els.accessStatus, '접속 기록을 모두 지웠습니다.', 'ok');
      })
      .catch(function (err) {
        setStatus(els.accessStatus, '지우지 못했습니다. ' + describeError(err), 'error');
      })
      .then(function () {
        if (els.accessClear) els.accessClear.disabled = false;
      });
  }

  /* ─────────────── 오류 문구 ─────────────── */

  function describeError(err) {
    if (!err) return '알 수 없는 오류';
    if (err.code === 'PERMISSION_DENIED') {
      return '권한이 없습니다(PERMISSION_DENIED). roles 에 이 계정 UID 가 등록되어 있는지 확인해 주세요.';
    }
    if (err.code === 'NETWORK_ERROR' || err.code === 'DISCONNECTED') {
      return '네트워크 연결을 확인해 주세요.';
    }
    var message = err.message ? String(err.message) : '';
    return message ? message + (err.code ? ' (' + err.code + ')' : '') : err.code || '알 수 없는 오류';
  }

  function describeAuthError(err) {
    var code = err && err.code ? err.code : '';
    switch (code) {
      case 'auth/invalid-email':
        return '이메일 형식이 올바르지 않습니다.';
      case 'auth/missing-password':
        return '비밀번호를 입력해 주세요.';
      case 'auth/user-not-found':
        return '등록되지 않은 이메일입니다. Firebase Console → Authentication → Users 에서 계정을 먼저 만들어 주세요.';
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
      case 'auth/invalid-login-credentials':
        return '이메일 또는 비밀번호가 맞지 않습니다. 계정이 아직 없다면 Firebase Console → Authentication → Users 에서 추가해 주세요.';
      case 'auth/user-disabled':
        return '사용이 중지된 계정입니다. Firebase Console 에서 계정 상태를 확인해 주세요.';
      case 'auth/too-many-requests':
        return '로그인 시도가 너무 많습니다. 잠시 뒤에 다시 시도해 주세요.';
      case 'auth/network-request-failed':
        return '네트워크 연결을 확인해 주세요.';
      case 'auth/operation-not-allowed':
        return '이메일/비밀번호 로그인이 꺼져 있습니다. Firebase Console → Authentication → Sign-in method 에서 사용 설정해 주세요.';
      case 'auth/unauthorized-domain':
        return '이 도메인이 승인되지 않았습니다. Firebase Console → Authentication → Settings → 승인된 도메인 에 sp.jjy0205.site 를 추가해 주세요.';
      default:
        return '로그인하지 못했습니다.' + (code ? ' (' + code + ')' : '');
    }
  }

  /* ─────────────── 시작 ─────────────── */

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
