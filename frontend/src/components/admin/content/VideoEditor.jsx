import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { FieldError, NativeSelect } from "./shared";

export const VIDEO_PROVIDERS = [
  { value: "url", label: "Direct MP4 / HLS URL", placeholder: "https://cdn.example.com/lecture.mp4" },
  { value: "youtube", label: "YouTube", placeholder: "https://youtu.be/… or https://www.youtube.com/watch?v=…" },
  { value: "vimeo", label: "Vimeo", placeholder: "https://vimeo.com/123456789" },
  { value: "bunny", label: "Bunny Stream", placeholder: "https://iframe.mediadelivery.net/play/{library}/{video}" },
];

/** Turn a share/watch URL into an embeddable player URL (or null if we can't). */
export function embedUrl(provider, url) {
  let u;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (provider === "youtube") {
    let id = null;
    if (u.hostname.endsWith("youtu.be")) id = u.pathname.slice(1).split("/")[0];
    else if (u.pathname.startsWith("/watch")) id = u.searchParams.get("v");
    else {
      const m = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?]+)/);
      id = m?.[1] ?? null;
    }
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }
  if (provider === "vimeo") {
    if (u.hostname === "player.vimeo.com") return url;
    const m = u.pathname.match(/\/(\d+)(?:\/([a-z0-9]+))?/i);
    if (!m) return null;
    return `https://player.vimeo.com/video/${m[1]}${m[2] ? `?h=${m[2]}` : ""}`;
  }
  if (provider === "bunny") {
    // https://iframe.mediadelivery.net/play/{lib}/{id} → /embed/{lib}/{id}
    if (u.hostname.endsWith("mediadelivery.net")) return url.replace("/play/", "/embed/");
    return url;
  }
  return url;
}

export const secondsToClock = (sec) => (sec || sec === 0 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}` : "");

/** "mm:ss", "h:mm:ss" or plain minutes → seconds; null if blank; NaN if unparseable. */
export const clockToSeconds = (text) => {
  const t = text.trim();
  if (!t) return null;
  if (!/^\d+(:\d{1,2}){0,2}$/.test(t)) return Number.NaN;
  const parts = t.split(":").map(Number);
  if (parts.length === 1) return parts[0] * 60;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
};

export function VideoEditor({ data, onChange, errors = {} }) {
  const provider = VIDEO_PROVIDERS.find((p) => p.value === data.provider) ?? VIDEO_PROVIDERS[0];
  const [clock, setClock] = useState(secondsToClock(data.durationSec));
  const clockInvalid = Number.isNaN(clockToSeconds(clock));
  const src = data.url ? embedUrl(data.provider, data.url) : null;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="video-provider">Provider</Label>
          <NativeSelect
            id="video-provider"
            value={data.provider}
            onChange={(e) => onChange({ ...data, provider: e.target.value })}
            data-testid="video-provider"
          >
            {VIDEO_PROVIDERS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="video-url">Video URL</Label>
          <Input
            id="video-url"
            value={data.url}
            placeholder={provider.placeholder}
            className="h-9 rounded-lg"
            aria-invalid={Boolean(errors.url)}
            onChange={(e) => onChange({ ...data, url: e.target.value.trim() })}
            data-testid="video-url"
          />
          <FieldError>{errors.url}</FieldError>
          {data.provider !== "url" ? <p className="text-xs text-slate-500">Paste the normal share or watch link — we convert it to the player embed.</p> : null}
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="video-duration">Duration (mm:ss)</Label>
          <Input
            id="video-duration"
            value={clock}
            placeholder="42:30"
            inputMode="numeric"
            className="h-9 max-w-40 rounded-lg tabular-nums"
            aria-invalid={clockInvalid}
            onChange={(e) => {
              setClock(e.target.value);
              const sec = clockToSeconds(e.target.value);
              if (!Number.isNaN(sec)) onChange({ ...data, durationSec: sec });
            }}
            data-testid="video-duration"
          />
          <FieldError>{clockInvalid ? "Use mm:ss, e.g. 42:30" : errors.durationSec}</FieldError>
        </div>
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Preview</p>
        <div className={cn("relative aspect-video overflow-hidden rounded-2xl bg-navy", !src && "grid place-items-center")} data-testid="video-preview">
          {!src ? (
            <p className="px-6 text-center text-sm text-aqua">{data.url ? "We can't build a player from this URL." : "Paste a URL to preview the player."}</p>
          ) : data.provider === "url" ? (
            <video key={src} src={src} controls preload="metadata" className="size-full bg-black" />
          ) : (
            <iframe
              key={src}
              src={src}
              title="Video preview"
              className="size-full"
              allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
            />
          )}
        </div>
      </div>
    </div>
  );
}
