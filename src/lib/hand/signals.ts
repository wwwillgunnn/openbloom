import type {
  HandLandmarkerResult,
  NormalizedLandmark,
} from "@mediapipe/tasks-vision";

export type HandSignals = {
  hands: number;
  /** 0..1 distance between palms, or -1 when only one hand is visible */
  spread: number;
  /** 0..1 how open the hand is */
  openness: number;
};

const dist = (a: NormalizedLandmark, b: NormalizedLandmark) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

// [fingertip, knuckle] pairs for index, middle, ring, pinky
const FINGERS = [
  [8, 5],
  [12, 9],
  [16, 13],
  [20, 17],
] as const;

export const handOpenness = (hand: NormalizedLandmark[]) => {
  const wrist = hand[0];
  let sum = 0;
  for (const [tip, knuckle] of FINGERS)
    sum += dist(hand[tip], wrist) / dist(hand[knuckle], wrist);
  // fist ≈ 1.0, flat open hand ≈ 1.9 (ratio, so it's independent of distance from camera)
  return clamp01((sum / 4 - 1.05) / 0.85);
};

export const computeSignals = (
  result: HandLandmarkerResult,
): HandSignals | null => {
  const hands = [...result.landmarks].sort((a, b) => a[0].x - b[0].x);
  if (!hands.length) return null;

  // Raw frame is unmirrored, so smallest x = the hand on the right side of your mirrored preview
  const openHand = hands[0];
  const spread =
    hands.length > 1
      ? clamp01((dist(hands[0][9], hands[hands.length - 1][9]) - 0.15) / 0.55)
      : -1;

  return { hands: hands.length, spread, openness: handOpenness(openHand) };
};
