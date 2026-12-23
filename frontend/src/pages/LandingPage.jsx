import { MobileCtaBar } from "@/components/MobileCtaBar";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TrialDialogProvider } from "@/components/TrialDialog";
import { AppDownload } from "@/sections/AppDownload";
import { BdsYears } from "@/sections/BdsYears";
import { Blog } from "@/sections/Blog";
import { HandsOn } from "@/sections/HandsOn";
import { Hero } from "@/sections/Hero";
import { NeetMds } from "@/sections/NeetMds";
import { Pricing } from "@/sections/Pricing";
import { Savings } from "@/sections/Savings";
import { Testimonials } from "@/sections/Testimonials";
import { TimeSaved } from "@/sections/TimeSaved";
import { WhatsIncluded } from "@/sections/WhatsIncluded";

export function LandingPage() {
  return (
    <TrialDialogProvider>
      <div className="min-h-svh bg-background pb-[72px] md:pb-0">
        <SiteHeader />
        <main>
          <Hero />
          <WhatsIncluded />
          <BdsYears />
          <NeetMds />
          <Savings />
          <TimeSaved />
          <Blog />
          <Testimonials />
          <AppDownload />
          <Pricing />
          <HandsOn />
        </main>
        <SiteFooter />
        <MobileCtaBar />
      </div>
    </TrialDialogProvider>
  );
}
