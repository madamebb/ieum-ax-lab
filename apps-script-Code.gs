/**
 * ============================================================
 *  이음 AX 연구소 — 홈페이지 '강의 의뢰하기' 접수용 Google Apps Script
 * ------------------------------------------------------------
 *  하는 일
 *   1) 홈페이지(index.html)의 의뢰 모달에서 보낸 JSON을 받아
 *      구글 시트 '이음AX연구소_강의의뢰_접수'에 1행씩 누적
 *   2) 같은 내용을 지메일(a97920122@gmail.com)로 정리해 발송
 *      - 회신(replyTo)은 의뢰자가 적은 이메일로 걸어 바로 답장 가능
 *
 *  설치 순서 (지수님이 구글 화면에서 1회만)
 *   ① 시트 열기 → 확장 프로그램 → Apps Script
 *   ② 이 파일 내용 전체를 Code.gs 에 붙여넣고 저장(Ctrl+S)
 *   ③ 배포 → 새 배포 → 유형 '웹 앱'
 *        - 설명: 강의의뢰 접수
 *        - 다음 사용자로 실행: 나(a97920122@gmail.com)
 *        - 액세스 권한: 모든 사용자
 *      → 배포 → 권한 허용(계정 선택 → 고급 → 이동 → 허용)
 *   ④ 나오는 '웹 앱 URL'(…/exec)을 복사
 *   ⑤ 홈페이지 index.html 의
 *        const APPS_SCRIPT_URL = 'YOUR_APPS_SCRIPT_URL_HERE';
 *      부분에 그 URL을 붙여넣고 저장 → 배포
 *
 *  참고
 *   - 코드를 고치면 '배포 → 배포 관리 → 수정(연필) → 새 버전'으로 다시 배포해야 반영됩니다.
 *   - 홈페이지는 CORS preflight를 피하려고 Content-Type: text/plain 으로 POST합니다.
 *     그래서 여기서는 e.postData.contents 를 직접 JSON.parse 합니다.
 * ============================================================
 */

/** 접수 시트 ID — '이음AX연구소_강의의뢰_접수' */
var SPREADSHEET_ID = '1ERzsms1cU-rp2FpaPdEiN2kOS2p_wGfWHvMRe98J2s0';

/** 접수 시트의 탭 이름 (탭 이름을 바꾸면 여기도 함께 바꿔 주세요) */
var SHEET_NAME = '접수';

/** 의뢰 알림을 받을 메일 주소 */
var NOTIFY_EMAIL = 'a97920122@gmail.com';

/** 시간대 — 접수일시를 한국 시각으로 기록 */
var TIMEZONE = 'Asia/Seoul';

/** 시트 헤더 (새 시트에 헤더가 없으면 자동으로 채웁니다) */
var HEADERS = [
  '접수일시',
  '희망날짜',
  '강의시간',
  '기관명',
  '강의주제',
  '담당자',
  '연락처',
  '이메일',
  '요청사항',
  '상태'
];


/* ============================================================
 *  POST — 홈페이지 의뢰 폼 접수
 * ============================================================ */
