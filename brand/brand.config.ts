/**
 * Davin's signature style. Every visual and pacing value lives here:
 * components and pipeline stages read from this file, never hardcode.
 *
 * Coordinates are in output pixels on the 1080x1920 frame.
 */

export const brand = {
  format: {
    width: 1080,
    height: 1920,
    fps: 30,
    targetDurationSec: { min: 30, max: 75 },
  },

  colors: {
    amber: "#F59E0B", // highlight
    navy: "#020617", // text and boxes
    white: "#FFFFFF",
  },

  font: {
    family: "Outfit",
    file: "brand/fonts/Outfit-Variable.ttf", // served from public/
  },

  /** Reels/TikTok UI safe zones. */
  safeZones: {
    noTextAbove: 280,
    fullWidthTextBelow: 350,
    /** Below this y, keep text left of `rightLimitBelow`. */
    narrowBelow: 1150,
    rightLimitBelow: 900,
    nothingBelow: 1620,
    sideMargin: 60,
  },

  captions: {
    wordsPerChunk: { min: 2, max: 3 },
    /** Vertical center of the caption block: on the chest, under the chin, clear of the face. */
    centerY: 1480,
    /** Below y=1150 text must stay left of x=900 (Reels buttons), so centered text gets 720px. */
    maxWidth: 720,
    fontSize: 88,
    /** Long words shrink to fit maxWidth. Approx glyph width as a fraction of font size (Outfit 800 caps). */
    charWidthEm: 0.62,
    /** Keep a chunk on one line if it fits at this fraction of fontSize or more; otherwise wrap. */
    singleLineMinScale: 0.8,
    minFontSize: 56,
    fontWeight: 800,
    lineHeight: 1.05,
    textColor: "#FFFFFF",
    emphasisColor: "#F59E0B",
    /** Thick dark outline keeps captions legible on any background. */
    strokeColor: "#020617",
    strokeWidth: 14,
    uppercase: true,
    /** Drop trailing , . ; : from caption words (keeps ? and !). */
    stripPunctuation: true,
    /** Entrance scale-pop on each chunk. */
    popMs: 120,
    popFromScale: 0.82,
    emphasisPopScale: 1.12,
    /** Break a chunk when the speaker pauses longer than this. */
    breakOnGapSec: 0.3,
    /** Hold a chunk on screen up to this long into a pause before clearing. */
    maxHoldSec: 0.6,
  },

  dayBadge: {
    corner: "top-left" as "top-left" | "top-right",
    x: 60,
    y: 296, // just under the no-text line
    fontSize: 42,
    fontWeight: 800,
    paddingX: 26,
    paddingY: 12,
    background: "#020617",
    textColor: "#FFFFFF",
    dayColor: "#F59E0B",
    borderColor: "#F59E0B",
    borderWidth: 3,
    radius: 999,
    totalDays: 100,
  },

  progressBar: {
    edge: "top" as "top" | "bottom" | "left",
    thickness: 12,
    fillColor: "#F59E0B",
    trackColor: "rgba(2, 6, 23, 0.55)",
  },

  hookCard: {
    durationSec: 2.2,
    /** In the space above the head; keep the bottom edge above the eyes. */
    centerY: 500,
    maxWidth: 920,
    fontSize: 88,
    fontWeight: 900,
    lineHeight: 1.04,
    background: "#020617",
    textColor: "#FFFFFF",
    /** Words wrapped in *asterisks* in episode.json get this color. */
    highlightColor: "#F59E0B",
    paddingX: 44,
    paddingY: 34,
    radius: 28,
    rotationDeg: -2,
    enterMs: 180,
    exitMs: 160,
  },

  zoom: {
    baseScale: 1.0,
    punchScale: 1.12,
    emphasisScale: 1.2,
    /** Where the eyes should sit in the frame (fraction of height). Zooms and reframing push toward it. */
    originX: 0.5,
    originY: 0.36,
    /** Default framing when episode.json has no "frame": no crop, eyes assumed already at originY. */
    defaultFrame: { scale: 1.0, focusY: 0.36 },
    intervalSec: { min: 3, max: 5 },
    /** Snap a planned zoom to a jump cut if one is within this many seconds (hides the cut). */
    snapToCutSec: 1.0,
    /** Short ease so a punch reads as a cut, not a drift. 0 = hard cut. */
    easeMs: 90,
  },

  emoji: {
    /** Pops alternate between these spots beside the head (never on the face). */
    positions: [
      { x: 170, y: 640 },
      { x: 910, y: 640 },
    ],
    size: 150,
    durationSec: 1.1,
    popMs: 160,
    maxPerMinute: 8,
    minGapSec: 2.5,
  },

  sfx: {
    whoosh: { file: "brand/sfx/whoosh.wav", volume: 0.28 },
    pop: { file: "brand/sfx/pop.wav", volume: 0.45 },
    /** Which zooms get a whoosh: every zoom change, only emphasis zooms, or none. */
    whooshOn: "emphasis" as "all" | "emphasis" | "none",
  },

  broll: {
    defaultStyle: "full" as "full" | "split",
    /** In "split" style, b-roll takes the top part and the speaker stays visible below. */
    splitHeight: 1000,
    radius: 32,
    enterMs: 140,
  },

  pacing: {
    /** Never let the frame sit unchanged longer than this. */
    maxStaticSec: 4,
  },

  roughCut: {
    /** Cut silences longer than this. */
    minSilenceSec: 0.35,
    /** Audio left around speech at each cut so words don't clip. */
    padBeforeSec: 0.08,
    padAfterSec: 0.12,
    /** Silence threshold relative to the clip's speech level (dB below the 95th percentile loudness). */
    silenceDbBelowSpeech: 28,
    fillers: ["um", "umm", "uh", "uhh", "er", "erm", "ah", "hmm", "mm", "mhm"],
    /** "like" / "you know" / "I mean" are only cut when they look like filler (surrounded by pauses). */
    softFillers: ["like", "you know", "i mean", "so yeah", "basically"],
    /** Saying one of these drops everything back to the previous pause (verbal "cut that"). */
    retakePhrases: ["scratch that", "let me redo that", "let me start over", "start over", "one more time"],
    /** Tail kept after the last word: tight for loop-friendly endings. */
    endTailSec: 0.25,
    headSec: 0.05,
    /** Short audio fade at each splice to avoid clicks. */
    spliceFadeMs: 12,
  },

  audio: {
    highpassHz: 80,
    /** Neural speech denoiser (RNNoise via ffmpeg arnndn). mix 1 = fully gated (can sound artificial), 0 = off. */
    denoise: { model: "brand/audio/rnnoise-std.rnnn", mix: 0.85 },
    /** Instagram/TikTok normalize around -14 LUFS. */
    loudnessLUFS: -14,
    truePeak: -1.0,
  },

  /**
   * Hook and opening checks (warnings in edit.md, never blocking). The hook is about the viewer,
   * not the product: lead with their curiosity, disbelief or pain, and let the product show up
   * mid-video. See content/formats.md.
   */
  hookRules: {
    minWords: 4,
    maxWords: 8,
    /** Product/brand words that shouldn't lead a hook or the first spoken line. */
    productWords: ["stagesnap", "harding labs", "my app", "our app", "my product", "my startup", "vibecation"],
    /** Starts that make the hook about me. The Day badge already shows the day number. */
    selfStarts: ["i ", "i'm ", "im ", "my ", "day "],
    /** Warm-up openers to cut so the video starts on the first strong line. */
    warmups: ["yo ", "hey guys", "hi guys", "what's up", "whats up", "hey everyone", "so today", "today i", "in this video", "welcome back", "okay so", "alright so", "so um", "hey it's", "hi i'm"],
  },

  encode: {
    crf: 18,
    preset: "medium",
    audioBitrate: "192k",
  },

  caption: {
    hashtags: {
      always: ["#buildinpublic", "#100daychallenge", "#founder"],
      byTheme: {
        "build-log": ["#indiehacker", "#solofounder", "#startup"],
        "ai-take": ["#ai", "#buildingwithai", "#claudecode"],
        stagesnap: ["#realestate", "#realtor", "#virtualstaging", "#stagesnap"],
        bts: ["#behindthescenes", "#startuplife"],
        life: ["#builderlife", "#entrepreneur"],
        wildcard: ["#trending"],
        numbers: ["#startupmetrics", "#transparency"],
      } as Record<string, string[]>,
    },
    footer: "Building Harding Labs in public. Try StageSnap: link in bio.",
  },
} as const;

export type Brand = typeof brand;
