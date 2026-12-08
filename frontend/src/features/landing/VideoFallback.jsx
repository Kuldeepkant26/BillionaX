import { ScaledCard } from "./ScaledCard.jsx";
import styles from "./VideoFallback.module.css";

/**
 * The placeholder a landing video section shows until the admin uploads a
 * video for it: a 16:9 title card in the frame where the player will go.
 *
 * Drawn, not photographed, like the Welcome screen's scene. It takes its
 * colour from the network accent and costs no image download. It is always
 * dark, whatever the page theme, because it stands in for a video frame.
 *
 * Sizes are in container units (cqw), so it keeps the same composition from
 * a phone-width column up to the full desktop width.
 */

/*
 * The city along the bottom edge, built once at module load. Seeded rather
 * than Math.random(), so it is the same skyline on every render and device.
 * Numbers are in the SVG's 640x120 box.
 */
const SKYLINE = (() => {
  let seed = 20261208;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const far = [];
  for (let x = -6; x < 646; ) {
    const w = 10 + rand() * 18;
    const h = rand() > 0.85 ? 64 + rand() * 30 : 22 + rand() * 34;
    far.push({ x, w, h });
    x += w + rand() * 2;
  }

  const near = [];
  const lights = [];
  for (let x = -8; x < 648; ) {
    const w = 14 + rand() * 22;
    const h = rand() > 0.8 ? 44 + rand() * 22 : 12 + rand() * 28;
    near.push({ x, w, h });
    for (let wy = 120 - h + 4; wy < 117; wy += 5.5) {
      for (let wx = x + 2.5; wx < x + w - 3; wx += 4.4) {
        if (rand() > 0.7) lights.push({ x: wx, y: wy, o: 0.3 + rand() * 0.6 });
      }
    }
    x += w + 0.8 + rand() * 3;
  }

  return { far, near, lights };
})();

/*
 * The hotel tower in the HOTELS poster: front face, a narrower side face for
 * depth, and a grid of windows, most of them lit. Seeded for the same reason
 * as the skyline. Numbers are in its 320x360 box.
 */
const TOWER = (() => {
  let seed = 7310;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };

  const front = [];
  for (let y = 70; y < 296; y += 15) {
    for (let x = 84; x < 226; x += 16) {
      front.push({ x, y, lit: rand() > 0.38, o: 0.5 + rand() * 0.5 });
    }
  }
  const side = [];
  for (let y = 78; y < 300; y += 15) {
    for (let x = 246; x < 280; x += 12) {
      side.push({ x, y, lit: rand() > 0.55, o: 0.2 + rand() * 0.35 });
    }
  }
  return { front, side };
})();

const Skyline = () => (
  <svg className={styles.skyline} viewBox="0 0 640 120" preserveAspectRatio="xMidYMax slice">
    <g className={styles.far}>
      {SKYLINE.far.map((b, i) => (
        <rect key={i} x={b.x} y={120 - b.h} width={b.w} height={b.h} />
      ))}
    </g>
    <g className={styles.near}>
      {SKYLINE.near.map((b, i) => (
        <rect key={i} x={b.x} y={120 - b.h} width={b.w} height={b.h} />
      ))}
    </g>
    <g className={styles.lights}>
      {SKYLINE.lights.map((l, i) => (
        <rect key={i} x={l.x} y={l.y} width="1.8" height="1.4" opacity={l.o} />
      ))}
    </g>
  </svg>
);

/** Two membership cards, fanned, in the design the admin chose. */
const MembersArt = () => (
  <div className={styles.cards}>
    <span className={styles.cardsShadow} />
    <div className={styles.cardBack}>
      <ScaledCard
        membership={{ tier: "SILVER", balance: 2450, memberNo: "BX 0000 0000" }}
        guestName="Your name"
        hotelName=""
      />
    </div>
    <div className={styles.cardFront}>
      <ScaledCard
        membership={{ tier: "GOLD", balance: 12450, memberNo: "BX 0000 0000" }}
        guestName="Your name"
        hotelName=""
      />
    </div>
  </div>
);

