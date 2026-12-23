import { z } from "zod";

/**
 * Editable website sections (Admin → Website → Content). Each section is a set
 * of typed fields; the same definitions validate saves on the server and build
 * the admin form. The website keeps its built-in defaults for anything not
 * saved yet, so nothing changes until an admin edits a section.
 *
 * Field types:
 *   text | textarea      { max }
 *   url                  https:// link, a site path (/signup, #pricing) or mailto:/tel:
 *   image                uploaded image (/api/media/…) or https:// link
 *   number               { min, max }
 *   select               { options: [{ value, label }] }
 *   icon                 one of ICONS
 *   strings              list of short texts { maxItems, max }
 *   list                 list of objects { fields, maxItems, itemLabel }
 */

export const ICONS = [
  "ListChecks", "RotateCcwClock", "Timer", "Trophy", "Boxes", "Palette", "Brain", "TrendingUp",
  "ClipboardList", "GraduationCap", "Stethoscope", "Coffee", "BookOpen", "Sparkles", "Target", "Video",
  "FileText", "Layers", "HeartPulse", "Microscope", "Lightbulb", "Rocket", "Award", "Users",
];

const GRADIENTS = [
  { value: "from-brand to-navy", label: "Blue → navy" },
  { value: "from-glow to-brand", label: "Sky → blue" },
  { value: "from-pop to-brand", label: "Bright blue → blue" },
  { value: "from-brand-bright to-navy", label: "Light blue → navy" },
  { value: "from-glow to-navy", label: "Sky → navy" },
  { value: "from-glow to-pop", label: "Sky → bright blue" },
];

/** Optional "overline / title / accent / sub" block shared by most sections. */
const heading = (label = "Section heading") => ({
  name: "heading",
  type: "group",
  label,
  fields: [
    { name: "overline", type: "text", label: "Small label above", max: 40 },
    { name: "title", type: "text", label: "Title", max: 80 },
    { name: "accent", type: "text", label: "Highlighted words (blue, after the title)", max: 60 },
    { name: "sub", type: "textarea", label: "Subtitle", max: 300 },
  ],
});

