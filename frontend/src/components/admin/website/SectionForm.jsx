import { ArrowDown, ArrowUp, ChevronDown, Copy, ImagePlus, Link2, LoaderCircle, Plus, Sparkles, Trash2, X } from "lucide-react";
import { SITE_ICONS as ICON_MAP } from "@/components/SiteIcon";
import { useRef, useState } from "react";
import { FilterPopover, PopoverClose } from "@/components/admin/filters/Popover";
import { btn } from "@/components/admin/buttons";
import { inputClass } from "@/components/admin/FormField";
import { Input } from "@/components/ui/input";
import { api, errorMessage } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Form generated from a website section definition (backend/src/lib/siteSections.js).
 * Props: fields, value (object), onChange(nextValue), icons (allowed icon names), errors ({ field: msg }).
 */
export function SectionForm({ fields, value, onChange, icons, errors = {} }) {
  return (
    <div className="flex flex-col gap-5">
      {fields.map((field) => (
        <Field
          key={field.name}
          field={field}
          value={value?.[field.name]}
          onChange={(v) => onChange({ ...value, [field.name]: v })}
          icons={icons}
          error={errors[field.name]}
        />
      ))}
    </div>
  );
}

const textareaClass =
  "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-[0_1px_2px_rgba(15,23,42,0.04)] outline-none hover:border-slate-300 focus-visible:border-brand focus-visible:ring-3 focus-visible:ring-brand/15";

function Label({ field, count, max }) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <span className="text-[13px] font-medium text-slate-700">{field.label}</span>
      {max ? <span className={cn("text-[11px] tabular-nums", count > max ? "text-rose-600" : "text-slate-400")}>{count}/{max}</span> : null}
    </div>
  );
}

function Help({ field, error }) {
  if (error) return <p className="mt-1 text-xs font-medium text-rose-600">{Array.isArray(error) ? error[0] : error}</p>;
  if (field.hint) return <p className="mt-1 text-xs text-slate-500">{field.hint}</p>;
  return null;
}

function Field({ field, value, onChange, icons, error }) {
  switch (field.type) {
    case "text":
    case "url":
      return (
        <div>
          <Label field={field} count={(value ?? "").length} max={field.type === "text" ? field.max : null} />
          <Input
            className={inputClass}
            value={value ?? ""}
            maxLength={field.max ?? 500}
            placeholder={field.type === "url" ? "https://…  or  /signup  or  #pricing" : undefined}
            onChange={(e) => onChange(e.target.value)}
            aria-invalid={Boolean(error)}
          />
          <Help field={field} error={error} />
        </div>
      );
    case "textarea":
      return (
        <div>
          <Label field={field} count={(value ?? "").length} max={field.max} />
          <textarea rows={3} className={textareaClass} value={value ?? ""} maxLength={field.max} onChange={(e) => onChange(e.target.value)} aria-invalid={Boolean(error)} />
          <Help field={field} error={error} />
        </div>
      );
    case "number":
      return (
        <div>
          <Label field={field} />
          <Input
            type="number"
            className={cn(inputClass, "w-44 tabular-nums")}
            value={value ?? ""}
            min={field.min}
            max={field.max}
            step="any"
            onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
            aria-invalid={Boolean(error)}
          />
          <Help field={field} error={error} />
        </div>
      );
    case "select":
      return (
        <div>
          <Label field={field} />
          <select className={cn(inputClass, "w-full border px-3")} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)}>
            <option value="">Default</option>
            {field.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <Help field={field} error={error} />
        </div>
      );
    case "icon":
      return (
        <div>
          <Label field={field} />
          <IconPicker value={value} icons={icons} onChange={onChange} />
          <Help field={field} error={error} />
        </div>
      );
    case "image":
      return (
        <div>
          <Label field={field} />
          <ImageField value={value} onChange={onChange} />
          <Help field={field} error={error} />
        </div>
      );
    case "images":
      return (
        <div>
          <Label field={field} />
          <ImagesField value={value ?? []} max={field.maxItems} onChange={onChange} />
          <Help field={field} error={error} />
        </div>
      );
    case "strings":
      return (
        <div>
          <Label field={field} />
          <StringsField value={value ?? []} field={field} onChange={onChange} />
          <Help field={field} error={error} />
        </div>
      );
    case "group":
      return (
        <fieldset className="rounded-xl border border-slate-200 bg-slate-50/50 p-4">
          <legend className="px-1 text-[13px] font-semibold text-ink">{field.label}</legend>
          <SectionForm fields={field.fields} value={value ?? {}} onChange={onChange} icons={icons} />
          <Help field={field} error={error} />
        </fieldset>
      );
    case "list":
      return <ListField field={field} value={value ?? []} onChange={onChange} icons={icons} error={error} />;
    default:
      return null;
  }
}

