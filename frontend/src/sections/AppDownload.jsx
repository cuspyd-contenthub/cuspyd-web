import { Apple, Smartphone } from "lucide-react";
import { QrCode } from "@/components/QrCode";
import { Reveal } from "@/components/Reveal";
import { SectionHeading } from "@/components/SectionHeading";
import { useSiteSection } from "@/lib/site";

const APP_DOWNLOAD_URL = "https://qr-codes.io/D6hPoi";

export const APP_DOWNLOAD_DEFAULTS = {
  heading: {
    overline: "Get the app",
    title: "Download our app",
    accent: "",
    sub: "Everything on this page lives inside the Cuspyd app.",
  },
  title: "One app. Every lecture, note, MCQ, flashcard and test.",
  text: "Pick your BDS year or NEET MDS track, download notes for offline revision, and keep your streak alive between postings.",
  appStoreUrl: APP_DOWNLOAD_URL,
  playStoreUrl: APP_DOWNLOAD_URL,
  qrUrl: APP_DOWNLOAD_URL,
  qrImage: "",
  qrCaption: "Scan to download",
};

// External links open in a new tab; site paths (/signup, #pricing) stay in place.
const linkProps = (href) =>
  /^https?:\/\//i.test(href)
    ? { href, target: "_blank", rel: "noopener noreferrer" }
    : { href };

export function AppDownload() {
  const c = useSiteSection("appDownload", APP_DOWNLOAD_DEFAULTS);
  return (
    <section
      className="bg-sky pb-20 sm:pb-24 lg:pb-28"
      data-testid="app-download-section"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          overline={c.heading.overline}
          title={c.heading.title}
          accent={c.heading.accent}
          sub={c.heading.sub}
        />
        <Reveal delay={0.1}>
          <div className="relative mx-auto mt-10 max-w-4xl overflow-hidden rounded-3xl bg-gradient-to-br from-navy via-[#1569B8] to-navy p-8 text-blue-50 sm:p-10 lg:p-12">
            <div
              aria-hidden="true"
              className="absolute -left-20 -bottom-24 size-72 rounded-full bg-glow/20 blur-3xl"
            />
            <div className="relative grid items-center gap-10 lg:grid-cols-2">
              <div>
                <h3 className="font-heading text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
                  {c.title}
                </h3>
                <p className="mt-3 max-w-md text-sm leading-relaxed text-blue-100/80 sm:text-base">
                  {c.text}
                </p>
                <div className="mt-7 flex flex-wrap gap-3">
                  <a
                    {...linkProps(c.appStoreUrl)}
                    data-testid="app-download-ios-button"
                    className="inline-flex items-center gap-2.5 rounded-2xl bg-white px-5 py-3 text-ink transition-transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Apple className="size-6" />
                    <span className="flex flex-col items-start leading-none">
                      <span className="text-[10px] font-medium uppercase tracking-wide text-slate-500">
                        Download on the
                      </span>
                      <span className="mt-0.5 text-sm font-bold">
                        App Store
                      </span>
                    </span>
                  </a>
                  <a
                    {...linkProps(c.playStoreUrl)}
                    data-testid="app-download-android-button"
                    className="inline-flex items-center gap-2.5 rounded-2xl border border-blue-200/30 bg-white/10 px-5 py-3 text-blue-50 backdrop-blur transition-transform hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Smartphone className="size-6" />
                    <span className="flex flex-col items-start leading-none">
                      <span className="text-[10px] font-medium uppercase tracking-wide text-blue-100/70">
                        Get it on
                      </span>
                      <span className="mt-0.5 text-sm font-bold">
                        Google Play
                      </span>
                    </span>
                  </a>
                </div>
              </div>
              <div className="relative flex items-end justify-center gap-4 lg:justify-end">
                <div
                  className="rounded-3xl bg-white p-4 shadow-2xl"
                  data-testid="app-qr-card"
                >
                  {c.qrImage ? (
                    <img
                      src={c.qrImage}
                      alt="QR code to download the Cuspyd app"
                      className="size-40 object-contain sm:size-44"
                      data-testid="app-qr"
                    />
                  ) : (
                    <QrCode
                      value={c.qrUrl}
                      className="size-40 text-navy sm:size-44"
                      label="QR code to download the Cuspyd app"
                      data-testid="app-qr"
                      data-qr-value={c.qrUrl}
                    />
                  )}
                  <p className="mt-2 text-center text-[11px] font-bold text-slate-500">
                    {c.qrCaption}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
