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
 *   4) 2회차 '기관 공용 포털 설계 질문지'(20문항)를 같은 스프레드시트의
 *      '공용앱_설계설문' 탭에 1행씩 누적 (1회차 응답·로직은 그대로)
 *        - doPost : payload.formType === 'portal'  →  savePortal_
 *        - doGet ?action=portal_summary → 설계 응답 집계 JSON (20번 제외)
 *          · 보기에 없는 값('기타: …')은 '기타'로 세고, 적힌 문구는 etcText 로 돌려줍니다.
 *        - doGet ?action=portal_csv     → 설계 응답 CSV (20번 제외)
 *
 *  이미 배포된 웹 앱에 이 기능을 더할 때
 *   - 아래 ②~③ 대로 붙여넣고 저장한 뒤
 *   - **배포 → 배포 관리 → 수정(연필) → 버전: 새 버전 → 배포**
 *   - 주소는 그대로이고, 1회차 /hongseong 페이지도 그대로 동작합니다.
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
 *  2회차 — 기관 공용 포털 실무 설계 질문지 (같은 스프레드시트, 다른 탭)
 *  · 응답_DB(1회차)는 건드리지 않습니다.
 * ============================================================ */

/** 설계 설문 탭 이름 */
var PORTAL_SHEET_NAME = '공용앱_설계설문';

/** 문항 키 (시트 열 순서 = 이 순서, 앞에 제출시각, 뒤에 응답ID) */
var PORTAL_KEYS = ['q1','q2','q3','q4','q5','q6','q7','q8',
                   'q9','q10','q11','q12','q13','q14','q15','q16','q17','q18','q19','q20'];

/** 시트 헤더 (제출시각 + 1~20번 + 응답ID = 22열) */
var PORTAL_HEADERS = [
  '제출시각',
  '1.소속·담당업무',
  '2.소통·공유도구',
  '3.최우선기능',
  '4.로그인·보안',
  '5.수업비중',
  '6.통합기준',
  '7.주사용환경',
  '8.수정관리권한',
  '9.만족도_불편',
  '10.응답방식',
  '11.필수기능',
  '12.상세스펙_만족도',
  '13.예약방식',
  '14.보드항목',
  '15.상세스펙_공간규칙',
  '16.실적취합_어려움',
  '17.월간입력항목',
  '18.상세스펙_실적지표',
  '19.추가전달사항',
  '20.성함_닉네임',
  '응답ID'
];

