/**
 * ============================================================
 *  홍성군노인종합복지관 · 업무 수요조사 DB (Google Apps Script)
 * ------------------------------------------------------------
 *  하는 일
 *   1) /hongseong 페이지에서 보낸 응답 JSON을 구글 시트
 *      '홍성군_업무수요조사_DB' 의 '응답_DB' 탭에 1행씩 누적
 *   2) doGet ?action=summary  → 실시간 현황용 집계 JSON
 *      (성함·닉네임은 절대 포함하지 않습니다)
 *   3) doGet ?action=csv      → 강사용 CSV 내려받기
 *      (역시 성함·닉네임 제외)
 *
 *  설치 (지수님이 구글 화면에서 1회, 약 2분)
 *   ① 시트 열기 → 확장 프로그램 → Apps Script
 *   ② 이 파일 내용 전체를 Code.gs 에 붙여넣고 저장(Ctrl+S)
 *   ③ 배포 → 새 배포 → 유형 '웹 앱'
 *        - 설명: 홍성군 업무수요조사
 *        - 다음 사용자로 실행: 나
 *        - 액세스 권한: 모든 사용자
 *      → 배포 → 권한 허용(계정 선택 → 고급 → 이동 → 허용)
 *   ④ 나온 웹 앱 주소(…/exec)를 페이지 아래 '강사용 설정'에 붙여넣기
 *      (또는 주소 끝에 ?api=웹앱주소 를 붙여 열기 — 재배포 불필요)
 *
 *  참고
 *   - 코드를 고치면 배포 → 배포 관리 → 수정 → 새 버전 으로 다시 배포합니다.
 *   - 브라우저는 CORS preflight를 피하려고 Content-Type: text/plain 으로 POST합니다.
 * ============================================================
 */

/** 응답 시트 ID — '홍성군_업무수요조사_DB' */
var SPREADSHEET_ID = '1DWT2ME6R5Z5kvvr3XAhBvW8dyxPulZYmiIVVmLj7Rjw';

/** 응답 탭 이름 */
var SHEET_NAME = '응답_DB';

/** 시간대 */
var TIMEZONE = 'Asia/Seoul';

/** 시트 헤더 (1~10번 문항 + 응답ID) */
var HEADERS = [
  '제출시각',
  '1.담당업무영역',
  '2.업무도구',
  '3.반복업무',
  '4.번거로운이유',
  '5.개인정보수준',
  '6.희망앱방향',
  '7.결과형태',
  '8.우선해결업무',
  '9.AI경험',
  '9-1.수업에바라는점',
  '10.성함_닉네임',
  '응답ID'
];

/** 문항별 선택지 — 이 순서대로 집계합니다. 목록에 없는 값은 '기타'로 묶습니다. */
var OPTIONS = {
  q1: ['사례관리·상담', '프로그램 기획·운영', '행정·회계·홍보', '재가·돌봄·경로식당'],
  q2: ['한글(HWP)', '엑셀', '구글 문서·시트', '카카오톡·문자', '종이 서류', '복지관 전용 전산망'],
  q3: ['일지·보고서·공문 초안 작성', '출석부·명단·일정 관리', '대상자 안내·안부 문자·상담 기록',
       '홍보 포스터·안내문 제작', '설문·통계·자료 취합'],
  q4: ['매번 복사·붙여넣기 반복', '문구·양식 고민', '여러 사람 자료 취합', '수식·통계 계산'],
  q5: ['어르신 성함·연락처 등 민감정보 포함', '내부 일정·통계 등 비식별 위주', '구분이 어려움'],
  q6: ['복지관 직원들이 함께 쓰는 공용 업무 앱', '내 업무 시간을 줄여주는 개인 맞춤형 앱', '둘 다 관심 있음', '수업 중 추천받고 싶음'],
  q7: ['버튼 눌러 문구·보고서 복사', '엑셀·PDF 파일 내려받기', '화면에서 바로 체크·조회', '문자·카카오톡 공유용 링크'],
  q9: ['거의 처음 써 봄', '챗GPT 등을 가끔 검색·질문 용도로 사용', '문서·업무에 자주 활용 중']
};

