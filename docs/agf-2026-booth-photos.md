# AGF 2026 부스 사진(조감도·투시도·내부 배치도) 공개 부스 목록

- **조사 기준 시점:** 2026-11-30 (KST, 행사 개막 D-4)
- **조사 범위:** `src/maps/agf-2026/map.json` 전체 107개 부스 대상 — 공식 X 계정(87개 계정 최신 타임라인), 공식 홈페이지·AGF 특설 페이지, 공식 뉴스룸·보도자료·게임 웹진 기사, 커뮤니티 공지(네이버 라운지/카페) 교차 확인 및 이미지 직접 육안 검증.
- **분류 기준:**
  - **3D 부스 조감도·투시도 (7개):** 부스 외관·구조물·내부 공간이 입체 렌더링으로 확인되는 경우.
  - **2D 부스 내부 배치도 (2개):** 3D 조감도는 미공개이나, 부스 *내부* 구역 배치(무대·시연존·스토어 등)를 도식화해 공개한 경우.
  - *(제외)* 전시장 전체 배치도 위에 자기 부스 위치 화살표만 표시한 안내 이미지, 굿즈·프로그램·코스어 포스터, 전년도(AGF 2025) 현장 사진.

---

## 요약표

| 코드 | 참가사 | 크기 (`map.json`) | 공개 자료 유형 | 주요 공개 채널 | 로드뷰 3D 모델 |
|---|---|---|---|---|---|
| **A02** | 실버팰리스 (Silver Palace) | 29.6 × 15.0 m | 3D 투시도 2컷 + 2D 내부 배치도 | 공식 X | 구현 완료 (`A02Booth.tsx`) |
| **A06** | 페이트/그랜드 오더 (Fate/Grand Order) | 23.6 × 14.7 m | 3D 정면 조감도 1컷 | 공식 뉴스룸 보도자료 · 공식 특설/카페 · 기사 | 미구현 |
| **A07** | 아크시스템웍스 아시아 | 14.4 × 11.5 m | 3D 상단(탑뷰) 렌더링 1컷 | 공식 홈페이지 · 공식 X · 네이버 블로그 | 미구현 |
| **A12** | 브라운더스트2 (BROWNDUST2) | 30.1 × 17.6 m | 3D 정면 조감도 1컷 + 2D 내부 지도 | 공식 X · 네이버 라운지 · 네오위즈 보도자료 | 구현 완료 (`A12Booth.tsx`) |
| **A14** | 파레이돌리아 (Fareidolia) | 29.6 × 14.4 m | 3D 외관 투시도 2컷 (정면·후면) | 보도자료(인벤 등) · 공식 특설 페이지 | 구현 완료 (`A14Booth.tsx`) |
| **A16** | 아주르 프로밀리아 (Azur Promilia) | 29.9 × 14.8 m | 3D 아이소메트릭 조감도 (앞·뒤 2방향 전환) | 공식 특설 페이지 · 기사 | 미구현 |
| **A33** | 아스트라에 오라티오 (Astrae Oratio) | 59.3 × 11.8 m | 3D 전체 조감도 1컷 + 클랜별 3D 투시도 4컷 | 공식 X · 공식 특설 페이지 · NC 뉴스룸 | 구현 완료 (`A33Booth.tsx`) |
| **A13** | 스콘 (SCON) | 11.8 × 15.0 m | 2D 부스 내부 배치도 | 공식 X | 미구현 |
| **A17** | 승리의 여신: 니케 | 19.9 × 13.9 m | 2D 부스 내부 이벤트 맵 | 공식 X · 공식 네이버 라운지 | 미구현 |

---

## 1. 3D 부스 조감도·투시도 공개 부스 (7개)