/** 복수·단일 선택 문항의 선택지 — 이 순서대로 집계합니다. */
var PORTAL_OPTIONS = {
  q1: ['프로그램 기획·운영', '사례관리·상담', '재가·돌봄·경로식당', '행정·회계·홍보', '노인일자리·사회참여', '응급안전·시설관리'],
  q2: ['카카오톡·문자', '복지관 전용 전산망(ERP)', '구글 드라이브·시트', '한글(HWP)·엑셀 파일 공유', '종이 대장·게시판'],
  q3: ['① 프로그램 만족도·욕구조사 자동 통계기', '② 복지관 공통 행사·일정 & 공간 예약 보드', '③ 사업별 월간 운영 실적 취합 대시보드', '④ 세 가지 모두 시급함(통합 필수)'],
  q4: ['기관 공통 PIN(4자리)만 입력하고 직원 보드 쓰기', '부서·개인별 계정으로 로그인해 수정 이력 남기기', '하이브리드(어르신 설문은 로그인 없이 링크로, 직원 보드만 PIN 잠금)'],
  q5: ['내 업무용 개인 앱(70%) + 공용 앱 이해·테스트(30%)', '개인 앱(50%) + 공용 앱 제작(50%)', '공용 앱 완성 집중(70%) + 개인 앱 체험(30%)'],
  q6: ['복지관 공식 사업명·담당자 마스터 목록을 두고 선택하면 3개 탭이 자동 연결', '부서(팀) 단위로만 묶이고 세부 사업명은 각자 입력', '각자 독립적으로 쓰되 한 화면(메뉴)에만 모아두면 됨'],
  q7: ['사무실 PC 위주 (넓은 표·엑셀 복사·한글 작업 중 활용)', '현장·외근 중 스마트폰 위주 (큰 버튼·사진 바로 올리기)', 'PC와 스마트폰 반반'],
  q8: ['모든 직원이 자유롭게 등록·수정·삭제', '등록은 전 직원, 수정·삭제는 작성자(또는 담당팀)만', '총괄 관리자(운영지원·기획팀 등)만 마스터 항목 관리'],
  q9: ['종이 설문지 걷어 엑셀 수기 입력(코딩)', '어르신이 작은 글씨·문항을 어려워하심', '사업마다 문항을 매번 새로 만들고 수정함', '평균·백분율 계산 및 한글 결과보고서 문구 작성'],
  q10: ['어르신이 스마트폰으로 직접 터치', '직원이 종이로 받은 뒤 대리 입력', '둘 다 상황에 따라 병행'],
  q11: ['어르신용 큰 글씨·5점 이모지/별점 화면', 'QR코드·카톡 공유 링크 즉시 생성', '직원용 빠른 대리 입력 모드', '결과보고서용 표·그래프·요약 문구 복사', '엑셀 내려받기'],
  q13: ['복지관 내부 전산망·그룹웨어에 이미 있음', '공용 엑셀·한글 파일이나 화이트보드·종이 대장에 적음', '담당자끼리 카톡·구두로 확인해 종종 겹침이 생김'],
  q14: ['강당·프로그램실·정보화실 등 강의실 예약', '기관 공식 행사·외부 방문·회의 일정', '공용 차량·장비(노트북·빔프로젝터) 대여 현황', '기존 전산망 대체는 어렵고 ‘오늘·이번 주 현황 뷰어’만 필요'],
  q16: ['부서마다 보고 양식(엑셀/한글)이 달라 합치기 어려움', '실인원·연인원·진행 횟수·예산 합산 오류 확인', '기한 내 미제출 부서 확인 및 독촉', '관장님·지자체 보고용 한 장 요약표 작성'],
  q17: ['사업명·담당자·진행 일시(횟수)', '참여 인원(실인원·연인원 구분)', '예산 집행액·잔액', '주요 활동 한 줄 요약 및 현장 사진', '비고·특이사항']
};

/** 선택형(막대·칩) 문항 키 */
var PORTAL_CHOICE_KEYS = ['q1','q2','q3','q4','q5','q6','q7','q8','q9','q10','q11','q13','q14','q16','q17'];

/** 서술형(상세 스펙) 문항 키 */
var PORTAL_TEXT_KEYS = ['q12','q15','q18','q19'];

/** 복수 선택값을 한 셀에 합칠 때 쓰는 구분자 (선택지에 쉼표가 있어도 안전) */
var PORTAL_SEP = ' | ';


