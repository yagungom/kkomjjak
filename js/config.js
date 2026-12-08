// ─────────────────────────────────────────────────────────────
//  꼼짝! 무궁화 설정 — 숫자만 바꿔서 규칙·난이도를 조절할 수 있어요
//  술래 10명의 특기는 js/sullae.js 에 있어요
// ─────────────────────────────────────────────────────────────

// 온라인 랭킹 (Supabase) — 와르르 캐치·뻥! 승부차기·딱! 홈런과 같은 프로젝트. 둘 다 비워두면 "우리 기기 기록"만 동작합니다.
// 키는 publishable(anon) 키: 원래 브라우저에 공개되는 값이고, 보안은 서버 쪽 RLS·검증 함수가 담당합니다.
// ⚠ service_role / secret 키는 절대 넣지 마세요. 처음 한 번 supabase/schema.sql 을 SQL Editor 에서 실행해야 켜집니다.
export const ONLINE = Object.freeze({
  SUPABASE_URL: 'https://hofykldrsauhmwepehnf.supabase.co',
  SUPABASE_KEY: 'sb_publishable_JzCBAjrAhOgG9ZOqKhwz4Q_92R80GrW',
});

// 사람 인식 엔진·모델 (이 폴더에 같이 들어 있어 외부 서버를 부르지 않습니다)
export const PATHS = Object.freeze({
  BUNDLE: 'vendor/mediapipe/vision_bundle.mjs',
  WASM: 'vendor/mediapipe/wasm',
  SEG_MODEL: 'models/selfie_segmentation.tflite',
  POSE_MODELS: { full: 'models/pose_landmarker_full.task', lite: 'models/pose_landmarker_lite.task' },
});

// 카메라 모드 화면 (16:9 고정). 폰 모드는 폰 화면에 맞춰 늘어남 (짧은 쪽 = 720)
export const SCREEN = Object.freeze({ W: 1280, H: 720 });

// 카메라 속 사람을 화면 어디에 놓을지 (위쪽은 술래 자리라서 조금 줄여서 아래에 붙임)
export const PERSON_VIEW = Object.freeze({ scale: 0.84, bottom: 720 });

export const MAX_PLAYERS = 4;
// 사람 색 (트랙·별·이름표). 왼쪽에 선 사람부터 차례로
export const PLAYER_COLORS = Object.freeze([
  { name: '초록', main: '#2fc4a4', dark: '#14806a', light: '#c9f4ea' },
  { name: '주황', main: '#ff9a3c', dark: '#c2620f', light: '#ffe2c4' },
  { name: '보라', main: '#9b5de5', dark: '#6334a6', light: '#e6d6fb' },
  { name: '파랑', main: '#4d96ff', dark: '#2563c4', light: '#d3e5ff' },
]);

export const RULES = Object.freeze({
  STAGES: 10,               // 술래 10명 = 10단계
  TRACK: 100,               // 출발 ~ 술래 앞까지 거리
  SPEED: 3.0,               // 노래하는 동안 저절로 앞으로 가는 속도 (1초에)
  STAR_STEP: 5,             // 별 하나 = 이만큼 앞으로
  STAR_EVERY: [0.55, 1.15], // 사람마다 별이 새로 뜨는 간격(초)
  STAR_MAX: 2,              // 사람마다 한 번에 떠 있는 별 수
  STAGE_LIMIT_SEC: 90,      // 한 단계 제한 시간 — 이 안에 아무도 못 오면 게임 끝
  MIN_STAGE_SEC: 7,         // 한 단계를 이보다 빨리 깰 수는 없음 (랭킹 서버도 같은 숫자로 확인: 70 = 0.1초 단위)
  COUNTDOWN_SEC: 3,
  INTRO_SEC: 2.8,           // 술래 소개
  CLEAR_SEC: 3.4,           // 단계 성공 축하
  REST_AFTER_LOOK: 0.35,    // 술래가 다시 뒤돌고 노래 시작까지
  ABSENT_PAUSE_MS: 2500,    // 카메라에 아무도 안 보이면 이 시간 뒤 잠깐 멈춤
  RETURN_MS: 800,           // 다시 보이고 이만큼 지나면 이어서

  // 움직임 판정 (카메라 모드) — 단위는 '어깨 폭'. 술래가 쳐다보기 시작할 때의 자세와 비교
  MOVE_THR: 0.27,           // 이보다 많이 움직이면 '흔들림' (술래·난이도에 따라 곱해짐)
  MOVE_HOLD: 0.22,          // 흔들림이 이 시간(초)만큼 쌓이면 걸림
  MOVE_DECAY: 0.8,          // 가만히 있으면 흔들림 게이지가 1초에 이만큼 줄어듦
  REF_SEC: 0.15,            // 판정 시작 직후 이 시간 동안 자세를 모아 기준 자세로
  // 📱 폰 모드: 술래가 보는 동안 손가락이 화면에 닿아 있으면 흔들림
  TOUCH_HOLD: 0.12,
  TOUCH_GRACE: 0.12,        // 손가락은 지연이 거의 없어서 판정 유예가 짧음
});

// 난이도 (시작 화면에서 고름). 술래 숫자에 곱해짐
//  tempo: 노래 시간 배수 (클수록 천천히) · turn: 돌아보는 동작 시간 배수 (클수록 미리 알 수 있음)
//  look: 쳐다보는 시간 배수 · thr: 움직임 허용 배수 (클수록 관대) · hold: 걸리기까지 시간 배수
//  tricks: 갑자기 돌아보기·돌아보는 척 같은 꾀를 쓰는지 · back: 걸리면 이만큼 뒤로 (null = 출발점으로)
//  speed: 저절로 가는 속도 배수
export const MODES = Object.freeze({
  normal: { label: '일반', emoji: '🧑', tempo: 1, turn: 1, look: 1, thr: 1, hold: 1, tricks: true, back: null, speed: 1 },
  kid: { label: '어린이', emoji: '🧒', tempo: 1.35, turn: 1.7, look: 0.8, thr: 1.7, hold: 1.6, tricks: false, back: 25, speed: 1.1 },
});

// 화면 지연 보정 (설정에서 고름): 술래가 돌아본 뒤 이 시간 동안은 판정하지 않음
//  (TV 미러링·카메라·인식이 늦는 만큼 + 사람이 보고 멈추는 시간)
export const DISPLAY_LAG = Object.freeze({
  small: { sec: 0.25, label: '작게 (폰 화면·유선 연결)' },
  normal: { sec: 0.4, label: '보통' },
  big: { sec: 0.6, label: '크게 (무선 미러링이 많이 늦을 때)' },
});

// 인식 화질: 사람 분리 입력 크기 + 자세 인식 입력 크기·모델 (와르르 캐치와 같음)
export const QUALITY = Object.freeze({
  best: { segW: 384, segH: 216, poseW: 640, poseH: 360, pose: 'full', label: '최고 (정확, 최신 폰)' },
  high: { segW: 384, segH: 216, poseW: 512, poseH: 288, pose: 'lite', label: '고화질' },
  normal: { segW: 288, segH: 162, poseW: 448, poseH: 252, pose: 'lite', label: '표준' },
  low: { segW: 224, segH: 126, poseW: 384, poseH: 216, pose: 'lite', label: '절전' },
});