### A02 · 실버팰리스 (Silver Palace) — *로드뷰 3D 구현 완료*
- **위치/크기:** 제1전시장 3홀 A02 (29.6 × 15.0 m)
- **공개일:** 2026-11-24
- **공개 유형:** 3D 투시도 2컷(전면·측면) + 2D 구역 배치도(1~7 구역)
- **출처:**
  - 공식 X (`@SilverPalace_KO`): https://x.com/SilverPalace_KO/status/2125152461895692434
- **확인된 이미지:**
  - 3D 부스 투시도 2컷: https://pbs.twimg.com/media/HX4G3rHbsAEOLPz.jpg?name=orig
  - 2D 내부 구역 배치도 (1~7 구역): https://pbs.twimg.com/media/HX4G3rAbUAAtNDf.jpg?name=orig
- **구조 메모:** 빅토리아풍 흰색 아치형 외벽, 상단 `실버 팰리스`/`Elementa` 캐노피 및 캐릭터 태피스트리, 메인 LED 스테이지, LS 페가수스 포토존, 실버니아 정류장 포토존, 시연존·경품 수령처.

### A06 · 페이트/그랜드 오더 (Fate/Grand Order)
- **위치/크기:** 제1전시장 2홀 A06 (23.6 × 14.7 m)
- **공개일:** 2026-11-23
- **공개 유형:** 3D 정면 조감도 1컷 ('칼데아 출장 별하늘 관측회' 콘셉트)
- **출처:**
  - 넷마블 공식 뉴스룸 보도자료: https://ch.netmarble.com/Newsroom/PressRelease/Detail?post_seq=7137&bbs_code=1014&post_tag=%ED%8E%98%EC%9D%B4%ED%8A%B8%2F%EA%B7%B8%EB%9E%9C%EB%93%9C%20%EC%98%A4%EB%8D%94
  - 공식 X 안내 (`@FateGO_KR`): https://x.com/FateGO_KR/status/2124752292822048942
  - 공식 9주년 AGF 특설 페이지 / 공식 카페: https://fgo.netmarble.com/9thanniversary/agf2026 / https://cafe.naver.com/fategokr/4485590
  - 보도 기사: https://bbs.ruliweb.com/news/read/232280 / https://www.womentimes.co.kr/news/articleView.html?idxno=108181 / https://m.gameshot.net/common/con_view.php?code=GA6b03ec83405c9
- **확인된 이미지:**
  - 공식 3D 조감도 (넷마블 뉴스룸): https://channeln.gcdn.netmarble.com/channeln/Upload/19a873f0-a9ae-4ae1-91b1-5e6d10f18e6d.JPG
  - 기사 첨부본 (게임샷): https://ftp.gameshot.net/article/2026_11/20261123073459_1b460a6f.jpg
- **구조 메모:** 상단 사각 트러스 + 원형 별자리 LED 링과 매달린 별 조명, 중앙 대형 스테이지와 파란 카펫, 우측 천문대 돔·망원경 조형물과 굿즈 진열대, 좌측 9주년 기념 전시 월·조형물.

### A07 · 아크시스템웍스 아시아 (ARC SYSTEM WORKS ASIA)
- **위치/크기:** 제1전시장 2홀 A07 (14.4 × 11.5 m, 20부스)
- **공개일:** 2026-11-27
- **공개 유형:** 3D 상단(탑뷰) 렌더링 1컷 (구역 1~3 표기)
- **출처:**
  - 공식 홈페이지 공지: https://www.arcsystemworks.asia/bbs/board.php?bo_table=notice&wr_id=1008
  - 공식 X (`@ASW_ASIA`): https://x.com/ASW_ASIA/status/2126155700116308412
  - 공식 네이버 블로그: https://blog.naver.com/asw_asia/224493315606
- **확인된 이미지:**
  - 3D 탑뷰 렌더링 (공식 X): https://pbs.twimg.com/media/HYGfPWZboAAjztm.jpg?name=orig
  - 3D 탑뷰 렌더링 (공식 홈페이지): https://www.arcsystemworks.asia/data/editor/2611/thumb-bfcdda2df4e17b1ba313a8fb0b515e4a_1795761871_1432_1200x675.jpg
