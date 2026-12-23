import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { cn } from "@/lib/utils";

/**
 * Admin-styled popover (Base UI). Props: trigger (node rendered inside the trigger button),
 * triggerClassName, triggerProps, open/onOpenChange (optional, controlled), align, className (popup), children.
 */
export function FilterPopover({ trigger, triggerClassName, triggerProps, open, onOpenChange, align = "start", side = "bottom", className, children }) {
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <PopoverPrimitive.Trigger className={triggerClassName} {...triggerProps}>
        {trigger}
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner className="isolate z-50 outline-none" side={side} align={align} sideOffset={6} collisionPadding={12}>
          <PopoverPrimitive.Popup
            className={cn(
              "max-h-(--available-height) w-[min(17rem,calc(100vw-1.5rem))] origin-(--transform-origin) overflow-y-auto rounded-xl border border-slate-200 bg-white text-sm text-ink shadow-[0_12px_32px_-12px_rgba(15,23,42,0.25),0_2px_6px_-2px_rgba(15,23,42,0.08)] outline-none duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
              className,
            )}
          >
            {children}
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

export const PopoverClose = PopoverPrimitive.Close;
