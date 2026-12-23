import { useTrialDialog } from "@/components/TrialDialog";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MobileCtaBar() {
  const { openTrial } = useTrialDialog();
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-blue-100 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_rgba(25,124,214,0.12)] backdrop-blur-lg md:hidden"
      data-testid="mobile-cta-bar"
    >
      <div className="mx-auto flex max-w-xl gap-3">
        <button
          type="button"
          onClick={() => openTrial()}
          data-testid="mobile-cta-trial-button"
          className={cn(
            buttonVariants(),
            "flex-1 rounded-full bg-brand text-white hover:bg-[#156BBB]",
          )}
        >
          Start free trial
        </button>
        <a
          href="#pricing"
          data-testid="mobile-cta-plans-button"
          className={cn(
            buttonVariants({
              variant: "outline",
            }),
            "flex-1 rounded-full border-slate-200 text-ink",
          )}
        >
          View plans
        </a>
      </div>
    </div>
  );
}