function doPost(e) {
  try {
    var data = readPayload(e);

    var hopeDate = clean(data.date);       // 희망 날짜 (없으면 '날짜 미정(협의)')
    var lectureTime = clean(data.time);    // 강의 시간
    var org = clean(data.org);             // 기관 / 기업명
    var topic = clean(data.topic);         // 강의 주제
    var manager = clean(data.manager);     // 담당자 성함
    var phone = clean(data.phone);         // 연락처
    var email = clean(data.email);         // 이메일
    var note = clean(data.note);           // 대상 인원 · 기타 요청사항

    if (!hopeDate) hopeDate = '날짜 미정(협의)';

    // 필수 항목이 비어 있으면 접수하지 않고 사유를 돌려줍니다.
    var missing = [];
    if (!lectureTime) missing.push('강의 시간');
    if (!org) missing.push('기관 / 기업명');
    if (!topic) missing.push('강의 주제');
    if (!manager) missing.push('담당자 성함');
    if (!phone) missing.push('연락처');
    if (!isEmail(email)) missing.push('이메일');
    if (missing.length) {
      return jsonOut({ ok: false, error: '필수 항목 누락: ' + missing.join(', ') });
    }

    var now = new Date();
    var receivedAt = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');

    // 1) 구글 시트에 1행 추가
    var sheet = getSheet_();
    sheet.appendRow([
      receivedAt,   // 접수일시
      hopeDate,     // 희망날짜
      lectureTime,  // 강의시간
      org,          // 기관명
      topic,        // 강의주제
      manager,      // 담당자
      phone,        // 연락처
      email,        // 이메일
      note,         // 요청사항
      '접수'        // 상태
    ]);

    // 2) 지메일 발송
    var subject = '[강의의뢰] ' + hopeDate + ' · ' + org + ' (' + manager + ' 님)';
    var body = buildMailBody_({
      receivedAt: receivedAt,
      hopeDate: hopeDate,
      lectureTime: lectureTime,
      org: org,
      topic: topic,
      manager: manager,
      phone: phone,
      email: email,
      note: note
    });

    var mailOptions = { name: '이음 AX 연구소 홈페이지' };
    if (isEmail(email)) mailOptions.replyTo = email;

    MailApp.sendEmail(NOTIFY_EMAIL, subject, body, mailOptions);

    return jsonOut({ ok: true, receivedAt: receivedAt, mailTo: NOTIFY_EMAIL });

  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}


/* ============================================================
 *  GET — 주소를 브라우저로 열었을 때 동작 확인용
 * ============================================================ */
function doGet() {
  return ContentService
    .createTextOutput('이음 AX 연구소 강의의뢰 접수 API가 정상 동작 중입니다. (POST 전용)')
    .setMimeType(ContentService.MimeType.TEXT);
}


/* ============================================================
 *  내부 도우미
 * ============================================================ */

/** 요청 본문을 객체로. (text/plain JSON 우선, 실패 시 폼 파라미터) */
function readPayload(e) {
  if (e && e.postData && e.postData.contents) {
    var raw = String(e.postData.contents).trim();
    if (raw) {
      try {
        return JSON.parse(raw);
      } catch (ignore) {
        // JSON이 아니면 아래 파라미터 방식으로 시도
      }
    }
  }
  if (e && e.parameter) return e.parameter;
  return {};
}

/** 시트를 찾고, 비어 있으면 헤더를 채워 돌려줍니다. */
function getSheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** 메일 본문 — 항목별로 정리하고 맨 아래 시트 바로가기를 붙입니다. */
function buildMailBody_(d) {
  var sheetUrl = 'https://docs.google.com/spreadsheets/d/' + SPREADSHEET_ID + '/edit';
  var lines = [
    '홈페이지에서 새 강의 의뢰가 접수되었습니다.',
    '',
    '· 희망 날짜 : ' + d.hopeDate,
    '· 강의 시간 : ' + d.lectureTime,
    '· 기관 / 기업명 : ' + d.org,
    '· 강의 주제 : ' + d.topic,
    '· 담당자 : ' + d.manager,
    '· 연락처 : ' + d.phone,
    '· 이메일 : ' + d.email,
    '· 대상 인원 · 요청사항 : ' + (d.note ? d.note : '(없음)'),
    '',
    '· 접수일시 : ' + d.receivedAt,
    '',
    '— 접수 내역 시트 : ' + sheetUrl,
    '',
    '이 메일에 그대로 회신하면 의뢰자 이메일로 답장이 갑니다.'
  ];
  return lines.join('\n');
}

/** 문자열 정리 (null·undefined → '', 앞뒤 공백 제거, 길이 제한) */
function clean(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/\s+$/, '').replace(/^\s+/, '').substring(0, 2000);
}

/** 이메일 형식 확인 */
function isEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
}

/** JSON 응답 */
function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
