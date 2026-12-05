# 기호 6 정재윤 — 캠페인 QR 랜딩 사이트

중계중학교 전교 부회장 기호 6번 정재윤 후보의 **QR 랜딩 페이지**입니다.
포스터·피켓에 인쇄한 QR 코드를 찍으면 `https://sp.jjy0205.site` 로 열립니다.

- 순수 HTML / CSS / JavaScript (빌드 도구 없음, 프레임워크 없음)
- 방문자는 Firebase Realtime Database 만 사용(로그인 없음), 관리자만 Firebase Authentication 으로 로그인
- GitHub Pages + 커스텀 도메인 `sp.jjy0205.site` (서브도메인이라 CNAME 레코드를 씁니다)

## 1. 사이트 구성

| 순서 | 섹션 | 내용 |
| --- | --- | --- |
| 1 | 히어로 | 사진 + `중계중 전교 부회장 기호 6번 정재윤` + 슬로건. 스크롤하면 점점 커지며 나타났다가 사라집니다. |
| 2 | 발표 자료 | `jjyschoolpresident.pptx` 를 PNG 로 내보낸 슬라이드. 스크롤하면 옆으로 넘어가며 한 장씩 멈춥니다. |
| 3 | 공약 제안 | 방문자가 공약을 제안하고, 후보가 `가능` / `불가능` / `검토 중` 으로 답합니다. |
| 4 | 질문과 답변 | 방문자가 질문을 남기고, 질문을 누르면 답변이 펼쳐집니다(아코디언). |

3·4번 섹션은 Firebase 의 `feature/pledge`, `feature/QandA` 값이 `true` 일 때만 보입니다.
`false` 로 바꾸면 사이트에서 섹션 전체가 사라집니다.

관리자용 화면은 사이트 어디에도 링크되어 있지 않은 **<https://sp.jjy0205.site/admin/>** 에 따로 있습니다.
공약 상태 변경, 질문 답변, 섹션 켜기/끄기를 웹에서 하려면 9번을 보세요.

## 2. 폴더 구조

```
jjy0205-campaign-web/
├─ index.html                 # 페이지 구조
├─ styles.css                 # 디자인 (배경 #04173d, 모바일 우선)
├─ app.js                     # 스크롤 효과, Firebase, 폼 처리
├─ firebase-config.example.js # Firebase 설정 예시 (다른 프로젝트로 옮길 때 복사해서 씀)
├─ firebase-config.js         # Firebase 설정값 (jjy-school 프로젝트 값이 이미 들어 있음, 아래 4번 참고)
├─ database.rules.json        # Firebase 보안 규칙
├─ CNAME                      # 커스텀 도메인 (sp.jjy0205.site)
├─ admin/
│  ├─ index.html              # 관리자 콘솔 화면 (/admin/)
│  ├─ admin.css               # 관리자 콘솔 디자인 (같은 #04173d 테마)
│  └─ admin.js                # 로그인 · 권한 확인 · 스위치 · 목록 처리
├─ jjyphoto.png               # ⚠️ 후보 사진 (직접 추가)
├─ slides/
│  ├─ 1.png                   # ⚠️ 발표 슬라이드 (직접 추가)
│  ├─ 2.png
│  └─ 3.png
└─ README.md
```

⚠️ 표시된 파일은 아직 없습니다. 없어도 사이트는 열리고, 사진 자리에는 이름이, 슬라이드 자리에는
"이미지를 추가해 주세요" 안내가 대신 나옵니다.

## 3. 준비물

1. **`jjyphoto.png`** — 후보 사진. 정사각형(1:1)을 권장합니다. 얼굴이 가운데 오게 자르면 가장 예쁩니다. (600×600 정도면 충분)
2. **`slides/1.png`, `slides/2.png` …** — 발표 자료 슬라이드 이미지 (16:9)
3. **`firebase-config.js`** — Firebase 프로젝트 설정값. 저장소에 이미 `jjy-school` 프로젝트 값으로 들어 있습니다(4번 참고).

### PPTX 를 슬라이드 이미지로 바꾸는 방법

PowerPoint:

