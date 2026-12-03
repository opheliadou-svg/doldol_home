# 우주과학 홈페이지 · 프로젝트 안내 (Claude Code용)

정적 HTML/CSS/JS 사이트. 빌드 도구 없음. 사용자는 20년 이상 경력의 마케팅 디자이너이며 **기술적·과학적 정확성**을 최우선으로 요청함. 답변은 한국어.

## 디자인·콘텐츠 규칙
- **모든 디자인 결정의 기준은 `스타일.md`** (컬러 토큰, 타이포, 2·2·1 그리드, 팝업, SFX, 3D 규칙, 과학 정확성 규칙). 변경 시 CSS와 `스타일.md`를 함께 수정.
- 컨셉: 네이비 우주. 강조색은 별빛 블루 `#7FB2FF` + 항성 골드 `#FFCF6E`만. 이모지 아이콘 금지(선 아이콘 1.5px).
- 수치는 NASA Planetary Fact Sheet 기준. 근사치는 "약", 정의값은 정확히, 변하는 값(거대 행성 위성 수)은 "다수".

## 파일 구조
| 파일 | 내용 |
|---|---|
| `index.html` | 홈. 오른쪽 sticky 사이드바 퀴즈 (`data-quiz` 없음 → `home` 세트) |
| `solar-system.html` | 태양계. 사이드바 없음, 지구형/목성형 탭, 2·2·1 그리드, 행성 카드 클릭 → SFX → 가운데 슬라이드형 팝업 퀴즈 + 오답 풀이 (`data-quiz="solar"`) |
| `solar-3d.html` | Three.js r170(CDN importmap) 3D 태양계. **3D 코드는 HTML 안 인라인 module** (file://에서 로컬 모듈 로딩이 CORS로 막히기 때문). `js/solar-3d.js`는 읽기용 사본 → 수정 시 둘을 동기화 |
| `css/style.css` | 전체 스타일. `:root` 디자인 토큰 |
| `js/main.js` | 별 배경, 메뉴, SFX(Web Audio 합성), CSV 로더, 사이드바 퀴즈, 팝업 퀴즈 |
| `data/quiz.csv` | **문제 원본** (UTF-8 BOM). 열: set,no,planet,name,tag,question,option1~4,answer(1부터),explain,why1~4(보기별 오답 이유, 정답 칸은 비움) |
| `js/quiz-data.js` | CSV에서 자동 생성 (직접 수정 금지). CSV 수정 후 `python3 tools/csv_to_js.py` 실행 |

## 주의
- 사용자는 파일을 더블클릭(file://)으로 Chrome에서 확인함 → fetch/로컬 ES 모듈 불가. 데이터는 `quiz-data.js` 백업, 3D는 인라인.
- `main.js`는 여러 페이지 공용: 요소가 없는 페이지에서도 오류 없도록 항상 null 체크.
- 접근성 유지: 포커스 표시, aria(탭·대화상자), `prefers-reduced-motion` 대응, 대비 4.5:1 이상.
- 변경 후 Playwright 등으로 실제 렌더링·콘솔 오류 확인 권장.

## 진행 이력 (요약)
v1.0 기본 홈 → 네이비 우주 리디자인 + 사이드바 퀴즈 → 스타일.md → 태양계 페이지 → 2·2·1 그리드 → 지구형/목성형 탭 → 팝업 퀴즈(사이드바 제거) → CSV 관리 → 슬라이드형 팝업 → 행성 클릭 SFX → 오답 풀이 → 태양계 3D(v1.9)

## 남은 아이디어
- 홈 7문제의 why1~4(오답 이유) 비어 있음
- 항성과 은하 / 우주론 / 우주 탐사 상세 페이지 미작성
