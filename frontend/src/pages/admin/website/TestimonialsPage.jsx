import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, Link2, LoaderCircle, MessageSquareQuote, Pencil, Plus, Quote, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/admin/Avatar";
import { btn } from "@/components/admin/buttons";
import { ConfirmDialog } from "@/components/admin/ConfirmDialog";
import { EmptyState } from "@/components/admin/EmptyState";
import { FormDialog } from "@/components/admin/FormDialog";
import { FormField, inputClass } from "@/components/admin/FormField";
import { PageHeader } from "@/components/admin/PageHeader";
import { ErrorState } from "@/components/admin/QueryState";
import { Chip } from "@/components/admin/StatusBadge";
import { surface } from "@/components/admin/styles";
import { Input } from "@/components/ui/input";
import { ApiError, api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

const KEY = ["admin", "website", "testimonials"];
const MAX_QUOTE = 400;

/** Admin → Website → Testimonials: the "What students say" section of the home page. */
export function TestimonialsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(undefined); // undefined closed · null new · object edit
  const [deleting, setDeleting] = useState(null);
  const query = useQuery({ queryKey: KEY, queryFn: async () => (await api.get("/admin/website/testimonials")).testimonials });
  const list = query.data ?? [];
  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: KEY });
    queryClient.invalidateQueries({ queryKey: ["testimonials"] }); // the public section
  };

  const patch = useMutation({
    mutationFn: ({ id, ...body }) => api.patch(`/admin/website/testimonials/${id}`, body),
    onSuccess: refresh,
    onError: (err) => toast.error(errorMessage(err)),
  });
  const reorder = useMutation({
    mutationFn: (ids) => api.post("/admin/website/testimonials/reorder", { ids }),
    onMutate: (ids) => {
      const prev = queryClient.getQueryData(KEY);
      queryClient.setQueryData(KEY, ids.map((id) => prev.find((t) => t.id === id)));
      return { prev };
    },
    onError: (err, _ids, ctx) => {
      queryClient.setQueryData(KEY, ctx.prev);
      toast.error(errorMessage(err));
    },
    onSettled: refresh,
  });
  const remove = useMutation({
    mutationFn: (id) => api.del(`/admin/website/testimonials/${id}`),
    onSuccess: () => {
      toast.success("Testimonial deleted");
      setDeleting(null);
      refresh();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const move = (index, step) => {
    const ids = list.map((t) => t.id);
    const to = index + step;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    reorder.mutate(ids);
  };
  const shown = list.filter((t) => t.published).length;

  return (
    <div data-testid="admin-testimonials">
      <PageHeader
        crumbs={[{ label: "Website" }, { label: "Testimonials" }]}
        title="Testimonials"
        description={`The "What students say" section on the home page. ${shown} of ${list.length} shown, in this order.`}
        actions={
          <>
            <a href="/#testimonials" target="_blank" rel="noreferrer" className={btn.secondary}>
              <ExternalLink /> View on website
            </a>
            <button type="button" className={btn.primary} onClick={() => setEditing(null)} data-testid="testimonial-new">
              <Plus /> Add testimonial
            </button>
          </>
        }
      />

      {query.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-60 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !list.length ? (
        <div className={surface}>
          <EmptyState
            icon={MessageSquareQuote}
            title="No testimonials yet"
            description="Add what students say about Cuspyd. The home page hides the section until at least one is shown."
            action={
              <button type="button" className={btn.primary} onClick={() => setEditing(null)}>
                <Plus /> Add testimonial
              </button>
            }
          />
        </div>
      ) : (
        <ol className="grid gap-4 md:grid-cols-2 xl:grid-cols-3" data-testid="testimonial-list">
          {list.map((t, index) => (
            <li key={t.id} className={cn(surface, "flex flex-col p-5 transition-opacity", !t.published && "opacity-60")} data-testid={`testimonial-${t.id}`}>
              <div className="flex items-start justify-between gap-2">
                <Quote className="size-7 fill-brand/10 text-brand" aria-hidden="true" />
                <div className="flex items-center gap-1.5">
                  {t.tag ? <Chip tone="blue">{t.tag}</Chip> : null}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={t.published}
                    onClick={() => patch.mutate({ id: t.id, published: !t.published })}
                    className={cn(
                      "inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-xs font-medium ring-1 ring-inset",
                      t.published ? "bg-emerald-50 text-emerald-700 ring-emerald-600/15 hover:bg-emerald-100" : "bg-white text-slate-500 ring-slate-300/60 hover:bg-slate-100",
                    )}
                    title={t.published ? "Shown on the website. Click to hide." : "Hidden. Click to show on the website."}
                    data-testid={`testimonial-${t.id}-published`}
                  >
                    <span className={cn("size-1.5 rounded-full", t.published ? "bg-emerald-500" : "bg-slate-300")} />
                    {t.published ? "Shown" : "Hidden"}
                  </button>
                </div>
              </div>
              <blockquote className="mt-3 line-clamp-5 flex-1 text-sm leading-relaxed text-slate-700">“{t.quote}”</blockquote>
              <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
                <PersonPhoto src={t.avatar} name={t.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{t.name}</p>
                  <p className="truncate text-xs text-slate-500">{t.detail || "—"}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between gap-1">
                <span className="flex">
                  <button type="button" className={btn.icon} disabled={index === 0 || reorder.isPending} onClick={() => move(index, -1)} aria-label="Move earlier" title="Move earlier">
                    <ArrowUp />
                  </button>
                  <button type="button" className={btn.icon} disabled={index === list.length - 1 || reorder.isPending} onClick={() => move(index, 1)} aria-label="Move later" title="Move later">
                    <ArrowDown />
                  </button>
                </span>
                <span className="flex gap-1">
                  <button type="button" className={btn.ghost} onClick={() => setEditing(t)} data-testid={`testimonial-${t.id}-edit`}>
                    <Pencil /> Edit
                  </button>
                  <button type="button" className={cn(btn.ghost, "hover:bg-rose-50 hover:text-rose-600")} onClick={() => setDeleting(t)} aria-label={`Delete testimonial from ${t.name}`}>
                    <Trash2 />
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ol>
      )}

      {editing !== undefined ? (
        <TestimonialEditor
          key={editing?.id ?? "new"}
          testimonial={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            refresh();
          }}
        />
      ) : null}
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name}'s testimonial?`}
        description="It disappears from the home page straight away. To keep it for later, hide it instead."
        confirmLabel="Delete"
        danger
        onConfirm={() => remove.mutate(deleting.id)}
      />
    </div>
  );
}

function PersonPhoto({ src, name, size = "md" }) {
  if (src) return <img src={src} alt="" className={cn("shrink-0 rounded-full object-cover ring-1 ring-slate-200", size === "lg" ? "size-20" : "size-10")} />;
  return <Avatar name={name || "?"} size={size === "lg" ? "lg" : "md"} className={size === "lg" ? "size-20 text-xl" : undefined} />;
}

/** Center-crop to a square and shrink to 512 px so uploads are small and consistent. */
async function squarePhoto(file) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const out = Math.min(512, side);
  const canvas = Object.assign(document.createElement("canvas"), { width: out, height: out });
  canvas.getContext("2d").drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
  const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.88));
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
}

function TestimonialEditor({ testimonial, onClose, onSaved }) {
  const isNew = !testimonial;
  const [form, setForm] = useState({
    quote: testimonial?.quote ?? "",
    name: testimonial?.name ?? "",
    detail: testimonial?.detail ?? "",
    tag: testimonial?.tag ?? "",
    published: testimonial?.published ?? true,
  });
  // Photo: keep / new upload / external link / none
  const [photo, setPhoto] = useState({ url: testimonial?.avatar ?? null, fileId: undefined, link: undefined });
  const [linkMode, setLinkMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const fileInput = useRef(null);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const upload = async (file) => {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setErrors((e) => ({ ...e, photo: "Use a JPG, PNG or WebP photo" }));
      return;
    }
    setUploading(true);
    setErrors((e) => ({ ...e, photo: undefined }));
    try {
      const small = await squarePhoto(file).catch(() => file);
      const res = await api.upload("/admin/website/images", small);
      setPhoto({ url: res.file.url, fileId: res.file.id, link: undefined });
      setLinkMode(false);
    } catch (err) {
      setErrors((e) => ({ ...e, photo: errorMessage(err) }));
    } finally {
      setUploading(false);
    }
  };

  const save = useMutation({
    mutationFn: () => {
      const body = { ...form };
      if (photo.fileId) body.avatarFileId = photo.fileId;
      else if (photo.link !== undefined) {
        body.avatarUrl = photo.link || null;
        body.avatarFileId = null;
      } else if (photo.url === null && testimonial?.avatar) {
        body.avatarFileId = null;
        body.avatarUrl = null;
      }
      return isNew ? api.post("/admin/website/testimonials", body) : api.patch(`/admin/website/testimonials/${testimonial.id}`, body);
    },
    onSuccess: () => {
      toast.success(isNew ? "Testimonial added" : "Testimonial saved");
      onSaved();
    },
    onError: (err) => {
      if (err instanceof ApiError && err.body.fields) {
        setErrors(Object.fromEntries(Object.entries(err.body.fields).map(([k, v]) => [k === "avatarUrl" ? "photo" : k, v[0]])));
      } else setFormError(errorMessage(err));
    },
  });

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={isNew ? "Add testimonial" : "Edit testimonial"}
      description="Shown in the “What students say” section of the home page."
      onSubmit={() => {
        const local = {};
        if (form.quote.trim().length < 10) local.quote = "Write at least a sentence";
        if (!form.name.trim()) local.name = "Name is required";
        setErrors(local);
        setFormError(null);
        if (!Object.keys(local).length) save.mutate();
      }}
      submitLabel={isNew ? "Add testimonial" : "Save changes"}
      busy={save.isPending || uploading}
      error={formError}
      wide
      testId="testimonial-editor"
    >
      <div className="grid gap-5 md:grid-cols-[1fr_15rem]">
        <div className="flex flex-col gap-4">
          {/* Photo */}
          <FormField label="Photo" error={errors.photo} hint="A clear, front-facing photo. We crop it to a square.">
            <div
              className="flex items-center gap-4 rounded-xl border border-dashed border-slate-300 p-3"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                upload(e.dataTransfer.files?.[0]);
              }}
            >
              <div className="relative">
                <PersonPhoto src={photo.link ?? photo.url} name={form.name} size="lg" />
                {uploading ? (
                  <span className="absolute inset-0 grid place-items-center rounded-full bg-white/70">
                    <LoaderCircle className="size-5 animate-spin text-brand" />
                  </span>
                ) : null}
              </div>
              <div className="flex flex-col items-start gap-1.5">
                <button type="button" className={btn.secondary} onClick={() => fileInput.current?.click()} disabled={uploading} data-testid="testimonial-photo-upload">
                  <ImagePlus /> {photo.url || photo.link ? "Replace photo" : "Upload photo"}
                </button>
                <span className="flex gap-1">
                  <button type="button" className={btn.ghost} onClick={() => setLinkMode((v) => !v)}>
                    <Link2 /> Use a link
                  </button>
                  {photo.url || photo.link ? (
                    <button type="button" className={cn(btn.ghost, "hover:text-rose-600")} onClick={() => setPhoto({ url: null, fileId: undefined, link: undefined })}>
                      <X /> Remove
                    </button>
                  ) : null}
                </span>
                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
              </div>
            </div>
            {linkMode ? (
              <Input
                className={cn(inputClass, "mt-2")}
                placeholder="https://… image link"
                defaultValue={photo.link ?? ""}
                onChange={(e) => setPhoto({ url: null, fileId: undefined, link: e.target.value.trim() })}
              />
            ) : null}
          </FormField>

          <FormField label="What they said" htmlFor="t-quote" error={errors.quote} hint={`${form.quote.length}/${MAX_QUOTE} characters — one or two sentences reads best.`}>
            <textarea
              id="t-quote"
              rows={4}
              maxLength={MAX_QUOTE}
              value={form.quote}
              onChange={(e) => set("quote", e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none hover:border-slate-300 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15 aria-invalid:border-rose-400"
              aria-invalid={Boolean(errors.quote)}
              data-testid="testimonial-quote"
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" htmlFor="t-name" error={errors.name}>
              <Input id="t-name" className={inputClass} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Dr. Riya Sen" aria-invalid={Boolean(errors.name)} data-testid="testimonial-name" />
            </FormField>
            <FormField label="Tag" htmlFor="t-tag" error={errors.tag} hint="Short label, e.g. NEET MDS">
              <Input id="t-tag" className={inputClass} value={form.tag} maxLength={40} onChange={(e) => set("tag", e.target.value)} placeholder="2nd year BDS" />
            </FormField>
          </div>
          <FormField label="Details" htmlFor="t-detail" error={errors.detail} hint="Rank, year or college, e.g. NEET MDS AIR 24 · GDC Mumbai">
            <Input id="t-detail" className={inputClass} value={form.detail} maxLength={120} onChange={(e) => set("detail", e.target.value)} placeholder="2nd year BDS · MAIDS Delhi" />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input type="checkbox" className="size-4 accent-[#197CD6]" checked={form.published} onChange={(e) => set("published", e.target.checked)} data-testid="testimonial-published" />
            Show on the website
          </label>
        </div>

        {/* Live preview, styled like the home page card */}
        <div>
          <p className="mb-2 text-xs font-medium text-slate-500">Preview</p>
          <figure className="flex flex-col rounded-[1.5rem] border border-blue-100 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <Quote className="size-7 fill-pop/15 text-pop" aria-hidden="true" />
              {form.tag ? <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-bold tracking-wide text-brand uppercase">{form.tag}</span> : null}
            </div>
            <blockquote className="mt-3 text-sm leading-relaxed text-slate-700">“{form.quote || "Their words appear here."}”</blockquote>
            <figcaption className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-3">
              <PersonPhoto src={photo.link ?? photo.url} name={form.name} />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-ink">{form.name || "Name"}</p>
                <p className="truncate text-xs text-slate-500">{form.detail || "Details"}</p>
              </div>
            </figcaption>
          </figure>
        </div>
      </div>
    </FormDialog>
  );
}
