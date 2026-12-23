import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { formatDuration } from "@/lib/format";

/** Turn a YouTube/Vimeo/Bunny share or watch URL into its embed URL. */
const HOSTS = {
  youtube: /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/,
  vimeo: /(^|\.)vimeo\.com$/,
  bunny: /(^|\.)(mediadelivery\.net|b-cdn\.net)$/,
};

/** Turn a share/watch link into an embed URL. Returns null for anything that isn't https on a known host. */
export function toEmbedUrl(provider, url) {
  if (!url) return null;
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  if (provider === "url") return u.href; // direct file; the server only allows configured CDN hosts
  if (!HOSTS[provider]?.test(u.hostname)) return null;
  if (provider === "youtube") {
    if (u.pathname.startsWith("/embed/")) return `https://www.youtube-nocookie.com${u.pathname}?rel=0&modestbranding=1`;
    const id = u.hostname.includes("youtu.be") ? u.pathname.slice(1) : (u.searchParams.get("v") ?? u.pathname.split("/").pop());
    return /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1` : null;
  }
  if (provider === "vimeo") {
    if (u.hostname === "player.vimeo.com") return u.href;
    const [id, hash] = u.pathname.split("/").filter(Boolean);
    return /^\d+$/.test(id ?? "") ? `https://player.vimeo.com/video/${id}${hash ? `?h=${encodeURIComponent(hash)}` : ""}` : null;
  }
  if (provider === "bunny") return u.href.replace("/play/", "/embed/"); // /play/<lib>/<id> → /embed/<lib>/<id>
  return null;
}

const SAVE_EVERY_MS = 15_000;

export function VideoPlayer({ lessonId, video, positionSec = 0 }) {
  const ref = useRef(null);
  const lastSaved = useRef(positionSec);
  const [showResume, setShowResume] = useState(positionSec > 0);

  const save = (el = ref.current) => {
    if (!el) return;
    const pos = Math.floor(el.currentTime);
    if (Math.abs(pos - lastSaved.current) < 2) return;
    lastSaved.current = pos;
    api.post(`/lessons/${lessonId}/progress`, { positionSec: pos }).catch(() => {});
  };

  useEffect(() => {
    const el = ref.current;
    if (video.provider !== "url" || !el) return;
    const id = window.setInterval(() => {
      if (!el.paused) save(el);
    }, SAVE_EVERY_MS);
    return () => {
      window.clearInterval(id);
      save(el);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessonId, video.provider]);

  const frame = "relative aspect-video overflow-hidden rounded-2xl bg-gradient-to-br from-navy via-[#1569B8] to-ink shadow-inner";

  if (video.provider === "url") {
    return (
      <div className={frame} data-testid="video-player">
        <video
          ref={ref}
          src={video.url}
          controls
          playsInline
          preload="metadata"
          className="absolute inset-0 size-full bg-ink object-contain"
          data-testid="video-element"
          onLoadedMetadata={(e) => {
            const el = e.currentTarget;
            if (positionSec > 0 && positionSec < (el.duration || Infinity) - 3) el.currentTime = positionSec;
          }}
          onPlay={() => setShowResume(false)}
          onPause={() => save()}
          onEnded={() => save()}
        >
          <track kind="captions" />
        </video>
        {showResume ? (
          <span className="pointer-events-none absolute left-4 top-4 rounded-full bg-ink/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-aqua backdrop-blur">
            Resumed at {formatDuration(positionSec)}
          </span>
        ) : null}
      </div>
    );
  }

  const src = toEmbedUrl(video.provider, video.url);
  return (
    <div className={frame} data-testid="video-player">
      {src ? (
        <iframe
          src={src}
          title="Lecture video"
          className="absolute inset-0 size-full"
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          data-testid="video-iframe"
        />
      ) : (
        <p className="absolute inset-0 grid place-items-center text-sm text-blue-100">This video isn't available yet.</p>
      )}
    </div>
  );
}
