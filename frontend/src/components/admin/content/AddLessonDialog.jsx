import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiError, api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";
import { FileSummary, PdfDropzone } from "./PdfUpload";
import { FieldError, LESSON_TYPES, PrimaryButton, SecondaryButton, TypeIcon } from "./shared";

export const guessProvider = (url) =>
  /youtu\.?be/.test(url) ? "youtube" : /vimeo\.com/.test(url) ? "vimeo" : /mediadelivery\.net|b-cdn\.net/.test(url) ? "bunny" : "url";

/** Create a lesson in `chapter`, then open its editor. Notes need a PDF and videos a URL up front. */
export function AddLessonDialog({ chapter, onOpenChange }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [type, setType] = useState("video");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState(null);
  const [errors, setErrors] = useState({});

  const create = useMutation({
    mutationFn: () => {
      const data =
        type === "video" ? { provider: guessProvider(url), url } : type === "notes" ? { fileId: file.id } : type === "test" ? { durationMin: 30, negativeMarks: 0 } : {};
      return api.post("/admin/content/lessons", { chapterId: chapter.id, type, title: title.trim(), data, published: false });
    },
    onSuccess: ({ lesson }) => {
      queryClient.invalidateQueries({ queryKey: ["admin-content"] });
      toast.success("Lesson created as a draft");
      onOpenChange(false);
      navigate(`/admin/content/lessons/${lesson.id}`);
    },
    onError: (err) => {
      const f = err instanceof ApiError ? err.body.fields : null;
      setErrors(f ? { title: f.title?.[0], url: f.url?.[0], form: f.fileId?.[0] } : { form: errorMessage(err) });
    },
  });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl p-5 sm:max-w-xl sm:p-6" data-testid="add-lesson-dialog">
        <DialogHeader>
          <DialogTitle className="font-heading text-xl font-semibold text-ink">Add lesson</DialogTitle>
          <DialogDescription className="text-slate-600">
            To <b className="text-ink">{chapter.title}</b>. New lessons start as drafts — publish them from the editor when ready.
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            const next = {};
            if (!title.trim()) next.title = "Give the lesson a title";
            if (type === "video" && !/^https?:\/\/\S+$/.test(url)) next.url = "Paste the video's URL";
            if (type === "notes" && !file) next.form = "Upload the PDF first";
            setErrors(next);
            if (!Object.keys(next).length) create.mutate();
          }}
        >
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Type</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {LESSON_TYPES.map((t) => (
                <button
                  key={t.value}
                  type="button"
                  aria-pressed={type === t.value}
                  onClick={() => setType(t.value)}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition",
                    type === t.value ? "border-brand bg-coral-soft" : "border-slate-200 hover:border-brand/50",
                  )}
                  data-testid={`lesson-type-${t.value}`}
                >
                  <TypeIcon type={t.value} />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold text-ink">{t.label}</span>
                    <span className="block text-[11px] leading-snug text-slate-500">{t.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
          <div className="flex flex-col gap-2">
            <Label htmlFor="lesson-title">Title</Label>
            <Input
              id="lesson-title"
              value={title}
              className="h-9 rounded-lg"
              aria-invalid={Boolean(errors.title)}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="lesson-title-input"
            />
            <FieldError>{errors.title}</FieldError>
          </div>
          {type === "video" ? (
            <div className="flex flex-col gap-2">
              <Label htmlFor="lesson-video-url">Video URL</Label>
              <Input
                id="lesson-video-url"
                value={url}
                placeholder="MP4/HLS link, or a YouTube, Vimeo or Bunny Stream link"
                className="h-9 rounded-lg"
                aria-invalid={Boolean(errors.url)}
                onChange={(e) => setUrl(e.target.value.trim())}
                data-testid="lesson-video-url"
              />
              <FieldError>{errors.url}</FieldError>
            </div>
          ) : null}
          {type === "notes" ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">PDF</span>
              {file ? (
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <FileSummary file={file} />
                  </div>
                  <SecondaryButton type="button" className="h-9" onClick={() => setFile(null)}>
                    Replace
                  </SecondaryButton>
                </div>
              ) : (
                <PdfDropzone
                  compact
                  testid="lesson-pdf-dropzone"
                  onUploaded={(f) => {
                    setFile(f);
                    if (!title.trim()) setTitle(f.originalName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " "));
                  }}
                />
              )}
            </div>
          ) : null}
          <FieldError>{errors.form}</FieldError>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <SecondaryButton type="button" onClick={() => onOpenChange(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" busy={create.isPending} disabled={create.isPending} data-testid="lesson-create">
              Create &amp; open editor
            </PrimaryButton>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
