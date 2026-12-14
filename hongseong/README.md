# 홍성군노인종합복지관 AI 바이브 코딩 · 업무 수요조사 (`/hongseong`)

2026-12-08(화) 13:00~16:00, 홍성군노인종합복지관 4주 바이브 코딩 1회차 현장에서 쓰는 업무 수요조사 웹앱입니다.
본 홈페이지(`/`)와는 독립된 페이지이며, 이 폴더만 지우면 원래 상태로 돌아갑니다.

> 2회차(2026-12-15)에 쓰는 상세 설계 질문지는 별도 페이지 `/hongseong-portal` 입니다 → `../hongseong-portal/README.md`
> 두 페이지는 같은 Apps Script와 같은 스프레드시트를 쓰지만, 응답 탭(`응답_DB` / `공용앱_설계설문`)이 분리되어 있습니다.

| 항목 | 값 |
| --- | --- |
| 페이지 | <https://ieum-ax-lab.vercel.app/hongseong> |
| 앱스크립트 웹 앱 | `https://script.google.com/macros/s/AKfycbw45R7PiTt3b9YGLV8WkuviAUCzO8lRGcq2M3agmiW4HMufWUT9IBGgkWTJSTU_l0Zynw/exec` |
| 응답 시트 | `홍성군_업무수요조사_DB` <https://docs.google.com/spreadsheets/d/1DWT2ME6R5Z5kvvr3XAhBvW8dyxPulZYmiIVVmLj7Rjw/edit> |
| QR (수업용) | `documents/hongseong-qr.png` (800×800, 위 페이지로 연결) |

## 파일

| 파일 | 역할 |
| --- | --- |
| `index.html` | 앱 전체(화면·스타일·스크립트). 외부 라이브러리 없음, 모바일 우선 |
| `apps-script-Code.gs` | 응답 저장 + 실시간 집계 + CSV 내려받기용 Google Apps Script |

## 구조

```
참석자 스마트폰 ──POST(text/plain)──▶ Apps Script 웹 앱 ──▶ 구글 시트 '응답_DB'
                                          │
현황 탭 ◀──GET ?action=summary(JSON)──────┘   (성함·닉네임 제외)
강사 CSV ◀──GET ?action=csv───────────────┘   (성함·닉네임 제외)
```

- 시트에는 1~10번 문항 + `응답ID`(두 번 눌림 방지)가 1행씩 쌓입니다.
- 성함·닉네임(10번)은 **시트에만** 저장되고, 현황 화면·CSV에는 나가지 않습니다.
- 집계는 Apps Script에서 하므로 참석자 기기에는 데이터가 남지 않습니다.
- 시트 시간대는 `Asia/Seoul`로 맞춰 두었습니다(제출시각이 한국 시각으로 기록·표시).

## 코드를 고칠 때

1. `apps-script-Code.gs` 수정 → 시트의 **확장 프로그램 → Apps Script**에 붙여넣고 저장
2. **배포 → 배포 관리 → 수정(연필) → 버전: 새 버전 → 배포** (주소는 그대로)
3. `index.html`을 고치면 git push 후 Vercel이 자동 배포합니다.

## 수업 뒤 닫기

`index.html`의 `DEFAULT_API_URL`을 빈 문자열로 바꿔 다시 배포하면 페이지가 응답을 받지 않습니다
(시트·스크립트는 그대로 보관). 완전히 정리하려면 Apps Script 프로젝트와 시트를 삭제합니다.

## 비고

- 현황 탭은 20초마다 자동 새로고침합니다. 수업 중 큰 화면에 띄워 두면 됩니다.
- 웹 앱 주소를 모르는 기기에서도 열리도록 `index.html`에 주소를 넣어 두었습니다.
  주소를 바꿀 때는 화면 아래 **강사용 설정**에서 이 기기만 바꿀 수도 있습니다.