1. `jjyschoolpresident.pptx` 를 엽니다.
2. **파일 → 내보내기 → 파일 형식 변경** 에서 **PNG** 를 고르고 **다른 이름으로 저장**을 누릅니다.
3. **모든 슬라이드** 를 선택합니다.
4. 저장된 폴더에서 파일 이름을 `1.png`, `2.png`, `3.png` … 로 바꿔 `slides/` 폴더에 넣습니다.

LibreOffice Impress (무료):

1. 파일을 엽니다.
2. **파일 → 내보내기 → PNG** (또는 "모든 슬라이드 내보내기") 를 고르고 저장합니다.

그다음 `app.js` 맨 위의 목록을 실제 파일 수에 맞게 고칩니다.

```js
// app.js 맨 위
var SLIDES = ['slides/1.png', 'slides/2.png', 'slides/3.png'];
// 슬라이드가 5장이면:  ['slides/1.png', 'slides/2.png', 'slides/3.png', 'slides/4.png', 'slides/5.png']
```

## 4. Firebase 설정 (최초 1회)

1. <https://console.firebase.google.com> 에서 **프로젝트 추가** → 이름은 아무거나(지금 쓰는 프로젝트는 `jjy-school`).
2. 프로젝트 안에서 **빌드 → Realtime Database → 데이터베이스 만들기** → 위치는 가까운 곳(예: `asia-southeast1`) → **잠금 모드로 시작**.
3. 왼쪽 위 **⚙️ 프로젝트 설정 → 일반 → 내 앱 → 웹(`</>`) 추가** → 앱 이름 입력 → 등록.
4. 화면에 나오는 `firebaseConfig` 값이 `firebase-config.example.js` 안의 값과 같은 모양입니다.
   이 저장소의 `firebase-config.js` 에는 이미 아래 `jjy-school` 프로젝트 값이 들어 있어서 그대로 쓰면 됩니다.
   **다른 Firebase 프로젝트로 옮길 때만** `firebase-config.example.js` 를 복사해 값을 바꿔 넣습니다.

   ```js
   window.FIREBASE_CONFIG = {
     apiKey: "AIza...",
     authDomain: "jjy-school.firebaseapp.com",
     databaseURL: "https://jjy-school-default-rtdb.asia-southeast1.firebasedatabase.app",
     projectId: "jjy-school",
     storageBucket: "jjy-school.firebasestorage.app",
     messagingSenderId: "986808227069",
     appId: "1:986808227069:web:645a1d2e02e65fad4e1a94",
     measurementId: "G-F0TX8RNYHY"
   };
   ```

   > `databaseURL` 이 꼭 들어 있어야 합니다. Realtime Database 를 만들 때 나오는 주소입니다.

5. **Realtime Database → 규칙** 탭에서 이 폴더의 `database.rules.json` 내용을 **전부 복사해 붙여넣고 게시**합니다.
   (기본 규칙을 지우고 통째로 바꾸면 됩니다.) 규칙에 `roles` 블록도 같이 들어 있으니 게시한 뒤
   **8번**을 보고 관리자 계정 UID 를 `roles` 에 등록하세요.

> 관리자 콘솔(9번)을 쓰려면 **Authentication** 도 켜야 합니다.
> **Authentication → Sign-in method** 에서 **이메일/비밀번호** 를 사용 설정하고,
> **Authentication → Settings → 승인된 도메인** 에 `sp.jjy0205.site` 를 추가하세요.
> (승인된 도메인에 없으면 로그인할 때 `auth/unauthorized-domain` 오류가 납니다.)

## 5. Realtime Database 구조

| 경로 | 값 | 누가 읽나 | 누가 쓰나 |
| --- | --- | --- | --- |
| `feature/pledge` | `true` / `false` | 누구나 | `roles` 에 등록된 관리자만 |
| `feature/QandA` | `true` / `false` | 누구나 | `roles` 에 등록된 관리자만 |
| `pledges/{id}` | 아래 표 참고 | 누구나 | 방문자는 **로그인 없이 새로 추가만**, 수정·삭제·상태 변경은 관리자만 |
| `qna/{id}` | 아래 표 참고 | 누구나 | 방문자는 **로그인 없이 새로 추가만**, 답변·수정·삭제는 관리자만 |
| `roles` | `{uid}: "admin"` 또는 `admin/{uid}: true` | 관리자만 | **콘솔에서만** (규칙은 `.write: false`), 8번 참고 |