/** 필수 문항 */
var REQUIRED = ['q1', 'q3', 'q6'];


/* ============================================================
 *  GET — 실시간 현황 / CSV / 상태 확인
 * ============================================================ */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'ping';
  try {
    if (action === 'summary') return jsonOut(buildSummary_());
    if (action === 'csv') return csvOut(buildCsv_());
    return jsonOut({
      ok: true,
      service: '홍성군 업무 수요조사 API',
      message: '정상 동작 중입니다. (제출은 POST, 현황은 ?action=summary)',
      total: countRows_()
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}


/* ============================================================
 *  POST — 응답 1건 저장
 * ============================================================ */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);

    var data = readPayload(e);
    if (data.action && data.action !== 'submit') {
      return jsonOut({ ok: false, error: '지원하지 않는 action 입니다.' });
    }

    var a = data.answers || data;
    var id = clean(data.id || a.id).substring(0, 60);

    // 필수 문항 확인
    var missing = [];
    for (var i = 0; i < REQUIRED.length; i++) {
      var k = REQUIRED[i];
      var v = a[k];
      if (!v || (v instanceof Array && v.length === 0) || String(v).trim() === '') {
        missing.push(k);
      }
    }
    if (missing.length) {
      return jsonOut({ ok: false, error: '필수 항목 누락: ' + missing.join(', ') });
    }

    var sheet = getSheet_();

    // 같은 응답ID가 이미 있으면 저장하지 않고 성공으로 돌려줍니다(두 번 누름 방지)
    if (id && hasId_(sheet, id)) {
      return jsonOut({ ok: true, duplicate: true, receivedAt: nowText_() });
    }

    var row = [
      nowText_(),
      join_(a.q1),
      join_(a.q2),
      join_(a.q3),
      join_(a.q4),
      join_(a.q5),
      join_(a.q6),
      join_(a.q7),
      clean(a.q8).substring(0, 1000),
      join_(a.q9),
      clean(a.q9note).substring(0, 1000),
      clean(a.q10).substring(0, 60),
      id
    ];
    sheet.appendRow(row);

    return jsonOut({ ok: true, receivedAt: row[0], total: countRows_() });

  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}


/* ============================================================
 *  집계 (성함·닉네임 제외)
 * ============================================================ */
function buildSummary_() {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  var rows = last > 1 ? sheet.getRange(2, 1, last - 1, HEADERS.length).getValues() : [];

  var out = {
    ok: true,
    total: 0,
    updatedAt: nowText_(),
    q1: [], q2: [], q3: [], q4: [], q5: [], q6: [], q7: [], q9: [],
    ideas: [],
    etc: { q1: [], q2: [], q3: [], q4: [], q5: [], q6: [], q7: [], q9: [] }
  };

  var buckets = {};
  ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q9'].forEach(function (key) {
    var b = {};
    OPTIONS[key].forEach(function (opt) { b[opt] = 0; });
    b['기타'] = 0;
    buckets[key] = b;
  });

  rows.forEach(function (row) {
    if (!row[0] && !row[1]) return;
    out.total++;

    ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q9'].forEach(function (key) {
      var colIndex = columnIndex_(key);
      var cell = String(row[colIndex] || '').trim();
      if (!cell) return;
      var parts = cell.split(/\s*[,;]\s*/).filter(function (s) { return s; });
      var hasEtc = false;
      parts.forEach(function (p) {
        var base = p.replace(/^기타\s*[:：]?\s*/, '').trim();
        if (OPTIONS[key].indexOf(base) >= 0) {
          buckets[key][base]++;
        } else {
          hasEtc = true;
          if (out.etc[key].length < 200) out.etc[key].push(base);
        }
      });
      if (hasEtc) buckets[key]['기타']++;
    });

    var idea = cellText_(row[columnIndex_('q8')]).trim();
    if (idea) out.ideas.push({ text: idea.substring(0, 400), at: cellText_(row[0]).substring(11, 16) });
  });

  ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7', 'q9'].forEach(function (key) {
    var list = [];
    OPTIONS[key].forEach(function (opt) {
      if (buckets[key][opt] > 0) list.push({ label: opt, count: buckets[key][opt] });
    });
    if (buckets[key]['기타'] > 0) list.push({ label: '기타', count: buckets[key]['기타'] });
    out[key] = list;
  });

  out.ideas = out.ideas.reverse().slice(0, 80);  // 최신 순
  return out;
}