- **구조 메모:** 어두운 톤 격벽 구조. 좌상단 곡선형 특별 스테이지(3), 좌측~중앙 `Fate/EXTRA Record` 시연 테이블 열(1), 우측 구획형 벽면 TYPE-MOON 비주얼 전시존(2).

### A12 · 브라운더스트2 (BROWNDUST2) — *로드뷰 3D 구현 완료*
- **위치/크기:** 제1전시장 1홀 A12 (30.1 × 17.6 m)
- **공개일:** 2026-11-20 (공식 X), 2026-11-26 (네오위즈 보도자료)
- **공개 유형:** 3D 정면 조감도 1컷 + 2D 내부 배치도('크리스마스 타운맵', 구역 1~6)
- **출처:**
  - 공식 X (`@BROWNDUST2_KR`, 3D 조감도): https://x.com/BROWNDUST2_KR/status/2123658913665167560
  - 공식 X / 네이버 라운지 (크리스마스 타운 상세): https://x.com/BROWNDUST2_KR/status/2125526126286266433 / https://game.naver.com/lounge/BrownDust2/board/detail/8507796
  - 네오위즈 보도자료 기사: https://game.donga.com/125303/ / http://www.newstoon.co.kr/news/articleView.html?idxno=82049 / https://zdnet.co.kr/view/?no=20261126114501
- **확인된 이미지:**
  - 3D 조감도 원본 무테 (뉴스투온): https://cdn.newstoon.co.kr/news/photo/202611/82049_105837_1943.png
  - 3D 조감도 프레임 버전 (공식 X): https://pbs.twimg.com/media/HXi2EbtbYAAtvIP.jpg?name=orig
  - 2D 크리스마스 타운맵 (게임동아): https://game.donga.com/media/__sized__/images/2026/11/26/a88260d76dc74eb9-thumbnail-1920x1080-70.jpg
- **구조 메모:** '크리스마스 타운' 콘셉트. 양 끝 대형 에어바운스(유돌이·유스티아), 상단 대형 트러스 및 일러스트 천장 현수막, 중앙 무대·계단, 좌측 VIP 존·시크릿 룸, 우측 미니게임·굿즈샵.

### A14 · 파레이돌리아 (Fareidolia) — *로드뷰 3D 구현 완료*
- **위치/크기:** 제1전시장 3홀 A14 (29.6 × 14.4 m)
- **공개일:** 2026-11-27
- **공개 유형:** 3D 부스 외관 투시도 2컷 (정면·후면)
- **출처:**
  - 보도 기사 (인벤): https://www.inven.co.kr/webzine/news/?news=323923
  - 공식 AGF 2026 특설 페이지: https://fareidolia.nexon.com/events/2026/12/AGF2026
  - 공식 X (`@Fareidolia_KR`, 특설 페이지 안내): https://x.com/Fareidolia_KR/status/2125831927127232667
- **확인된 이미지:**
  - 3D 투시도 정면 (타소가레관 외관·벚나무 안뜰·시계탑·2층 주방 컷아웃·45° 대각선 포토월 무대): https://static.inven.co.kr/column/2026/11/27/news/i1603690453.jpg
  - 3D 투시도 남동측 (45° 회전 공중 시계탑·대각선 포토월 미니 무대·동측 플로팅 로고): https://pbs.twimg.com/media/HX8heESbAAAnVy_?format=jpg&name=large
  - 3D 투시도 후면 (샤미의 파뽑기 알바·銭湯 목욕탕 입구·PC 시연존·인터랙션 존): https://static.inven.co.kr/column/2026/11/27/news/i1378069546.jpg
- **구조 메모:** 작중 '타소가레관(黄昏館)' 2층 목조 양옥을 앞뒤 양면으로 구현. 상단 와이드 LED 스크린과 공중 시계탑, 중앙 아치·벚나무, 우측 계단형 무대, 후면 센토(銭湯) 기와 구조물 및 2열 PC 시연대.