### `pledges/{id}` (공약 제안)

| 필드 | 예시 | 설명 |
| --- | --- | --- |
| `text` | `"점심시간 배드민턴 대회"` | 제안 내용 (2~300자) |
| `studentId` | `"1-2-15"` | **학번 (필수)** — 화면에는 안 보이고 관리자만 확인 |
| `author` | `"김민준"` 또는 없음 | 이름 (선택, 없으면 "익명") |
| `status` | `"pending"` | `pending`(검토 중) · `possible`(가능) · `impossible`(불가능) |
| `createdAt` | `1733500000000` | 제출 시각 (Firebase 서버 시간, 밀리초) |
| `ip` | `"121.130.x.x"` 또는 `"unknown"` | 접속 IP (관리자 확인용, 6번 참고) |

### `qna/{id}` (질문)

| 필드 | 예시 | 설명 |
| --- | --- | --- |
| `question` | `"아침 등교 때 뭐 하실 건가요?"` | 질문 내용 (2~300자) |
| `studentId` | `"2-5-08"` | **학번 (필수)** — 화면에는 안 보이고 관리자만 확인 |
| `author` | `"이서연"` 또는 없음 | 이름 (선택) |
| `answer` | `"등교 시간에 맞춰 인사드릴게요!"` | 후보가 다는 답변 (없으면 "아직 답변이 없습니다") |
| `createdAt` | `1733500000000` | 질문 시각 |
| `ip` | `"121.130.x.x"` | 접속 IP (관리자 확인용) |

### 콘솔에서 직접 넣는 예시

`feature` 를 켜려면: Realtime Database → 데이터 탭 → `feature` 옆 `+` →

```json
{
  "pledge": true,
  "QandA": true
}
```

`QandA` 의 **A 가 대문자**입니다. 이름이 다르면 섹션이 안 보입니다.

## 6. 학번과 접속 IP 는 어떻게 처리되나

- 학번(`studentId`)과 접속 IP(`ip`)는 **제출할 때마다 자동으로 저장**됩니다.
- 방문자 화면의 목록에는 **이름(또는 익명)과 시간만** 보이고, **학번과 IP 는 표시되지 않습니다.**
- 관리자 콘솔(`https://sp.jjy0205.site/admin/`)에서는 그대로 읽어서 보여줍니다.

```js
// 관리자 사이트에서 (Firebase Auth 로 로그인한 뒤)
firebase.database().ref('pledges').orderByChild('createdAt').limitToLast(100)
  .on('value', (snap) => {
    snap.forEach((child) => {
      const v = child.val();
      console.log(v.text, v.studentId, v.ip, v.status, new Date(v.createdAt));
    });
  });
```

### IP 는 이렇게 기록됩니다

정적 사이트(GitHub Pages)에는 서버가 없어서, **방문자 브라우저가 직접** 공개 IP 조회 서비스
`https://api.ipify.org?format=json` 에 물어본 값을 저장합니다.

- 2.5초 안에 답이 없거나 광고 차단기·프라이버시 브라우저가 요청을 막으면 `"unknown"` 으로 저장됩니다.
- 한 번 조회한 값은 그 브라우저 세션 동안 재사용합니다(제출할 때마다 다시 묻지 않음).
- IP 조회가 실패해도 제출 자체는 정상적으로 저장됩니다.
- 그래서 IP 는 "참고용"입니다. 도배하는 사람을 100% 찾아내는 용도로는 쓸 수 없습니다.

### 알아둘 점 (개인정보)

