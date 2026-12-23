import { Download, LoaderCircle, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { OtpInput } from "@/components/auth/OtpInput";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ApiError, api, errorMessage, qs } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { btn } from "./buttons";
import { can } from "./roles";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

/** Download a CSV through fetch (so we can react to 403 reauth_required) and save it. */
async function downloadCsv(dataset, params) {
  const res = await fetch(`${API_BASE}/admin/exports/${dataset}.csv${qs(params)}`, { credentials: "include" });
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => null));
  const blob = await res.blob();
  const name = res.headers.get("Content-Disposition")?.match(/filename="([^"]+)"/)?.[1] ?? `${dataset}.csv`;
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { rows: Number(res.headers.get("X-Row-Count") ?? 0), capped: res.headers.get("X-Row-Limit-Reached") === "1" };
}

/**
 * "Export CSV" for a dataset with the page's current filters. Needs the
 * dataset's export permission; asks for an emailed code if the admin hasn't
 * confirmed one in the last 15 minutes. Hidden when the role can't export.
 */
export function ExportButton({ dataset, params, label = "Export CSV", className }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [reauthOpen, setReauthOpen] = useState(false);
  if (!can(user, `${dataset}.export`)) return null;

  const run = async () => {
    setBusy(true);
    try {
      const { rows, capped } = await downloadCsv(dataset, params);
      toast.success(`Exported ${rows.toLocaleString("en-IN")} rows`, {
        description: [
          capped ? "Limit of 50,000 rows reached — narrow the filters to get the rest." : null,
          dataset !== "audit" && !can(user, "students.pii") ? "Emails and phone numbers are masked for your role." : null,
          "This export was recorded in the audit log.",
        ]
          .filter(Boolean)
          .join(" "),
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "reauth_required") setReauthOpen(true);
      else toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={cn(btn.secondary, className)} onClick={run} disabled={busy} data-testid={`export-${dataset}`}>
        {busy ? <LoaderCircle className="animate-spin" /> : <Download />}
        {label}
      </button>
      <ReauthDialog
        open={reauthOpen}
        onOpenChange={setReauthOpen}
        onConfirmed={() => {
          setReauthOpen(false);
          run();
        }}
      />
    </>
  );
}

/** "Confirm it's you": emails a 6-digit code to the admin and verifies it for this session. */
export function ReauthDialog({ open, onOpenChange, onConfirmed }) {
  const { user } = useAuth();
  const [stage, setStage] = useState("intro"); // intro → code
  const [code, setCode] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setStage("intro");
    setCode("");
    setError(null);
  };
  const send = async () => {
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/reauth/start");
      setStage("code");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const verify = async (value = code) => {
    if (!/^\d{6}$/.test(value)) return;
    setBusy(true);
    setError(null);
    try {
      await api.post("/auth/reauth/verify", { code: value });
      reset();
      onConfirmed();
    } catch (err) {
      setError(errorMessage(err));
      setCode("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent className="rounded-2xl p-6 sm:max-w-md" data-testid="reauth-dialog">
        <DialogHeader>
          <span className="mb-1 grid size-10 place-items-center rounded-xl bg-blue-50 text-brand">
            <ShieldCheck className="size-5" />
          </span>
          <DialogTitle className="font-heading text-lg font-semibold text-ink">Confirm it's you</DialogTitle>
          <DialogDescription className="text-slate-600">
            Exports contain student data, so we check with a code sent to <b className="text-ink">{user?.email}</b>. You won't be asked again for 15 minutes.
          </DialogDescription>
        </DialogHeader>
        {stage === "code" ? (
          <div className="mt-2 flex flex-col gap-3">
            <OtpInput value={code} onChange={setCode} onComplete={verify} disabled={busy} invalid={Boolean(error)} />
            {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}
            <Button className={cn(btn.primary, "w-full")} disabled={busy || !/^\d{6}$/.test(code)} onClick={() => verify()} data-testid="reauth-verify">
              {busy ? <LoaderCircle className="animate-spin" /> : null} Confirm and export
            </Button>
          </div>
        ) : (
          <div className="mt-2 flex flex-col gap-3">
            {error ? <p className="text-sm font-medium text-rose-600">{error}</p> : null}
            <Button className={cn(btn.primary, "w-full")} disabled={busy} onClick={send} data-testid="reauth-send">
              {busy ? <LoaderCircle className="animate-spin" /> : null} Email me a code
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