// ------------------------------------------------------------- lists

/** Repeatable items (cards, features, posts…): add, remove, reorder, duplicate, collapse. */
function ListField({ field, value, onChange, icons, error }) {
  const [open, setOpen] = useState(() => new Set(value.length <= 3 ? value.map((_, i) => i) : []));
  const titleOf = (item, i) => {
    const first = field.fields.find((f) => (f.type === "text" || f.type === "textarea") && item?.[f.name]);
    return first ? item[first.name] : `${field.itemLabel ?? "Item"} ${i + 1}`;
  };
  const move = (i, step) => {
    const next = [...value];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    onChange(next);
    setOpen(new Set());
  };
  const full = field.maxItems && value.length >= field.maxItems;

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className="text-[13px] font-medium text-slate-700">{field.label}</span>
        <span className="text-[11px] text-slate-400 tabular-nums">
          {value.length}
          {field.maxItems ? ` / ${field.maxItems}` : ""}
        </span>
      </div>
      <ol className="flex flex-col gap-2">
        {value.map((item, i) => {
          const isOpen = open.has(i);
          return (
            <li key={i} className="rounded-xl border border-slate-200 bg-white">
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 text-left hover:bg-slate-50"
                  onClick={() => setOpen((s) => (s.has(i) ? new Set([...s].filter((x) => x !== i)) : new Set([...s, i])))}
                  aria-expanded={isOpen}
                >
                  <ChevronDown className={cn("size-4 shrink-0 text-slate-400 transition-transform", !isOpen && "-rotate-90")} />
                  <span className="w-5 shrink-0 text-xs text-slate-400 tabular-nums">{i + 1}</span>
                  <span className="truncate text-sm font-medium text-ink">{titleOf(item, i)}</span>
                </button>
                <button type="button" className={btn.icon} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up" title="Move up">
                  <ArrowUp />
                </button>
                <button type="button" className={btn.icon} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Move down" title="Move down">
                  <ArrowDown />
                </button>
                <button type="button" className={btn.icon} disabled={full} onClick={() => onChange([...value.slice(0, i + 1), structuredClone(item), ...value.slice(i + 1)])} aria-label="Duplicate" title="Duplicate">
                  <Copy />
                </button>
                <button
                  type="button"
                  className={cn(btn.icon, "hover:bg-rose-50 hover:text-rose-600")}
                  onClick={() => {
                    onChange(value.filter((_, j) => j !== i));
                    setOpen(new Set());
                  }}
                  aria-label="Remove"
                  title="Remove"
                >
                  <Trash2 />
                </button>
              </div>
              {isOpen ? (
                <div className="border-t border-slate-100 p-4">
                  <SectionForm fields={field.fields} value={item ?? {}} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} icons={icons} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className={cn(btn.ghost, "mt-2 text-brand hover:bg-blue-50 hover:text-brand")}
        disabled={full}
        onClick={() => {
          onChange([...value, {}]);
          setOpen((s) => new Set([...s, value.length]));
        }}
      >
        <Plus /> Add {field.itemLabel ?? "item"}
      </button>
      {error ? <p className="mt-1 text-xs font-medium text-rose-600">{Array.isArray(error) ? error[0] : error}</p> : null}
    </div>
  );
}

/** Short texts as removable chips; type and press Enter to add. */
function StringsField({ value, field, onChange }) {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v || value.length >= (field.maxItems ?? 20)) return;
    onChange([...value, v.slice(0, field.max ?? 100)]);
    setDraft("");
  };
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2 focus-within:border-brand focus-within:ring-3 focus-within:ring-brand/15">
      <ul className="flex flex-wrap gap-1.5">
        {value.map((s, i) => (
          <li key={`${s}-${i}`} className="inline-flex items-center gap-1 rounded-md bg-slate-100 py-1 pr-1 pl-2 text-xs font-medium text-slate-700">
            {s}
            <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} className="grid size-4 place-items-center rounded text-slate-400 hover:bg-slate-200 hover:text-slate-700" aria-label={`Remove ${s}`}>
              <X className="size-3" />
            </button>
          </li>
        ))}
        <li className="min-w-40 flex-1">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              } else if (e.key === "Backspace" && !draft && value.length) onChange(value.slice(0, -1));
            }}
            onBlur={add}
            placeholder={value.length >= (field.maxItems ?? 20) ? "Limit reached" : "Type and press Enter"}
            className="h-7 w-full bg-transparent px-1 text-sm outline-none placeholder:text-slate-400"
            maxLength={field.max ?? 100}
          />
        </li>
      </ul>
    </div>
  );
}