- 폼 아래에 "학번과 접속 정보와 함께 저장됩니다. 학번은 화면에 공개되지 않습니다." 라는 안내 문구를 넣어 두었습니다.
- 지금 규칙은 `pledges`, `qna` 를 **누구나 읽을 수 있게** 열어 두었습니다(목록을 보여줘야 해서).
  그 말은, 데이터베이스 주소를 아는 사람이 앱 대신 직접 접속하면 `studentId`·`ip` 도 읽을 수 있다는 뜻입니다.
  화면에는 절대 나오지 않지만, 완전히 숨기고 싶다면 학번·IP 를 `pledgesPrivate/{id}`, `qnaPrivate/{id}` 같은
  **관리자 전용 경로로 따로 저장**하도록 바꾸면 됩니다(규칙에서 `roles` 관리자만 읽기 허용).
  필요하면 말해 주세요 — 바로 바꿔 드립니다.

## 7. 보안 규칙 설명 (`database.rules.json`)

| 규칙 | 뜻 |
| --- | --- |
| `feature` `.read: true` | 방문자도 스위치 값을 읽어야 섹션을 보여줄 수 있음 |
| `feature/$flag` `.write` | 스위치는 `roles` 에 등록된 관리자만 바꿀 수 있음 |
| `pledges`, `qna` `.read: true` | 목록을 보여주기 위해 누구나 읽기 가능 |
| `.write` 의 **관리자** 부분 | `roles/{uid}` 가 `"admin"` **또는** `roles/admin/{uid}` 가 `true` 인 계정만 |
| `.write` 의 **방문자** 부분 `(!data.exists() && …)` | **로그인하지 않은 방문자도** 없던 항목을 새로 만들 때만 |
| 방문자 생성 조건 `status === 'pending'` | 방문자가 몰래 `가능` 으로 만들 수 없음 |
| 방문자 생성 조건 `!answer` | 방문자가 자기 질문에 답을 달 수 없음 |
| `.validate` | 글자 수(2~300), 학번(2~20자), `status` 값 제한, `createdAt` 숫자, `ip` 45자 이하 |
| 항목의 필드 화이트리스트 | `pledges` 는 `text`·`studentId`·`status`·`createdAt`·`author`·`ip`, `qna` 는 `question`·`studentId`·`createdAt`·`answer`·`author`·`ip` 만 허용하고 `$other` 규칙으로 나머지 필드를 거부 |
| `.indexOn: ["createdAt"]` | 최신순 정렬을 빠르게 (없으면 콘솔에 경고가 뜸) |
| `roles` `.read` | 관리자만 관리자 목록을 읽을 수 있음 |
| `roles` `.write: false` | 앱으로는 아무도 못 바꿈 — **Firebase 콘솔에서만** 등록·해제 |

`.validate` 는 관리자 수정에도 적용되므로, "처음 만들 때만" 조건은 `.write` 에 넣었습니다.
그래서 관리자가 `status` 나 `answer` 만 바꿔도 규칙에 걸리지 않습니다.

관리자 판정은 `auth != null` 이 아니라 **`roles` 값**을 봅니다.
그래서 로그인만 한 계정(익명 로그인 포함)은 방문자와 똑같이 취급되고, 답변·상태 변경·삭제·스위치를 못 합니다.

## 8. 관리자 등록하기 (`roles`)

관리자를 지정하는 곳은 Realtime Database 의 **`roles`** 하나입니다.
규칙에서 `roles` 는 `.write: false` 라서 앱으로는 바꿀 수 없고, **Firebase 콘솔에서만** 바꿀 수 있습니다.

### 8-1. 관리자 계정 만들기

1. Firebase 콘솔 → **빌드 → Authentication → 시작하기**
2. **Sign-in method** 탭 → **Google** (또는 **이메일/비밀번호**) 사용 설정
3. **Users** 탭 → **사용자 추가** 로 관리자 계정을 만듭니다(예: 후보 본인 계정).
4. 목록에서 그 계정의 **UID** 를 복사합니다(`AbCdEf123…` 같은 문자열).

### 8-2. `roles` 에 관리자로 등록하기

Realtime Database → **데이터** 탭 → `roles` 옆 `+` → 아래 **둘 중 한 가지** 방법으로 넣습니다.

방법 A — `roles/{uid}` 에 문자열 `"admin"` (다른 프로젝트에서 쓰던 방식):