### A16 · 아주르 프로밀리아 (Azur Promilia)
- **위치/크기:** 제1전시장 3홀 A16 (29.9 × 14.8 m)
- **공개일:** 2026-11-26~27 (특설 페이지 업데이트)
- **공개 유형:** 3D 아이소메트릭 부스 조감도 (특설 페이지에서 `Click!`으로 앞·뒤 2방향 전환)
- **출처:**
  - 공식 AGF 2026 특설 페이지: https://azurpromilia.nexon.com/events/2026/11/agf2026
  - 보도 기사 (게임플): https://www.gameple.co.kr/news/articleView.html?idxno=217083
- **확인된 이미지:**
  - 3D 아이소메트릭 조감도 (게임플 기사 캡처): https://cdn.gameple.co.kr/news/photo/202611/217083_251268_4231.png
- **구조 메모:** 플리스 성방 테마. 좌측 STAGE와 2층 발코니가 있는 성벽 구조, 철갑 구르미 볼링, 노노의 파워 해머, 파란 키보 대형 조형물 포토존, 2차 창작존, 안내 데스크(Information), 보상교환존, 팝콘 매대.

### A33 · 아스트라에 오라티오 (Astrae Oratio) — *로드뷰 3D 구현 완료*
- **위치/크기:** 제1전시장 2~3홀 A33 (59.3 × 11.8 m, 메인 스폰서·150부스)
- **공개일:** 2026-11-12 (조감도·테마 공간), 2026-11-25 (특설 페이지)
- **공개 유형:** 3D 전체 부스 조감도 1컷 + 클랜별 테마 공간 3D 투시도 4컷
- **출처:**
  - 공식 X (`@Asora_KR`, 전체 조감도): https://x.com/Asora_KR/status/2120778621635772458
  - 공식 X (`@Asora_KR`, 클랜별 테마 공간 4컷): https://x.com/Asora_KR/status/2120720742908354715
  - 공식 AGF 2026 특설 페이지: https://astraeoratio.plaync.com/ko-kr/conts/agf2026
  - 엔씨소프트 공식 뉴스룸 보도자료: https://www.nc.com/newsroom/news/articles/?articleId=6af53aa98f6f85637d7ff2b5&boardLanguage=ko
- **확인된 이미지:**
  - 전체 3D 조감도: https://pbs.twimg.com/media/HW6D64Na0AAYoTN.jpg?name=orig
  - 클랜별 테마 공간 4컷:
    - https://pbs.twimg.com/media/HW4vL5nacAAJ6Gb.jpg?name=orig
    - https://pbs.twimg.com/media/HW4vMlabcAARbrj.jpg?name=orig
    - https://pbs.twimg.com/media/HW4vNHMbsAANc_x.jpg?name=orig
    - https://pbs.twimg.com/media/HW4vNsGbQAE-Wj9.jpg?name=orig
- **구조 메모:** 상단 도쿄 파노라마 LED 배너, 클랜별 영지 체험 부스, 시나리오 상영관, PC 50대·모바일 30대 시연존, 굿즈숍.

---

## 2. 2D 부스 내부 배치도(부스 맵)만 공개한 부스 (2개)

### A13 · 스콘 (SCON)
- **위치/크기:** 제1전시장 2홀 A13 (11.8 × 15.0 m)
- **공개일:** 2026-11-26
- **공개 유형:** 2D 부스 내부 평면 배치도 ('SCON GUIDE 부스 지도/배치')
- **출처:**
  - 공식 X (`@SCON_Official`): https://x.com/SCON_Official/status/2125847022053851535
- **확인된 이미지:**
  - 2D 부스 내부 배치도: https://pbs.twimg.com/media/HYCApa7bkAAKWeE.jpg?name=orig
