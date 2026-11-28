# 이음 AX 연구소 홈페이지

이 저장소는 **이음 AX 연구소**(강지수) 홈페이지입니다.

- 운영 주소: <https://ieum-ax-lab.vercel.app>
- Vercel 프로젝트: `ieum-ax-lab`

## 파일

| 파일 | 설명 |
|---|---|
| `index.html` | 홈페이지 본체. 이 파일 하나로 완성되며 빌드 도구가 필요 없습니다. |

## 고치는 법

1. GitHub에서 `index.html`을 열고 연필(Edit) 버튼을 누릅니다.
2. 고친 뒤 **Commit changes**를 누릅니다. (`main` 브랜치)
3. Vercel이 커밋을 감지해 자동으로 다시 배포합니다(1~2분).
4. <https://ieum-ax-lab.vercel.app> 을 새로고침해 확인합니다.

`index.html` 안에는 `<!-- [섹션 1] … -->` 형식의 주석으로 구역이 표시되어 있습니다.

## 자주 고치는 곳

- **문의 전화·이메일**: `[섹션 8] 문의`의 화면 글자와 `href="tel:…"`, `href="mailto:…"` 두 곳
- **히어로 문구**: `[섹션 2]`의 `<h1>`과 `.hero-sub`
- **주요 출강 기관**: `[섹션 5]`의 `<div class="client">기관명</div>` 한 줄 단위
- **강의 기록 추가**: `[섹션 6]`의 `<article class="record"> … </article>` 한 덩어리를 복사해 내용만 교체
- **색**: `<style>` 맨 위 `:root`의 `--navy`, `--accent`, `--wash` 값