```json
{
  "AbCdEf123…": "admin"
}
```

방법 B — `roles/admin/{uid}` 에 `true`:

```json
{
  "admin": {
    "AbCdEf123…": true
  }
}
```

두 방법 모두 규칙에서 똑같이 관리자로 인정되고, 섞어 써도 됩니다.
관리자를 해제하려면 그 값을 지우면 됩니다(방법 A 는 `"admin"` 삭제, 방법 B 는 `true` 삭제).

> 콘솔에서 직접 고치기 때문에 `.write: false` 여도 저장됩니다. 콘솔은 보안 규칙을 거치지 않습니다.

### 8-3. 확인

관리자 콘솔(`https://sp.jjy0205.site/admin/`)에서 Firebase Auth 로 로그인한 뒤:

- `qna/{id}/answer` 에 답변을 쓰면 저장되고,
- `pledges/{id}/status` 를 `possible` / `impossible` 로 바꾸면 저장되고,
- `feature/pledge` 를 `false` 로 바꾸면 사이트에서 공약 섹션이 사라집니다.

반대로 `roles` 에 없는 계정(로그인만 한 계정 포함)이 같은 일을 하면 `PERMISSION_DENIED` 가 납니다.

## 9. 관리자 콘솔 (`https://sp.jjy0205.site/admin/`)

공약 상태 바꾸기, 질문 답변 달기, 섹션 켜기/끄기를 **웹 화면에서** 하려면 관리자 콘솔을 씁니다.
파일은 `admin/index.html`, `admin/admin.css`, `admin/admin.js` 세 개이고,
Firebase 설정은 루트의 `firebase-config.js`(`window.FIREBASE_CONFIG`)를 그대로 가져다 씁니다.

### 9-1. 준비 (한 번만)

1. Firebase Console → **Authentication → 시작하기**.
2. **Sign-in method** 탭 → **이메일/비밀번호** 사용 설정.
3. **Settings → 승인된 도메인** 에 `sp.jjy0205.site` 가 있는지 확인하고, 없으면 추가합니다.
4. **Users** 탭 → **사용자 추가** 로 관리자 계정(이메일 + 비밀번호)을 만듭니다.
5. 그 계정의 **UID** 를 **8번** 방법으로 `roles` 에 등록합니다.

> 관리자 계정을 만드는 화면은 콘솔에 없습니다(누구나 가입할 수 있으면 안 되므로).
> 계정은 항상 Firebase Console 에서 만듭니다.

### 9-2. 쓰는 법

1. <https://sp.jjy0205.site/admin/> 를 엽니다. (사이트 어디에도 링크되어 있지 않고, 검색에도 나오지 않습니다.)
2. 이메일/비밀번호로 로그인합니다.
3. `roles` 에 없는 계정이면 **관리자 권한이 없습니다** 화면이 나오고, 그 계정의 **UID** 가 함께 표시됩니다.
   그 UID 를 `roles` 에 넣고 **권한 다시 확인** 을 누르면 바로 관리자 화면으로 바뀝니다.
4. 관리자로 확인되면 세 가지를 할 수 있습니다.
   - **기능 스위치** — `feature/pledge`, `feature/QandA` 를 각각 켜고 끕니다. 끄면 방문자 사이트에서 그 섹션이 바로 사라집니다.
   - **공약 제안** — 최신순 목록에서 `가능` / `불가능` / `검토 중` 으로 상태를 바꾸고, `삭제` 로 지웁니다.
   - **질문과 답변** — 최신순 목록에서 답변을 쓰고 `답변 저장`, 질문 자체는 `삭제`. 답변을 비우고 저장하면 답변이 지워집니다(확인 창이 뜹니다).
5. 오른쪽 위 **로그아웃** 으로 나갑니다. 같은 브라우저는 로그인 상태가 유지되니, 공용 기기에서는 꼭 로그아웃하세요.

목록의 내용·이름·학번·IP·시각은 전부 `textContent` 로만 그립니다. 제안이나 질문에 HTML·스크립트를 넣어도
그대로 글자로 보이고 실행되지 않습니다.