/** A hotel tower at dusk, its windows lit, the entrance glowing. */
const HotelsArt = () => (
  <svg className={styles.tower} viewBox="0 0 320 360" preserveAspectRatio="xMidYMax meet">
    <defs>
      <linearGradient id="vf-tower-front" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#1c1b1f" />
        <stop offset="1" stopColor="#0c0b0d" />
      </linearGradient>
      <linearGradient id="vf-tower-side" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#0d0c0e" />
        <stop offset="1" stopColor="#070608" />
      </linearGradient>
      <radialGradient id="vf-door-glow" cx="0.5" cy="1" r="0.6">
        <stop offset="0" className={styles.glowStop} stopOpacity="0.9" />
        <stop offset="1" className={styles.glowStop} stopOpacity="0" />
      </radialGradient>
    </defs>

    {/* The light the entrance throws on the ground. */}
    <ellipse cx="160" cy="356" rx="150" ry="26" fill="url(#vf-door-glow)" />

    {/* Crown: two steps and a mast. */}
    <rect x="148" y="2" width="2" height="22" className={styles.mast} />
    <rect x="118" y="22" width="64" height="14" fill="url(#vf-tower-front)" />
    <rect x="94" y="34" width="112" height="16" fill="url(#vf-tower-front)" />

    {/* Side face, then the front face over it. */}
    <path d="M236 54 L290 66 L290 356 L236 356 Z" fill="url(#vf-tower-side)" />
    <rect x="70" y="48" width="166" height="308" fill="url(#vf-tower-front)" />
    <rect x="70" y="48" width="166" height="1.5" className={styles.edge} />

    {/* Five stars on the crown band: the one sign everybody reads as "hotel". */}
    <g className={styles.stars}>
      {[0, 1, 2, 3, 4].map((i) => (
        <path
          key={i}
          transform={`translate(${131 + i * 10} 38) scale(0.42)`}
          d="M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9z"
        />
      ))}
    </g>

    <g className={styles.windows}>
      {TOWER.front.map((w, i) => (
        <rect
          key={i}
          x={w.x}
          y={w.y}
          width="10"
          height="8"
          rx="0.8"
          className={w.lit ? styles.lit : styles.dark}
          opacity={w.lit ? w.o : 1}
        />
      ))}
      {TOWER.side.map((w, i) => (
        <rect
          key={`s${i}`}
          x={w.x}
          y={w.y + (w.x - 246) * 0.22}
          width="7"
          height="8"
          className={w.lit ? styles.lit : styles.dark}
          opacity={w.lit ? w.o : 1}
        />
      ))}
    </g>

    {/* Entrance: canopy in the accent, doors lit from inside. */}
    <rect x="112" y="318" width="82" height="7" rx="1.5" className={styles.canopy} />
    <rect x="124" y="325" width="58" height="31" className={styles.doors} />
    <rect x="152" y="325" width="2" height="31" fill="#0c0b0d" opacity="0.6" />
  </svg>
);

const COPY = {
  members: {
    title: "Billionax for members",
    sub: "What it is, and how to use it",
  },
  hotels: {
    title: "Billionax for hotels",
    sub: "Why hotels join the network",
  },
};

/**
 * @param variant  "members" | "hotels"
 */
export const VideoFallback = ({ variant = "members" }) => {
  const copy = COPY[variant] || COPY.members;

  return (
    <div className={styles.poster} role="img" aria-label={`${copy.title}. Video coming soon.`}>
      <span className={styles.sky} aria-hidden="true" />
      <Skyline />
      <div className={styles.art} aria-hidden="true">
        {variant === "hotels" ? <HotelsArt /> : <MembersArt />}
      </div>
      <span className={styles.scrim} aria-hidden="true" />

      <div className={styles.copy} aria-hidden="true">
        <span className={styles.chip}>
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="10" cy="10" r="7" />
            <path d="M10 6.5V10l2.5 1.5" />
          </svg>
          Video coming soon
        </span>
        <b className={styles.title}>{copy.title}</b>
        <span className={styles.sub}>{copy.sub}</span>
      </div>
    </div>
  );
};