/* ============================================================
 *  GET — 실시간 현황 / CSV / 상태 확인
 * ============================================================ */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) || 'ping';
  try {
    if (action === 'summary') return jsonOut(buildSummary_());
    if (action === 'csv') return csvOut(buildCsv_());
    if (action === 'portal_summary') return jsonOut(buildPortalSummary_());
    if (action === 'portal_csv') return csvOut(buildPortalCsv_());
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

    /* 2회차 설계 질문지 — 다른 탭에 저장하고 여기서 끝냅니다. */
    if (data && data.formType === 'portal') {
      return savePortal_(data);
    }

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


/* ============================================================
 *  2회차 설계 질문지 — 저장·집계·CSV
 *  (여기서부터는 1회차 응답_DB와 완전히 별개로 동작합니다)
 * ============================================================ */

/** 문항 키 → 설계 설문 시트 열 인덱스(0부터). 0열은 제출시각. */
function portalCol_(key) {
  var i = PORTAL_KEYS.indexOf(key);
  return i < 0 ? -1 : i + 1;
}

/**
 * 셀 하나를 { opts:[보기], note:'직접 입력문', hasEtc:bool } 로 나눕니다.
 * 저장 형태: '사례관리·상담 | 기타: 운영지원팀'
 * 직접 입력문에 ' | '가 들어 있어도 잘리지 않도록, '기타:' 뒤는 통째로 note 로 봅니다.
 */
function portalParseCell_(cell) {
  var s = cellText_(cell);
  var out = { opts: [], note: '', hasEtc: false };
  var head = s;
  var m = s.match(/기타\s*[:：]\s*/);
  if (m) {
    out.hasEtc = true;
    head = s.slice(0, m.index);
    out.note = s.slice(m.index + m[0].length).trim();
  }
  head.split(PORTAL_SEP).forEach(function (p) {
    var v = p.trim();
    if (v) out.opts.push(v);
  });
  return out;
}

/** 응답자 부서 — 1번 답의 앞 보기, 없으면 직접 입력한 부서명 */
function portalDept_(cell) {
  var parsed = portalParseCell_(cell);
  for (var i = 0; i < parsed.opts.length; i++) {
    var v = parsed.opts[i].replace(/^기타\s*[:：]?\s*/, '').trim();
    if (v) return v;
  }
  return parsed.note;
}

/** 설계 설문 탭을 찾고, 없으면 만들고 헤더를 채웁니다. */
function getPortalSheet_() {
  var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  var sheet = ss.getSheetByName(PORTAL_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(PORTAL_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(PORTAL_HEADERS);
    formatPortalHeader_(sheet);
  }
  return sheet;
}

/** 시트를 미리 준비해 두고 싶을 때 에디터에서 한 번 실행해도 됩니다. */
function setupPortal() {
  var sheet = getPortalSheet_();
  formatPortalHeader_(sheet);
  return '설계 설문 탭 준비 완료 — ' + PORTAL_SHEET_NAME;
}

function formatPortalHeader_(sheet) {
  sheet.getRange(1, 1, 1, PORTAL_HEADERS.length)
    .setFontWeight('bold')
    .setBackground('#EDE9FE')
    .setFontColor('#2F2A5B');
  sheet.setFrozenRows(1);
  sheet.setColumnWidth(1, 150);
  [12, 15, 18, 19].forEach(function (qno) {
    sheet.setColumnWidth(portalCol_('q' + qno) + 1, 320);
  });
  sheet.setColumnWidth(portalCol_('q20') + 1, 120);
}

/** 문항 하나를 시트 셀 값으로 (복수 선택은 ' | '로 연결) */
function portalCell_(key, value) {
  if (key === 'q20') return clean(value).substring(0, 60);
  if (PORTAL_TEXT_KEYS.indexOf(key) >= 0) return clean(value).substring(0, 2000);
  if (value instanceof Array) {
    var parts = [];
    value.forEach(function (x) {
      var s = clean(x).substring(0, 300);
      if (s) parts.push(s);
    });
    return parts.join(PORTAL_SEP).substring(0, 2000);
  }
  return clean(value).substring(0, 2000);
}

/** POST — 설계 응답 1건 저장 (doPost 안에서 호출) */
function savePortal_(data) {
  var a = data.answers || {};
  var id = clean(data.id).substring(0, 60);

  var sheet = getPortalSheet_();

  /* 같은 응답ID가 이미 있으면 저장하지 않고 성공으로 돌려줍니다(두 번 누름 방지) */
  if (id && hasPortalId_(sheet, id)) {
    return jsonOut({ ok: true, form: 'portal', duplicate: true, receivedAt: nowText_() });
  }

  var row = [nowText_()];
  PORTAL_KEYS.forEach(function (k) {
    row.push(portalCell_(k, a[k]));
  });
  row.push(id);

  sheet.appendRow(row);

  return jsonOut({ ok: true, form: 'portal', receivedAt: row[0], total: countPortalRows_() });
}

/** ?action=portal_summary — 선택형 집계 + 서술형 답변 (20번 성함·닉네임 제외) */
function buildPortalSummary_() {
  var sheet = getPortalSheet_();
  var last = sheet.getLastRow();
  var rows = last > 1
    ? sheet.getRange(2, 1, last - 1, PORTAL_HEADERS.length).getValues()
    : [];

  var out = {
    ok: true,
    form: 'portal',
    total: 0,
    updatedAt: nowText_(),
    choice: {},
    texts: {},
    etcText: {}
  };

  var buckets = {};
  PORTAL_CHOICE_KEYS.forEach(function (k) {
    var b = {};
    PORTAL_OPTIONS[k].forEach(function (opt) { b[opt] = 0; });
    b['기타'] = 0;
    buckets[k] = b;
    out.choice[k] = [];
    out.etcText[k] = [];
  });
  PORTAL_TEXT_KEYS.forEach(function (k) { out.texts[k] = []; });

  rows.forEach(function (row) {
    if (!row[0] && !row[1]) return;
    out.total++;

    var at = cellText_(row[0]).substring(11, 16);
    var dept = portalDept_(row[portalCol_('q1')]).trim();

    PORTAL_CHOICE_KEYS.forEach(function (k) {
      var cell = cellText_(row[portalCol_(k)]).trim();
      if (!cell) return;

      var parsed = portalParseCell_(cell);
      var extra = [];

      parsed.opts.forEach(function (p) {
        var base = p.replace(/^기타\s*[:：]?\s*/, '').trim();
        if (!base) return;
        if (PORTAL_OPTIONS[k].indexOf(base) >= 0) buckets[k][base]++;
        else extra.push(base);   /* 보기에 없는 값도 '기타'로 */
      });
      if (parsed.note) extra.push(parsed.note);

      if (parsed.hasEtc || extra.length) {
        buckets[k]['기타']++;
        extra.forEach(function (t) {
          if (out.etcText[k].length < 120) {
            out.etcText[k].push({
              text: t.substring(0, 300),
              at: at,
              dept: dept.substring(0, 30)
            });
          }
        });
      }
    });

    PORTAL_TEXT_KEYS.forEach(function (k) {
      var t = cellText_(row[portalCol_(k)]).trim();
      if (!t) return;
      if (out.texts[k].length < 80) {
        out.texts[k].push({
          text: t.substring(0, 1200),
          at: at,
          dept: dept.substring(0, 30)
        });
      }
    });
  });

  PORTAL_CHOICE_KEYS.forEach(function (k) {
    var list = [];
    PORTAL_OPTIONS[k].forEach(function (opt) {
      if (buckets[k][opt] > 0) list.push({ label: opt, count: buckets[k][opt] });
    });
    if (buckets[k]['기타'] > 0) list.push({ label: '기타', count: buckets[k]['기타'] });
    out.choice[k] = list;
  });

  PORTAL_TEXT_KEYS.forEach(function (k) {
    out.texts[k] = out.texts[k].reverse();  /* 최신 순 */
  });
  PORTAL_CHOICE_KEYS.forEach(function (k) {
    out.etcText[k] = out.etcText[k].reverse();  /* 최신 순 */
  });

  return out;
}

/** ?action=portal_csv — 강사용 CSV (20번 성함·닉네임과 응답ID 제외) */
function buildPortalCsv_() {
  var sheet = getPortalSheet_();
  var last = sheet.getLastRow();

  var skip = [portalCol_('q20'), PORTAL_HEADERS.length - 1];  /* 성함, 응답ID */
  var head = PORTAL_HEADERS.filter(function (_, i) { return skip.indexOf(i) < 0; });
  var lines = [head.map(csvCell_).join(',')];

  if (last > 1) {
    var rows = sheet.getRange(2, 1, last - 1, PORTAL_HEADERS.length).getValues();
    rows.forEach(function (row) {
      if (!row[0] && !row[1]) return;
      var cells = row.filter(function (_, i) { return skip.indexOf(i) < 0; });
      lines.push(cells.map(function (v) { return csvCell_(cellText_(v)); }).join(','));
    });
  }

  return lines.join('\r\n');
}

function countPortalRows_() {
  var sheet = getPortalSheet_();
  var last = sheet.getLastRow();
  if (last <= 1) return 0;
  var values = sheet.getRange(2, 1, last - 1, 1).getValues();
  var n = 0;
  values.forEach(function (r) { if (String(r[0] || '').trim()) n++; });
  return n;
}

function hasPortalId_(sheet, id) {
  var last = sheet.getLastRow();
  if (last <= 1) return false;
  var col = PORTAL_HEADERS.length;
  var values = sheet.getRange(2, col, last - 1, 1).getValues();
  for (var i = 0; i < values.length; i++) {
    if (String(values[i][0]).trim() === id) return true;
  }
  return false;
}
