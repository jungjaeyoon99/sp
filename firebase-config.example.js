/* =========================================================
   firebase-config.example.js
   ---------------------------------------------------------
   1) 이 파일을 같은 폴더에 "firebase-config.js" 라는 이름으로 복사하세요.
   2) Firebase 콘솔 → 프로젝트 설정(톱니) → 일반 → 내 앱 → SDK 설정 및 구성
      → "구성" 을 골라 아래 값들을 실제 값으로 바꿔 넣으세요.
   3) firebase-config.js 는 사이트에 공개되어도 되는 값입니다.
      실제 보안은 database.rules.json 이 담당합니다.
   ========================================================= */

window.FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};