- **구성 메모:** 상단 스크린·무대, 양 모서리 포카이브 키오스크, 좌측 STAFF·보상 데스크·나작골·게임존·puding AI, 우측 안내 데스크·SCON STORE·SCON FICTION·CLAVANG 존, 하단 중앙 입구.

### A17 · 승리의 여신: 니케 (GODDESS OF VICTORY: NIKKE)
- **위치/크기:** 제1전시장 4홀 A17 (19.9 × 13.9 m)
- **공개일:** 2026-11-27
- **공개 유형:** 2D 부스 내부 구역도 ('이벤트 맵')
- **출처:**
  - 공식 X (`@NIKKE_kr`): https://x.com/NIKKE_kr/status/2126232769684770914
  - 공식 네이버 라운지: https://game.naver.com/lounge/nikke/board/detail/8516232
- **확인된 이미지:**
  - 2D 부스 내부 이벤트 맵: https://pbs.twimg.com/media/HYHlaiHb0AAUU4N.jpg?name=orig
- **구성 메모:** 좌하단 메인 무대, 상단 굿즈 스토어, 우측 팬아트 존, 중앙하단 포토존, 우하단 GIVEAWAY·안내 데스크.

---

## 3. 확인 완료 — 2026-11-30 기준 부스 사진 미공개 (참고)

아래 주요 부스들은 보도자료·공식 X·홈페이지를 확인했으나, **AGF 2026 개별 부스 외관 사진·조감도·내부 배치도는 아직 공개되지 않았습니다.**

- **A09 고양이와 스프 (네오위즈):** 11/26 네오위즈 보도자료 본문에 대형 '키키' 에어바운스·스프솥 조형물이 텍스트로 소개되었으나, 첨부 이미지는 일러스트 1종뿐(함께 배포된 3D 조감도는 A12 브라운더스트2 전용).
- **A11 스마일게이트 (카오스 제로 나이트메어 & 미래시):** 11/24 보도자료 본문에 미래시 T자형 런웨이·대형 LED 등이 텍스트로 소개되었으나, 공식 X(`@CZN_Official_KR`, `@Miresi_KR`)와 보도자료 이미지는 프로그램·굿즈 안내 카드만 포함.
- **B03 대원미디어 그룹:** 11/26~27 보도자료 본문에 5m 대형 트러스·상단 LED·5개 섹션이 텍스트로 소개되었으나, 기사에 첨부된 현장 사진은 전년도 AGF 2025(`THE ONE THE ORIGINAL`) 사진.
- **기타 주요 확인 부스 (프로그램·굿즈·코스어 또는 전시장 위치 화살표만 공개):**
  - **Game:** A03 세가/아틀러스(지스타 부스 사진·래핑 차량 사진만 공개), A04 요스타/명일방주(`@ArknightsKorea`), A05 소녀전선: 블루코버넌트(`@GFLLC_KR`), A08 hololive Dreams, A15 위메이드커넥트/로스트소드, A32 밸로프/라스트오리진, A34 뱅드림! 아워 노트, A35 아우터플레인(`@OP_TWT_KR`).
  - **Animation / MD / ETC:** B01 네이버웹툰, B02 애니플러스샵, B04 애니메이트, B06 극장판 귀멸의 칼날, B08 KADOKAWA(일본 이케부쿠로 AGF 2026 사진 제외), B09 Aniplex(동일), B10 크런치롤, C02 서울미디어코믹스, C03 디앤씨미디어(전시장 위치 화살표), C04 와이앤케이미디어, C08 소미미디어, C22 하이라이트 픽(위치 화살표), C25 GNFTOYZ(위치 화살표), D02 Bushiroad, D03 구글플레이, D05 NIJISANJI, D08 베이비챗, D09 SOOP, D20 미스틱뮤즈(위치 화살표), D22 카드하비(2025년 AGF 사진 제외), R01~R03 갤럭시 스토어 리프레시존.
