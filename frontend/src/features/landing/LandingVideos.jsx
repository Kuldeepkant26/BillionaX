import { useState } from "react";
import { VideoPlayer } from "../guest/VideoPlayer.jsx";
import { VideoFallback } from "./VideoFallback.jsx";
import { feedImage, videoPoster } from "../../utils/upload.js";

/**
 * One of the landing page's video sections, filled from the admin panel's
 * "Website videos" screen.
 *
 *   loading      a blank 16:9 frame, so the page does not jump when it lands
 *   no videos    the drawn placeholder poster (VideoFallback)
 *   one video    the player, with its title and description beneath
 *   several      the player, plus a playlist beside it (below it on a phone)
 *
 * The same VideoPlayer the guest app uses, with two differences: it starts
 * with sound, because a visitor presses play on purpose, and a video picked
 * from the playlist starts playing straight away.
 *
 * Nothing in here carries data-reveal. The page collects those once, on its
 * first render, and this content arrives later; an element added after that
 * would stay hidden. The section's wrapper on the page does the reveal.
 */

const Frame = ({ children }) => (
  <div className="overflow-hidden rounded-[22px] bg-[#0b0a0c] shadow-[0_2px_6px_rgba(15,13,10,0.06),0_40px_80px_-40px_rgba(15,13,10,0.45)] sm:rounded-[28px]">
    {children}
  </div>
);

/** The admin's cover image when there is one, else a frame Cloudinary cuts from the video. */
const coverFor = (video, width) =>
  video.posterUrl ? feedImage(video.posterUrl, width) : videoPoster(video.videoUrl, width);

export const LandingVideos = ({ videos, loading, variant }) => {
  const [currentId, setCurrentId] = useState(null);
  // False for the video the section opens on, so nothing plays by itself.
  // True once the visitor has picked one from the playlist.
  const [picked, setPicked] = useState(false);

  if (loading) {
    return (
      <Frame>
        <span className="block aspect-video bg-[var(--soft)]" />
      </Frame>
    );
  }

  const list = videos || [];
  if (!list.length) {
    return (
      <div className="mx-auto max-w-[1000px]">
        <Frame>
          <VideoFallback variant={variant} />
        </Frame>
      </div>
    );
  }

  // Falls back to the first video if the picked one has gone from the list.
  const current = list.find((v) => v._id === currentId) || list[0];

  const player = (
    <div className="min-w-0">
      <Frame>
        <VideoPlayer
          // A new key per video remounts the player, so it never shows one
          // video's time and progress over another's frame.
          key={current._id}
          src={current.videoUrl}
          poster={current.posterUrl ? feedImage(current.posterUrl, 1200) : undefined}
          title={current.title}
          fallbackDuration={current.duration}
          startMuted={false}
          autoPlay={picked}
        />
      </Frame>
      <div className="mt-6 max-w-[720px]">
        <h3 className="m-0 font-display text-[clamp(1.25rem,2vw,1.6rem)] font-semibold leading-tight text-ink">
          {current.title}
        </h3>
        {current.description && (
          <p className="m-0 mt-2.5 text-[15.5px] leading-relaxed text-muted">{current.description}</p>
        )}
      </div>
    </div>
  );

  if (list.length === 1) return <div className="mx-auto max-w-[1000px]">{player}</div>;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10">
      {player}

      <div>
        <span className="mb-3 block px-1 text-[11.5px] font-semibold uppercase tracking-[0.22em] text-muted">
          {list.length} videos
        </span>
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
          {list.map((video, i) => {
            const active = video._id === current._id;
            return (
              <li key={video._id}>
                <button
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => {
                    setPicked(true);
                    setCurrentId(video._id);
                  }}
                  className={`flex w-full items-center gap-3.5 rounded-[18px] p-2 text-left transition-colors duration-200 ${
                    active ? "bg-[var(--soft)]" : "hover:bg-[var(--soft)]"
                  }`}
                >
                  <span className="relative block aspect-video w-[128px] shrink-0 overflow-hidden rounded-[12px] bg-[#0b0a0c]">
                    {coverFor(video, 256) && (
                      <img
                        src={coverFor(video, 256)}
                        alt=""
                        loading="lazy"
                        className="block h-full w-full object-cover"
                      />
                    )}
                    {video.duration && (
                      <em className="absolute bottom-1.5 right-1.5 rounded-[5px] bg-black/70 px-1.5 py-px text-[10.5px] font-semibold not-italic tabular-nums text-white">
                        {video.duration}
                      </em>
                    )}
                    {active && (
                      <span className="absolute inset-0 grid place-items-center bg-black/35">
                        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                          <path d="M8 5.2v13.6L19 12z" fill="#fff" />
                        </svg>
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[13px] font-semibold tabular-nums text-muted">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <b
                      className={`mt-0.5 line-clamp-2 block text-[14.5px] font-semibold leading-snug ${
                        active ? "text-ink" : "text-ink/80"
                      }`}
                    >
                      {video.title}
                    </b>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
};