export const SITE_SECTIONS = [
  {
    key: "hero",
    label: "Hero (top of the page)",
    description: "The first thing visitors see: headline, buttons, student count and the three headline numbers.",
    fields: [
      { name: "badge", type: "text", label: "Badge text", max: 60 },
      { name: "headline", type: "text", label: "Headline", max: 80 },
      { name: "headlineAccent", type: "text", label: "Headline, highlighted part", max: 40 },
      { name: "subtitle", type: "textarea", label: "Subtitle", max: 300 },
      { name: "primaryCta", type: "text", label: "Main button", max: 30 },
      { name: "secondaryCta", type: "text", label: "Second button", max: 30 },
      { name: "studentCount", type: "text", label: "Student count (also in the header)", max: 20, hint: "e.g. 45,000+" },
      { name: "studentLabel", type: "text", label: "Student count label", max: 40 },
      { name: "avatars", type: "images", label: "Student photos next to the count", maxItems: 6 },
      {
        name: "stats",
        type: "list",
        label: "Headline numbers",
        itemLabel: "number",
        maxItems: 4,
        fields: [
          { name: "value", type: "text", label: "Value", max: 10, hint: "e.g. 4.9" },
          { name: "suffix", type: "text", label: "Suffix", max: 6, hint: "e.g. /5, %, +" },
          { name: "label", type: "text", label: "Label", max: 60 },
        ],
      },
    ],
  },
  {
    key: "bdsYears",
    label: "BDS year plans",
    description: "The year cards and their subjects.",
    fields: [
      heading(),
      { name: "formats", type: "strings", label: "What each year includes (chips)", maxItems: 8, max: 20 },
      {
        name: "years",
        type: "list",
        label: "Year cards",
        itemLabel: "year",
        maxItems: 6,
        fields: [
          { name: "year", type: "text", label: "Small label", max: 20, hint: "e.g. Year 1" },
          { name: "title", type: "text", label: "Title", max: 40 },
          { name: "subjects", type: "strings", label: "Subjects", maxItems: 12, max: 80 },
        ],
      },
      { name: "footnote", type: "text", label: "Note under the cards", max: 200 },
    ],
  },
  {
    key: "neetMds",
    label: "NEET MDS features",
    description: "The feature grid for the PG entrance track.",
    fields: [
      heading(),
      {
        name: "features",
        type: "list",
        label: "Features",
        itemLabel: "feature",
        maxItems: 12,
        fields: [
          { name: "icon", type: "icon", label: "Icon" },
          { name: "title", type: "text", label: "Title", max: 50 },
          { name: "desc", type: "textarea", label: "Description", max: 140 },
        ],
      },
    ],
  },
  {
    key: "savings",
    label: "Savings calculator",
    description: "What separate apps cost per year compared with one Cuspyd plan.",
    fields: [
      heading(),
      { name: "proAnnualPrice", type: "number", label: "Cuspyd plan price per year (₹)", min: 0, max: 1_000_000 },
      { name: "planName", type: "text", label: "Plan name shown", max: 60 },
      {
        name: "costs",
        type: "list",
        label: "Separate purchases",
        itemLabel: "purchase",
        maxItems: 8,
        fields: [
          { name: "label", type: "text", label: "What", max: 60 },
          { name: "perYear", type: "number", label: "Cost per year (₹)", min: 0, max: 1_000_000 },
        ],
      },
      { name: "footnote", type: "textarea", label: "Small print", max: 300 },
    ],
  },
  {
    key: "timeSaved",
    label: "Time saved",
    description: "The weekly hours comparison.",
    fields: [
      heading(),
      {
        name: "tasks",
        type: "list",
        label: "Weekly tasks",
        itemLabel: "task",
        maxItems: 8,
        fields: [
          { name: "task", type: "text", label: "Task", max: 60 },
          { name: "without", type: "number", label: "Hours without Cuspyd", min: 0, max: 80 },
          { name: "withC", type: "number", label: "Hours with Cuspyd", min: 0, max: 80 },
          { name: "withoutNote", type: "text", label: "Without — note", max: 80 },
          { name: "withNote", type: "text", label: "With — note", max: 80 },
        ],
      },
      { name: "footnote", type: "text", label: "Small print", max: 200 },
    ],
  },
  {
    key: "blog",
    label: "Blog cards",
    description: "Articles shown on the home page. Add a link to open a real article.",
    fields: [
      heading(),
      {
        name: "posts",
        type: "list",
        label: "Articles",
        itemLabel: "article",
        maxItems: 9,
        fields: [
          { name: "category", type: "text", label: "Category", max: 30 },
          { name: "icon", type: "icon", label: "Icon" },
          { name: "gradient", type: "select", label: "Cover colour", options: GRADIENTS },
          { name: "title", type: "text", label: "Title", max: 100 },
          { name: "excerpt", type: "textarea", label: "Summary", max: 200 },
          { name: "url", type: "url", label: "Article link (optional)" },
        ],
      },
    ],
  },
  {
    key: "appDownload",
    label: "App download & QR code",
    description: "Store links and the QR code. The QR code is generated from the link you set, or upload your own image.",
    fields: [
      heading(),
      { name: "title", type: "text", label: "Card title", max: 100 },
      { name: "text", type: "textarea", label: "Card text", max: 300 },
      { name: "appStoreUrl", type: "url", label: "App Store link" },
      { name: "playStoreUrl", type: "url", label: "Google Play link" },
      { name: "qrUrl", type: "url", label: "QR code opens this link", hint: "Usually a smart link that picks the right store." },
      { name: "qrImage", type: "image", label: "Custom QR image (optional)", hint: "Leave empty to generate the QR code from the link above." },
      { name: "qrCaption", type: "text", label: "Text under the QR code", max: 40 },
    ],
  },
  {
    key: "handsOn",
    label: "Hands-on program",
    description: "Steps, what's included and the photos.",
    fields: [
      heading(),
      {
        name: "steps",
        type: "list",
        label: "Steps",
        itemLabel: "step",
        maxItems: 6,
        fields: [
          { name: "title", type: "text", label: "Title", max: 40 },
          { name: "desc", type: "text", label: "Description", max: 100 },
        ],
      },
      { name: "includes", type: "strings", label: "What's included (chips)", maxItems: 10, max: 40 },
      { name: "ctaLabel", type: "text", label: "Button", max: 30 },
      { name: "note", type: "text", label: "Small print", max: 200 },
      { name: "mainImage", type: "image", label: "Main photo" },
      { name: "sideImage", type: "image", label: "Small photo" },
      { name: "badge", type: "text", label: "Floating badge", max: 40 },
    ],
  },
  {
    key: "footer",
    label: "Footer & social links",
    description: "About text, link columns, social profiles and the newsletter box.",
    fields: [
      { name: "about", type: "textarea", label: "About text", max: 240 },
      { name: "instagram", type: "url", label: "Instagram link" },
      { name: "youtube", type: "url", label: "YouTube link" },
      { name: "x", type: "url", label: "X (Twitter) link" },
      {
        name: "columns",
        type: "list",
        label: "Link columns",
        itemLabel: "column",
        maxItems: 4,
        fields: [
          { name: "heading", type: "text", label: "Heading", max: 30 },
          {
            name: "links",
            type: "list",
            label: "Links",
            itemLabel: "link",
            maxItems: 8,
            fields: [
              { name: "label", type: "text", label: "Label", max: 40 },
              { name: "href", type: "url", label: "Link" },
            ],
          },
        ],
      },
      { name: "newsletterTitle", type: "text", label: "Newsletter title", max: 40 },
      { name: "newsletterText", type: "text", label: "Newsletter text", max: 120 },
      { name: "legal", type: "text", label: "Copyright line", max: 120 },
    ],
  },
];