### 9-3. 콘솔이 안 될 때 (Firebase 콘솔에서 직접)

1. **Realtime Database → 데이터** 에서 `pledges` → 항목 클릭
2. `status` 값을 `possible`(가능) 또는 `impossible`(불가능) 로 수정 → 자동 저장
3. `qna` → 항목 클릭 → `answer` 옆 `+` → 답변 입력

> 콘솔에서 직접 고칠 때는 로그인 상태이므로 규칙에 걸리지 않습니다.
> 웹 콘솔(`/admin/`)에서는 Firebase **Authentication** 으로 로그인하고 그 UID 가 `roles` 에 있어야 합니다(8번).
> 로그인만 해서는 아무것도 바꿀 수 없습니다.

## 10. GitHub Pages 에 올리기

이 파일들은 이미 저장소 **<https://github.com/jungjaeyoon99/sp>** (`main`) 에 올라가 있고,
`CNAME` 파일에 `sp.jjy0205.site` 가 들어 있습니다. 저장소에서 남은 일은 Pages 를 켜는 것뿐입니다.

1. 저장소 **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `/ (root)`** → Save.
2. 몇 분 뒤 `https://sp.jjy0205.site` 로 열립니다. (커스텀 도메인은 `CNAME` 파일 덕분에 자동으로 잡힙니다.
   안 잡히면 Settings → Pages → Custom domain 에 `sp.jjy0205.site` 를 한 번 입력하세요.)
3. DNS: `sp` 는 **서브도메인**이라 A 레코드가 아니라 **CNAME 레코드 하나**만 있으면 됩니다.
   - 이름(호스트): `sp`
   - 값(대상): `jungjaeyoon99.github.io`
   - TTL: 기본값 그대로

   > ⚠️ `sp.jjy0205.site` 에 A 레코드를 만들지 마세요. 루트 도메인(`jjy0205.site`)의 A 레코드
   > (`185.199.108~111.153`)를 그대로 복사하면 GitHub Pages 가 도메인을 확인하지 못합니다.
   > 서브도메인은 CNAME 만 씁니다. (`www` 도 쓰지 않으므로 A/AAAA 레코드가 필요 없습니다.)
4. `Enforce HTTPS` 를 켭니다(인증서 발급까지 몇 분~몇 시간 걸릴 수 있습니다).

> ⚠️ 같은 주소(`sp.jjy0205.site`)는 GitHub Pages 저장소 하나만 쓸 수 있습니다.
> 다른 저장소가 이미 이 주소를 Custom domain 으로 쓰고 있다면 그쪽을 먼저 비워야 합니다.
> (`admin.`, `school.`, `link.`, `lol.`, `bot.` 같은 다른 서브도메인은 각각 다른 저장소가 쓰고 있고,
> 이 저장소는 `sp.` 를 씁니다. 맨 도메인 `jjy0205.site` 는 지금 GitHub Pages 가 아닌 다른 곳을 가리키므로,
> QR 코드와 안내 링크는 `https://sp.jjy0205.site` 로 넣어 주세요.)

파일을 직접 다시 올려야 할 때는:

1. GitHub 에서 저장소를 열고 **Add file → Upload files** 로 `jjyphoto.png`, `slides/` 를 올립니다.
2. `firebase-config.js` 도 같은 방법으로 올립니다.

> `firebase-config.js` 는 공개되어도 되는 값입니다. 보안은 `database.rules.json` 이 담당합니다.
> 그래도 저장소에 올리기 싫으면 `.gitignore` 에 넣고, GitHub Pages 에는 올리지 않고
> 직접 서버에만 두면 됩니다. (그 경우 사이트에서 Firebase 기능이 꺼집니다.)

## 11. 내 컴퓨터에서 미리 보기

```bash
cd jjy0205-campaign-web
python -m http.server 8000
# 방문자 사이트: http://localhost:8000
# 관리자 콘솔:   http://localhost:8000/admin/
```

