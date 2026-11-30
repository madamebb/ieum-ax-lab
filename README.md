# 이음 AX 연구소 홈페이지 — 사용·배포 안내

## 파일 구성
| 파일 | 설명 |
|---|---|
| `index.html` | 홈페이지 본체. **이 파일 하나로 완성**되어 있고, 외부 빌드 도구가 필요 없습니다. |
| `assets/clients-row1.webp` `assets/clients-row2.webp` | 출강처 로고 마키 띠 이미지(투명 배경, 높이 68px, 윗줄 1~6번째 줄·아랫줄 7~12번째 줄). |
| `preview_desktop.png` | 데스크톱(1440×900) 첫 화면 |
| `preview_desktop_full.png` | 데스크톱 전체 화면 캡처 |
| `preview_records.png` | 강의 기록(#records) 섹션 확대 캡처 |
| `preview_mobile.png` | 모바일(390×844) 첫 화면 |
| `preview_mobile_full.png` | 모바일 전체 화면 캡처(점검용) |

`index.html` 안에는 `<!-- [섹션 1] … -->` 형식의 주석으로 구역이 표시되어 있습니다.
프로필 사진과 카카오톡 QR은 base64로 파일 안에 들어 있어, 이미지 파일을 따로 올리지 않아도 됩니다.

---

## 1. Vercel에 올리기 (가장 쉬운 방법 — Git 없이)
1. <https://vercel.com/drop> 에 접속해 로그인합니다.
2. `이음AX-홈페이지_배포용.zip`(index.html만 들어 있음) 또는 이 폴더를 페이지에 끌어다 놓습니다.
3. 팀을 고르고 프로젝트 이름(예: `ieum-ax`)을 입력한 뒤 **Deploy**를 누릅니다.
4. `https://프로젝트이름.vercel.app` 주소가 생깁니다.
   - 같은 프로젝트에 폴더를 다시 끌어다 놓으면 새 버전으로 갱신됩니다.
   - 로그인 없이도 임시 배포가 되지만, 계정으로 들어가 배포하면 계속 유지됩니다(Claim).

> 참고: Vercel Drop은 파일·폴더·zip을 끌어다 놓는 방식으로, Git이나 CLI 없이 정적 사이트를 배포합니다 (Vercel 문서 <https://vercel.com/docs/drop>).

---

## 2. 강의 기록 추가하기
1. `index.html`에서 `[섹션 5] 강의 기록` 주석을 찾습니다.
2. `<article class="record"> … </article>` 한 덩어리를 통째로 복사합니다.
3. 네 부분만 바꾸면 됩니다.
   - `<p class="record-tag">` → 분류 (예: 공공 · 지자체)
   - `<h3>` → 과정 제목
   - `<p>` → 어떤 과정이었는지 1~2문장
   - `<p class="org">` → 기관 · 지역
4. 저장한 뒤 다시 배포(드롭)하면 반영됩니다.

## 3. 문구·연락처 바꾸기
- **전화·이메일**: `[섹션 8] 문의`에서 화면에 보이는 글자와 `href="tel:…"`, `href="mailto:…"` 두 곳을 함께 수정하세요.
- **히어로 카피**: `[섹션 2]`의 `<h1>`과 `.hero-sub`. 프로필 카드(사진·약력)도 같은 구역의 `<aside class="pcard">` 안에 있습니다.
- **주요 출강 기관**: `[섹션 6]`의 카테고리별 `<li>기관명</li>` 한 줄 단위. 카테고리를 늘리려면 `<div class="cgroup">` 한 덩어리를 복사하세요.
- **출강처 마키 띠**: `[섹션 2-1]`은 로고 이미지 두 장(`assets/clients-row1.webp` · `clients-row2.webp`)을 각각 두 번 이어 붙여 흐르게 합니다. 로고를 추가·교체하려면 원본 로고 시트를 같은 규칙(투명 배경, 로고 높이 약 50px, 로고 사이 간격 40px)으로 다시 만들어 두 파일을 바꿔 주세요. 이동 속도는 `.marquee-track`의 `animation: marquee 82s`(윗줄) / `92s`(아랫줄, 역방향)로 조절합니다. 대한산업안전협회 로고는 주변 로고보다 시각적으로 커 보여 높이 32px(스트립 68px 기준)로만 넣었습니다. 다시 만들 때도 이 높이를 유지하세요.
- **히어로 카카오톡 카드**: `[섹션 2]`의 `<aside class="hero-kakao">`. QR은 하단 문의 섹션과 같은 base64 이미지이고, `카카오톡 바로 열기` 링크는 `https://open.kakao.com/o/sO8291fg`입니다.
- **소개 섹션 색**: `[섹션 3]`은 딥 네이비·퍼플 다크 밴드입니다. 배경은 `.about`의 `linear-gradient`, 글자색·카드색은 `.about …` 규칙에서 바꿉니다.
- **색**: `<style>` 맨 위 `:root`의 `--bg`(웜 아이보리 바탕), `--bg-tint`(섹션 틴트), `--navy`(딥 네이비), `--purple`(포인트 퍼플) 값만 바꾸면 전체에 반영됩니다.
- **버튼**: `.btn-primary`(딥 네이비 채움), `.btn-solid`(딥 퍼플 채움 — 강의 기록 `과정 문의하기`), `.btn-ghost`(흰 바탕 + 딥 네이비 테두리 — 히어로 `강의 기록 보기`).

## 4. 참고
- 폰트는 Pretendard(jsDelivr CDN)와 Noto Sans KR(Google Fonts)을 불러옵니다. 네트워크가 없으면 시스템 고딕으로 표시됩니다.
- `<head>`에 설명(description)·OG 태그·JSON-LD 구조화 정보가 들어 있어, 검색 결과에 기관명과 연락처가 전달됩니다.
- 링크: 전화 `tel:010-9792-0122`, 이메일 `mailto:a97920122@gmail.com`, 블로그 `https://blog.naver.com/madame_bb`.