// ------------------------------------------------------------- icons & images

function IconPicker({ value, icons, onChange }) {
  const Current = ICON_MAP[value] ?? Sparkles;
  return (
    <FilterPopover
      triggerClassName={cn(btn.secondary, "w-full justify-start")}
      trigger={
        <>
          <Current className="text-brand" /> {value || "Choose an icon"} <ChevronDown className="ml-auto text-slate-400" />
        </>
      }
      className="w-72 p-2"
    >
      <div className="grid grid-cols-6 gap-1">
        {icons.map((name) => {
          const Icon = ICON_MAP[name] ?? Sparkles;
          return (
            <PopoverClose
              key={name}
              onClick={() => onChange(name)}
              title={name}
              className={cn("grid size-10 place-items-center rounded-lg hover:bg-slate-100", value === name && "bg-blue-50 text-brand ring-1 ring-brand/30")}
            >
              <Icon className="size-5" />
            </PopoverClose>
          );
        })}
      </div>
    </FilterPopover>
  );
}

async function uploadImage(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use a JPG, PNG or WebP image");
  if (file.size > 5 * 1024 * 1024) throw new Error("Images can be up to 5 MB");
  const res = await api.upload("/admin/website/images", file);
  return res.file.url;
}

function ImageField({ value, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [linkMode, setLinkMode] = useState(false);
  const pick = async (file) => {
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      onChange(await uploadImage(file));
      setLinkMode(false);
    } catch (e) {
      setErr(e instanceof Error && !e.status ? e.message : errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <div
        className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 p-3"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
      >
        <div className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-lg bg-slate-100">
          {value ? <img src={value} alt="" className="size-full object-cover" /> : <ImagePlus className="size-6 text-slate-400" />}
          {busy ? (
            <span className="absolute inset-0 grid place-items-center bg-white/70">
              <LoaderCircle className="size-5 animate-spin text-brand" />
            </span>
          ) : null}
        </div>
        <div className="flex flex-col items-start gap-1">
          <button type="button" className={btn.secondary} onClick={() => input.current?.click()} disabled={busy}>
            <ImagePlus /> {value ? "Replace" : "Upload image"}
          </button>
          <span className="flex">
            <button type="button" className={btn.ghost} onClick={() => setLinkMode((v) => !v)}>
              <Link2 /> Use a link
            </button>
            {value ? (
              <button type="button" className={cn(btn.ghost, "hover:text-rose-600")} onClick={() => onChange("")}>
                <X /> Remove
              </button>
            ) : null}
          </span>
          <span className="text-[11px] text-slate-400">JPG, PNG or WebP, up to 5 MB. You can drop a file here.</span>
        </div>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      </div>
      {linkMode ? <Input className={cn(inputClass, "mt-2")} placeholder="https://… image link" defaultValue={value?.startsWith("https://") ? value : ""} onChange={(e) => onChange(e.target.value.trim())} /> : null}
      {err ? <p className="mt-1 text-xs font-medium text-rose-600">{err}</p> : null}
    </div>
  );
}

function ImagesField({ value, max = 10, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {value.map((src, i) => (
          <div key={`${src}-${i}`} className="group relative size-14 overflow-hidden rounded-full ring-2 ring-white shadow">
            <img src={src} alt="" className="size-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(value.filter((_, j) => j !== i))}
              className="absolute inset-0 grid place-items-center bg-slate-900/50 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              aria-label="Remove image"
            >
              <X className="size-4" />
            </button>
          </div>
        ))}
        {value.length < max ? (
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="grid size-14 place-items-center rounded-full border-2 border-dashed border-slate-300 text-slate-400 hover:border-brand hover:text-brand" aria-label="Add image">
            {busy ? <LoaderCircle className="size-5 animate-spin" /> : <Plus className="size-5" />}
          </button>
        ) : null}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          setErr(null);
          try {
            onChange([...value, await uploadImage(file)]);
          } catch (ex) {
            setErr(ex instanceof Error && !ex.status ? ex.message : errorMessage(ex));
          } finally {
            setBusy(false);
          }
        }}
      />
      {err ? <p className="mt-1 text-xs font-medium text-rose-600">{err}</p> : null}
    </div>
  );
}
