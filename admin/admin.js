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
  }

  /* ─────────────── 이벤트 ─────────────── */

  function bindEvents() {
    els.loginForm.addEventListener('submit', onLoginSubmit);
    els.signOutBtn.addEventListener('click', onSignOut);
    els.recheckBtn.addEventListener('click', onRecheck);
    els.copyUidBtn.addEventListener('click', onCopyUid);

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
      setStatus(els.loginStatus, '');
      setStatus(els.deniedStatus, '');
      setStatus(els.flagStatus, '');
      setStatus(els.pledgeStatus, '');
      setStatus(els.qnaStatus, '');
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