export const SECTION_KEYS = SITE_SECTIONS.map((s) => s.key);
export const sectionByKey = (key) => SITE_SECTIONS.find((s) => s.key === key);

// ------------------------------------------------------------- validation

const SAFE_LINK = /^(https:\/\/[^\s]+|\/[^\s/\\][^\s\\]*|\/|#[\w-]*|mailto:[^\s]+|tel:\+?[\d\s()-]+)$/i;
const IMAGE = /^(https:\/\/[^\s]+|\/api\/media\/[0-9a-f-]{36})$/i;

function fieldSchema(field) {
  const optionalText = (max) => z.string().trim().max(max ?? 500).optional();
  switch (field.type) {
    case "text":
    case "textarea":
      return optionalText(field.max);
    case "url":
      return z
        .string()
        .trim()
        .max(500)
        .refine((v) => v === "" || SAFE_LINK.test(v), "Use https://…, a site path like /signup or #pricing, mailto: or tel:")
        .optional();
    case "image":
      return z
        .string()
        .trim()
        .max(500)
        .refine((v) => v === "" || IMAGE.test(v), "Upload an image or use an https:// link")
        .optional();
    case "images":
      return z.array(z.string().trim().max(500).refine((v) => IMAGE.test(v), "Upload an image or use an https:// link")).max(field.maxItems ?? 10).optional();
    case "number":
      return z.number().min(field.min ?? 0).max(field.max ?? 1e9).optional();
    case "select":
      return z.enum(field.options.map((o) => o.value)).optional();
    case "icon":
      return z.enum(ICONS).optional();
    case "strings":
      return z.array(z.string().trim().min(1).max(field.max ?? 100)).max(field.maxItems ?? 20).optional();
    case "group":
      return objectSchema(field.fields).optional();
    case "list":
      return z.array(objectSchema(field.fields)).max(field.maxItems ?? 20).optional();
    default:
      throw new Error(`Unknown field type ${field.type}`);
  }
}

const objectSchema = (fields) => z.object(Object.fromEntries(fields.map((f) => [f.name, fieldSchema(f)]))).strict();

const SCHEMAS = Object.fromEntries(SITE_SECTIONS.map((s) => [s.key, objectSchema(s.fields)]));
export const sectionSchema = (key) => SCHEMAS[key];

/** Every uploaded image a saved section points at (so replaced uploads can be cleaned up). */
export function mediaIdsIn(value) {
  const ids = new Set();
  JSON.stringify(value ?? null).replace(/\/api\/media\/([0-9a-f-]{36})/gi, (_, id) => ids.add(id.toLowerCase()));
  return ids;
}
