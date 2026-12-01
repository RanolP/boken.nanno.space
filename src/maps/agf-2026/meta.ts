import type { Tweet } from "react-tweet/api";
import type { MapMeta, Stages } from "../types";
import map from "./map.json";
import sources from "../../../public/maps/agf-2026/logos/SOURCES.tsv?raw";

/** booth code -> logo source URL, written by `npm run logos`. */
const logoUrl = new Map(sources.split("\n").slice(1).filter(Boolean).map((l) => l.split("\t")).map(([code, , url]) => [code, url]));

export const meta: MapMeta = {
  logo: "/maps/agf-2026/logo.png",
  showsExhibitorLogos: true,
  loadTweets: () => import("./tweets.json").then((m) => m.default as unknown as Record<string, Tweet>),
  loadTimelines: () => import("./timelines.json").then((m) => m.default as Record<string, string[]>),
  loadStages: () => import("./stages.json").then((m) => m.default as Stages),
  credits: [
    {
      what: "AGF 2026 로고·배치도 / AGF 2026 logo and floor plan",
      holder: "AGF 2026 조직위원회 (AGFKorea)",
      source_url: "https://www.agfkorea.com/event?idx=3",
      license_or_terms: "© AGF 2026 조직위원회 (AGFKorea)",
      usage_note:
        "Boken은 비공식 팬 프로젝트이며 조직위원회와 무관합니다. / Boken is an unofficial fan project and is not affiliated with the organizing committee.",
    },
    {
      what: "킨텍스 제1전시장 CAD 도면 (A3002 지상1층평면도) / KINTEX Hall 1 CAD drawing (A3002 ground-floor plan)",
      holder: "KINTEX",
      source_url: "https://www.kintex.com/web/ko/html/facility/exhibition_facility_01.do",
      license_or_terms: "Copyright © KINTEX All rights reserved.",
      usage_note: "전시장 벽체·출입구는 이 도면을 기반으로 그렸습니다. / Hall walls and openings are drawn from this drawing.",
    },
    {
      what: "킨텍스 제1전시장 홀 사진 (1-5홀) / KINTEX Exhibition Center 1 hall photos (Halls 1-5)",
      holder: "KINTEX",
      source_url: "https://www.kintex.com/web/ko/html/facility/exhibition_facility_01.do",
      license_or_terms: "Copyright © KINTEX All rights reserved.",
      usage_note:
        "로드뷰의 바닥·벽·천장은 홀 사진(https://www.kintex.com/public/common/images/content/exhibition_facility_hall{1-5}_{n}.jpg)을 평면 투영해 그렸습니다. / Road-view floor, wall and ceiling textures are planar projections of these hall photos.",
    },
    {
      what: "참가사 로고 / Exhibitor logos",
      holder: "각 참가사 및 권리자 / each exhibitor and rights holder",
      source_url: "https://www.agfkorea.com/information",
      license_or_terms: "© 각 참가사 및 권리자 / © each exhibitor and rights holder",
      usage_note: "비상업적 용도로만 사용합니다. 출처: AGF 2026 참가사 안내 / Used for non-commercial purposes only.",
      items: map.booths
        .filter((b) => "logo" in b && b.exhibitor)
        .map((b) => ({
          label: `${b.code} ${b.exhibitor?.ko}`,
          detail: b.exhibitor?.en && b.exhibitor.en !== b.exhibitor.ko ? b.exhibitor.en : undefined,
          url: logoUrl.get(b.code),
        })),
    },
    {
      what: "부스 SNS 공지 (X 게시물) / Booth notices (X posts)",
      holder: "각 게시물 작성 계정 / each posting account",
      source_url: "https://x.com",
      license_or_terms: "© 각 게시물 작성자 / © each post's author",
      usage_note: "게시물 원문을 그대로 보여주며 각 카드에서 원본 게시물로 연결됩니다. / Posts are shown as published and link to the original on X.",
    },
    {
      what: "부스 공식 X 계정 최근 게시물 / Recent posts of booths' official X accounts",
      holder: "각 게시물 작성 계정 / each posting account",
      source_url: "https://x.com",
      license_or_terms: "© 각 게시물 작성자 / © each post's author",
      usage_note: "각 계정의 최근 원본 게시물(답글·리포스트 제외)을 그대로 보여주며 원본 게시물로 연결됩니다. / Each account's latest original posts (no replies or reposts) are shown as published and link to the original on X.",
    },
    {
      what: "실버 팰리스 공식 로고·캐릭터 일러스트 (A02 부스) / Silver Palace official logos & character art (Booth A02)",
      holder: "Elementa",
      source_url: "https://silverpalace.elementagames.com/ko-kr/roles",
      license_or_terms: "© Elementa",
      usage_note:
        "로드뷰 A02 부스의 스테이지·캐노피 간판, 천장 캐릭터 태피스트리 및 등신대 재현에 사용했습니다. / Used to reproduce Booth A02's signage, hanging character tapestries and standees in road view.",
    },
    {
      what: "페가수스 3D 조형물 모델 (A02 부스 1번 구역) / Pegasus 3D sculpture model (Booth A02 Zone 1)",
      holder: "MZ4250 (Miguel Zavala)",
      source_url: "https://www.printables.com/model/1809300-pegasus-2025",
      license_or_terms: "Creative Commons Attribution (CC BY 4.0)",
      usage_note:
        "Pegasus 2025 원본 STL을 웹 로드뷰용 GLB로 경량화·메탈릭 재질 적용해 A02 LS 페가수스 포토존 조형물로 사용했습니다. / Decimated from the original Pegasus 2025 STL to GLB with a liquid-silver metallic finish for Booth A02's LS Pegasus photo zone.",
    },
    {
      what: "브라운더스트2 공식 로고·AGF 2026 부스 조감도·캐릭터 일러스트 (A12 부스) / BROWNDUST2 official logo, AGF 2026 booth render & character art (Booth A12)",
      holder: "NEOWIZ / GAMFS N inc.",
      source_url: "https://x.com/BROWNDUST2_KR/status/2123658913665167560",
      license_or_terms: "© NEOWIZ & GAMFS N inc. All rights reserved.",
      usage_note:
        "공식 3D 조감도의 후면 벽면 일러스트·무대 LED 화면과 공개 이미지의 캐릭터 일러스트를 로드뷰 A12 크리스마스 타운 부스의 벽면·LED·천장 현수막·시크릿 룸 액자 재현에 사용했습니다. / Cropped from the official booth render and announcement art to reproduce Booth A12's mural wall, stage LED, ceiling banner and secret-room frames in road view.",
    },
    {
      what: "파레이돌리아 공식 로고·캐릭터 일러스트·키 비주얼 (A14 부스) / Fareidolia official logos, character art & key visuals (Booth A14)",
      holder: "NEXON Korea Corporation / NEXON Games Co., Ltd.",
      source_url: "https://fareidolia.nexon.com/events/2026/12/AGF2026",
      license_or_terms: "© NEXON Korea Corporation & NEXON Games Co., Ltd. All Rights Reserved.",
      usage_note:
        "로드뷰 A14 타소가레관 부스의 상부 대형 LED·플로팅 로고, 다다미 포토존·2층 주방 등신대, 시연존·스테이지 화면 및 샤미의 파뽑기 알바 그래픽 재현에 사용했습니다. / Used to reproduce Booth A14 Tasogarekan's overhead LEDs, floating logos, tatami and kitchen standees, demo and mini-stage screens, and Shami's green onion sign in road view.",
    },
    {
      what: "아스트라에 오라티오 공식 로고·캐릭터 일러스트·키 비주얼 (A33 부스) / Astrae Oratio official logos, character art & key visuals (Booth A33)",
      holder: "Dynamis One / NCSOFT",
      source_url: "https://astraeoratio.plaync.com/ko-kr/conts/agf2026",
      license_or_terms: "© Dynamis One Licensed to NC Corporation. All Rights Reserved.",
      usage_note:
        "로드뷰 A33 부스의 상부 브랜드 사인, 클랜별 테마 공간 등신대·벽면 그래픽, 시나리오 상영관 배너 및 시연존·굿즈샵 재현에 사용했습니다. / Used to reproduce Booth A33's overhead signage, clan theme standees and murals, scenario theater banners, demo zone graphics and goods shop in road view.",
    },
    {
      what: "스테이지 타임테이블 (RED/BLUE STAGE) / Stage timetables",
      holder: "AGF 2026 조직위원회 (AGFKorea), 이미지는 각 권리자 / images: each rights holder",
      source_url: "https://www.agfkorea.com/stage?idx=1",
      license_or_terms: "© AGF 2026 조직위원회 (AGFKorea), 각 이미지 © 표기된 권리자 / each image © its stated holder",
      usage_note: "공식 타임테이블을 그대로 옮겼으며 각 프로그램에 권리 표기를 함께 보여줍니다. / Copied from the official timetable; each programme shows its copyright line.",
    },
  ],
};