/* ============================================================
 *  CSV (성함·닉네임 제외)
 * ============================================================ */
function buildCsv_() {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  var rows = last > 1 ? sheet.getRange(2, 1, last - 1, HEADERS.length).getValues() : [];

  var hide = [columnIndex_('q10'), HEADERS.length - 1]; // 성함, 응답ID
  var head = HEADERS.filter(function (_, i) { return hide.indexOf(i) < 0; });

  var lines = [head.map(csvCell_).join(',')];
  rows.forEach(function (row) {
    if (!row[0] && !row[1]) return;
    var cells = row.filter(function (_, i) { return hide.indexOf(i) < 0; });
    lines.push(cells.map(function(v){ return csvCell_(cellText_(v)); }).join(','));
  });
  return lines.join('\r\n');
}


/* ============================================================
 *  내부 도우미
 * ============================================================ */

/** 시트를 찾고, 비어 있으면 헤더를 채워 돌려줍니다. */
function getSheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
    formatHeader_(sheet);
  }
  return sheet;
}

/** 시트를 처음 만들 때 한 번 실행해도 됩니다. */
function setup() {
  var sheet = getSheet_();
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADERS);
  formatHeader_(sheet);
  return '준비 완료 — ' + SPREADSHEET_ID;
}

function formatHeader_(sheet) {
  sheet.getRange(1, 1, 1, HEADERS.length)
    .setFontWeight('bold')
    .setBackground('#EDE9FE')
    .setFontColor('#2F2A5B');
  sheet.setFrozenRows(1);
  sheet.setColumnWidth(1, 150);
  sheet.setColumnWidth(columnIndex_('q8') + 1, 320);
  sheet.setColumnWidth(columnIndex_('q10') + 1, 120);
}

/** 문항 키 → 시트 열 인덱스(0부터) */
function columnIndex_(key) {
  var map = { q1: 1, q2: 2, q3: 3, q4: 4, q5: 5, q6: 6, q7: 7, q8: 8, q9: 9, q9note: 10, q10: 11, id: 12 };
  return map[key];
}

function countRows_() {
  var sheet = getSheet_();
  var last = sheet.getLastRow();
  if (last <= 1) return 0;
  var values = sheet.getRange(2, 1, last - 1, 1).getValues();
  var n = 0;
  values.forEach(function (r) { if (String(r[0] || '').trim()) n++; });
  return n;
}

function hasId_(sheet, id) {
  var last = sheet.getLastRow();
  if (last <= 1) return false;
  var col = columnIndex_('id') + 1;
  var values = sheet.getRange(2, col, last - 1, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === id) return true;
  }
  return false;
}

/** 요청 본문을 객체로 (text/plain JSON 우선, 실패 시 폼 파라미터) */
function readPayload(e) {
  if (e && e.postData && e.postData.contents) {
    var raw = String(e.postData.contents).trim();
    if (raw) {
      try { return JSON.parse(raw); } catch (ignore) {}
    }
  }
  if (e && e.parameter) return e.parameter;
  return {};
}

function join_(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Array) {
    var parts = [];
    v.forEach(function (x) {
      var s = clean(x).substring(0, 300);
      if (s) parts.push(s);
    });
    return parts.join(', ').substring(0, 1500);
  }
  return clean(v).substring(0, 1500);
}

function clean(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/^\s+/, '').replace(/\s+$/, '');
}

/** 시트 셀 값을 글자로 (날짜 셀은 'yyyy-MM-dd HH:mm:ss' 로) */
function cellText_(v) {
  if (v === null || v === undefined) return '';
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return Utilities.formatDate(v, TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
  }
  return String(v);
}

function nowText_() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
}

function csvCell_(v) {
  var s = String(v === null || v === undefined ? '' : v).replace(/\r?\n/g, ' ');
  if (/[",]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
  return s;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function csvOut(text) {
  return ContentService.createTextOutput('\uFEFF' + text)
    .setMimeType(ContentService.MimeType.CSV);
}