`index.html` 을 그냥 더블클릭해도 되지만, Firebase 와 이미지가 제대로 불러와지도록
위처럼 작은 서버로 여는 것을 권합니다.
`localhost` 는 Firebase 의 승인된 도메인에 자동으로 포함되지 않으므로, 로컬에서 관리자 로그인까지
시험하려면 **Authentication → Settings → 승인된 도메인** 에 `localhost` 를 추가해야 합니다.

## 12. 자주 나는 문제

| 증상 | 원인 / 해결 |
| --- | --- |
| 공약·질문 섹션이 안 보임 | `feature/pledge`, `feature/QandA` 가 `true` 인지 확인 (대문자 주의) |
| 콘솔에 `firebase-config.js 파일이 없습니다` | `firebase-config.example.js` 를 복사해 `firebase-config.js` 로 저장 |
| 콘솔에 `값이 아직 예시 그대로입니다` | `YOUR_...` 를 실제 값으로 바꾸지 않음 |
| 제출이 안 되고 권한 오류 | `database.rules.json` 을 콘솔에 게시하지 않음 |
| 슬라이드 자리에 안내 박스가 나옴 | `slides/1.png` 등 파일이 없거나 `app.js` 의 `SLIDES` 목록과 이름이 다름 |
| 사진 자리에 이름만 나옴 | `jjyphoto.png` 파일이 없음 |
| 폼을 제출하면 "지금은 제출을 받을 수 없어요" | `firebase-config.js` 가 없거나 값이 예시 그대로임 |
| IP 가 계속 `unknown` | 광고 차단기·프라이버시 브라우저가 `api.ipify.org` 를 막음 (정상 동작) |
| 목록이 최신순이 아님 | `.indexOn` 이 규칙에 있는지, `createdAt` 이 숫자인지 확인 |
| 관리자 콘솔에서 답변·상태 변경이 `PERMISSION_DENIED` | 로그인한 계정의 UID 가 `roles` 에 없음 → 8번 보고 등록 |
| 방문자 제출은 되는데 관리자만 안 됨 | `roles/{uid}: "admin"` 또는 `roles/admin/{uid}: true` 의 키 이름(UID)이 맞는지 확인 |
| 관리자 로그인이 `auth/invalid-credential` | Firebase Authentication → Users 에 그 이메일 계정이 있는지, 비밀번호가 맞는지 확인 |
| 관리자 로그인이 `auth/operation-not-allowed` | Authentication → Sign-in method 에서 **이메일/비밀번호** 를 사용 설정 |
| 관리자 로그인이 `auth/unauthorized-domain` | Authentication → Settings → 승인된 도메인 에 `sp.jjy0205.site` 추가 |
| 관리자 화면에 "관리자 권한이 없습니다" | 화면에 나온 UID 를 `roles` 에 등록한 뒤 **권한 다시 확인** (8번) |
| 관리자 콘솔의 목록·스위치가 전부 `PERMISSION_DENIED` | `database.rules.json` 이 콘솔에 게시되지 않음(기본 잠금 규칙 상태) → 5번 규칙 게시 |

## 13. 고치기 쉬운 것들

| 바꾸고 싶은 것 | 파일 | 위치 |
| --- | --- | --- |
| 슬라이드 목록 | `app.js` | 맨 위 `var SLIDES = [...]` |
| 색깔(배경, 강조색) | `styles.css` | 맨 위 `:root` 안의 값들 |
| 히어로 문구 | `index.html` | `.hero__title`, `.hero__tagline` |
| 하단 문의 문구 | `index.html` | `.footer` |
| 한 번에 보여줄 목록 개수 | `app.js` | `var MAX_FEED = 100;` |
| 연속 제출 제한 시간 | `app.js` | `var SUBMIT_COOLDOWN_MS = 30000;` |
| 관리자 콘솔 색·여백 | `admin/admin.css` | 맨 위 `:root` 안의 값들 |
| 관리자 콘솔 문구 | `admin/index.html` | 각 `.card__title`, `.card__desc` |
| 관리자 판정 기준 | `admin/admin.js` | `checkAdmin()` (지금은 `roles` 만 봄) |

---

문의: 후보 정재윤에게 직접 말을 걸어주세요 :)
