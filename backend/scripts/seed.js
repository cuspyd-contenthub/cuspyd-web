// Seeds plans, the five courses and sample lessons so a fresh install works end to end.
// Safe to run twice: it does nothing if courses already exist. Use --force to add anyway.
import fs from "node:fs";
import path from "node:path";
import { count } from "drizzle-orm";
import { config } from "../src/config.js";
import { createDb } from "../src/db/client.js";
import { runMigrations } from "../src/db/migrate.js";
import { chapters, courses, files, flashcards, lessons, plans, questions, subjects } from "../src/db/schema.js";
import { createLocalStorage } from "../src/lib/storage.js";
import { SETTING_DEFAULTS, putSetting } from "../src/services/settings.js";
import { ensureSystemRoles } from "../src/services/roles.js";

const ALL_TYPES = ["video", "notes", "mcq_set", "flashcards", "test"];
// A short public-domain clip (MDN sample media) stands in for real lectures.
const SAMPLE_VIDEO = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

const PLANS = [
  {
    slug: "bds-foundation",
    name: "BDS Foundation",
    blurb: "One BDS year, done properly.",
    bdsCoverage: "own_year",
    coversMds: false,
    unlocks: ["video", "notes", "mcq_set", "flashcards", "test"],
    features: [
      "That year's full syllabus as 3D video lectures",
      "Structured, colour-coded notes",
      "Topic-wise MCQs & flashcards",
      "Year-wise tests with explanations",
    ],
    priceMonthly: 59900,
    priceAnnual: 449900,
    popular: false,
    sort: 0,
  },
  {
    slug: "bds-all-access-pro",
    name: "BDS All-Access Pro",
    blurb: "All four years in one plan.",
    bdsCoverage: "all",
    coversMds: false,
    unlocks: ALL_TYPES,
    features: [
      "All 4 BDS years, every subject",
      "12,000+ MCQs & NExT-pattern QBank",
      "3D anatomical animations",
      "Spaced-repetition flashcards",
      "OSCE & clinical guides",
    ],
    priceMonthly: 89900,
    priceAnnual: 699900,
    popular: true,
    sort: 1,
  },
  {
    slug: "neet-mds-next-elite",
    name: "NEET MDS & NExT Elite",
    blurb: "For the PG entrance run.",
    bdsCoverage: "all",
    coversMds: true,
    unlocks: ALL_TYPES,
    features: [
      "Everything in All-Access Pro",
      "NEET MDS grand mocks & PYQs",
      "Weakness diagnostics & score tracking",
      "Faculty mentorship webinars",
    ],
    priceMonthly: 129900,
    priceAnnual: 999900,
    popular: false,
    sort: 2,
  },
];

// ------------------------------------------------------------------ question bank
const q = (stem, options, answerIndex, explanation) => ({ stem, options, answerIndex, explanation });

const Q = {
  gamma2: q(
    "High-copper amalgam is preferred mainly because it eliminates which phase?",
    ["Gamma-1 (Ag-Hg)", "Gamma-2 (Sn-Hg)", "Epsilon (Cu-Sn)", "Eta (Cu6Sn5)"],
    1,
    "Gamma-2 is the weak, corrosion-prone tin–mercury phase. High-copper alloys eliminate it, improving strength, corrosion resistance and creep.",
  ),
  gic: q(
    "Which dental cement bonds chemically to tooth structure and releases fluoride?",
    ["Zinc phosphate", "Zinc oxide eugenol", "Glass ionomer cement (GIC)", "Zinc polycarboxylate"],
    2,
    "GIC's polyacrylate chains bond chemically to calcium in enamel and dentine, and the glass phase releases fluoride over the restoration's life.",
  ),
  znpReaction: q(
    "The setting reaction of zinc phosphate cement is best described as:",
    ["An exothermic acid–base reaction", "An endothermic precipitation", "Free-radical polymerisation", "A condensation reaction releasing alcohol"],
    0,
    "Zinc oxide reacts with phosphoric acid in an exothermic acid–base reaction. Mixing small increments over a large area of a cool slab dissipates the heat and extends working time.",
  ),
  znpSlab: q(
    "Working time of zinc phosphate cement is increased by:",
    ["Adding the powder in one large portion", "Mixing on a cooled glass slab", "Mixing on a warm slab", "Increasing the powder–liquid ratio quickly"],
    1,
    "A cool slab slows the exothermic reaction, so more powder can be incorporated and the mix stays workable for longer.",
  ),
  zoe: q(
    "Which luting/base material has a soothing (obtundent) effect on the pulp?",
    ["Zinc phosphate", "Zinc oxide eugenol", "Silicate cement", "Resin cement"],
    1,
    "Eugenol has a sedative, obtundent effect on the pulp, which is why ZOE is used as a temporary filling and sedative base.",
  ),
  polycarb: q(
    "The first dental cement developed with the ability to bond chemically to tooth structure was:",
    ["Zinc polycarboxylate", "Zinc phosphate", "Silicate cement", "Calcium hydroxide"],
    0,
    "Zinc polycarboxylate (Smith, 1968) was the first adhesive cement: its polyacrylic acid chelates calcium in the tooth.",
  ),
  creep: q(
    "Creep in conventional (low-copper) amalgam is mainly due to the:",
    ["Gamma phase (Ag3Sn)", "Gamma-1 phase (Ag2Hg3)", "Gamma-2 phase (Sn7-8Hg)", "Eta phase (Cu6Sn5)"],
    2,
    "The gamma-2 phase is the weakest and most creep-prone phase. Removing it in high-copper alloys greatly reduces creep and marginal breakdown.",
  ),
  delayedExpansion: q(
    "Delayed expansion of a zinc-containing amalgam is caused by contamination with:",
    ["Moisture during condensation", "Excess mercury", "Copper", "Tin oxide"],
    0,
    "Zinc reacts with water to release hydrogen gas, causing expansion 3–5 days later, pain and protrusion of the restoration.",
  ),
  gammaPhase: q(
    "The gamma phase of a dental amalgam alloy is:",
    ["Ag2Hg3", "Sn7-8Hg", "Ag3Sn", "Cu6Sn5"],
    2,
    "Ag3Sn (gamma) is the main phase of the alloy powder; it reacts with mercury to form gamma-1 and gamma-2.",
  ),
  alginate: q(
    "Which of these is an irreversible hydrocolloid impression material?",
    ["Agar", "Alginate", "Polyether", "Zinc oxide eugenol paste"],
    1,
    "Alginate sets by an irreversible chemical reaction (calcium alginate formation). Agar is the reversible hydrocolloid.",
  ),
  gypsum: q(
    "Which gypsum product has the highest compressive strength?",
    ["Type I impression plaster", "Type II model plaster", "Type III dental stone", "Type V high-strength, high-expansion stone"],
    3,
    "Type V die stone has the highest strength and higher setting expansion to compensate for alloy shrinkage.",
  ),
  osteoclast: q(
    "Which cells are responsible for bone resorption?",
    ["Osteoblasts", "Osteoclasts", "Osteocytes", "Osteoprogenitor cells"],
    1,
    "Osteoclasts are the monocyte–macrophage-lineage cells that resorb bone. They sit in Howship's lacunae and secrete acids and cathepsin K to dissolve mineral and matrix.",
  ),
  epiglottis: q(
    "The epiglottis is made of which type of cartilage?",
    ["Hyaline", "Elastic", "Fibrocartilage", "Calcified hyaline"],
    1,
    "Elastic cartilage (epiglottis, external ear, auditory tube) contains elastic fibres that let it spring back into shape.",
  ),
  mandible: q(
    "The only freely movable bone of the skull is the:",
    ["Maxilla", "Hyoid", "Mandible", "Zygomatic bone"],
    2,
    "The mandible articulates with the temporal bones at the temporomandibular joints. The hyoid is not part of the skull.",
  ),
  enamelRods: q(
    "The basic structural unit of enamel is the:",
    ["Enamel rod (prism)", "Dentinal tubule", "Odontoblast process", "Cementocyte"],
    0,
    "Enamel is built from rods (prisms) of hydroxyapatite crystals, laid down by ameloblasts and running from the DEJ to the surface.",
  ),
  oscc: q(
    "The most common malignancy of the oral cavity is:",
    ["Basal cell carcinoma", "Oral squamous cell carcinoma", "Adenoid cystic carcinoma", "Malignant melanoma"],
    1,
    "Over 90% of oral cancers are squamous cell carcinomas, arising from the stratified squamous epithelium. Tobacco, areca nut and alcohol are major risk factors.",
  ),
  radicularCyst: q(
    "The most common odontogenic cyst is the:",
    ["Dentigerous cyst", "Odontogenic keratocyst", "Radicular (periapical) cyst", "Lateral periodontal cyst"],
    2,
    "Radicular cysts arise from the epithelial rests of Malassez at the apex of a non-vital tooth and are the most common odontogenic cyst.",
  ),
  koilocytes: q(
    "Koilocytes in an oral lesion suggest infection with:",
    ["Herpes simplex virus", "Human papillomavirus", "Epstein–Barr virus", "Candida albicans"],
    1,
    "Koilocytes — epithelial cells with a perinuclear halo and wrinkled nucleus — are the cytopathic hallmark of HPV infection.",
  ),
  plaque: q(
    "The primary aetiological factor in gingivitis is:",
    ["Calculus", "Dental plaque (biofilm)", "Occlusal trauma", "Vitamin C deficiency"],
    1,
    "Bacterial plaque biofilm is the primary cause. Calculus is a secondary, plaque-retentive factor.",
  ),
  kennedy: q(
    "Bilateral edentulous areas located posterior to the remaining natural teeth are Kennedy:",
    ["Class I", "Class II", "Class III", "Class IV"],
    0,
    "Kennedy Class I is bilateral distal extension; Class II is unilateral distal extension.",
  ),
  ferrule: q(
    "The minimum ferrule height usually recommended for a post-retained crown is about:",
    ["0.5 mm", "1.5–2 mm", "4 mm", "6 mm"],
    1,
    "A ferrule of at least 1.5–2 mm of sound tooth structure above the finish line significantly improves fracture resistance.",
  ),
  hypochlorite: q(
    "The main reason sodium hypochlorite is used as a root canal irrigant is its:",
    ["Smear-layer removal of the inorganic part", "Tissue-dissolving and antimicrobial action", "Chelating action on calcium", "Low surface tension only"],
    1,
    "NaOCl dissolves organic tissue and is strongly antimicrobial. EDTA (a chelator) is used to remove the inorganic smear layer.",
  ),
};

const CARDS = {
  osteoclast: {
    front: "Which cells are responsible for bone resorption?",
    backTitle: "Osteoclasts (OC)",
    backPoints: [
      "Large, multinucleated cells (monocyte–macrophage lineage)",
      "Sit in resorption lacunae (Howship's lacunae)",
      "Ruffled border faces the bone surface",
      "Secrete acids (H+) and enzymes (cathepsin K, MMPs)",
      "Dissolve mineral and degrade the organic bone matrix",
    ],
  },
  gic: {
    front: "Which cement bonds chemically to tooth structure and releases fluoride?",
    backTitle: "Glass ionomer cement (GIC)",
    backPoints: [
      "Polyacrylate chains chelate to calcium in enamel and dentine",
      "Acid–base setting between polyacrylic acid and aluminosilicate glass",
      "Sustained fluoride release over the restoration's life",
      "Low film thickness — usable as a luting agent",
    ],
  },
  oscc: {
    front: "The most common malignancy of the oral cavity is:",
    backTitle: "Oral squamous cell carcinoma (OSCC)",
    backPoints: [
      "Arises from the stratified squamous epithelium",
      "Risk factors: tobacco, areca nut, alcohol, HPV",
      "Common sites: tongue, floor of mouth, buccal mucosa",
      "Biopsy is diagnostic — incisional from the margin of the lesion",
    ],
  },
  znp: {
    front: "Why is zinc phosphate mixed on a cool, thick glass slab?",
    backTitle: "To control the exothermic set",
    backPoints: [
      "The acid–base reaction gives off heat",
      "A cool slab absorbs it and slows the set",
      "More powder can be added → stronger, less soluble cement",
      "Add powder in small increments over a wide area",
    ],
  },
};

// ------------------------------------------------------------------ syllabus
// Each lesson: [type, title, { free?, summary?, data?, questions?, cards? }]
const video = (title, free, durationSec = 180) => ["video", title, { free, data: { provider: "url", url: SAMPLE_VIDEO, durationSec } }];

const COURSES = [
  {
    slug: "bds-year-1",
    title: "1st year BDS",
    track: "bds",
    bdsYear: 1,
    description: "General anatomy, physiology & biochemistry, dental anatomy and oral histology.",
    subjects: [
      {
        title: "General Human Anatomy",
        chapters: [
          {
            title: "Bone and cartilage",
            lessons: [
              video("Bone cells and remodelling", true),
              ["mcq_set", "Bone & cartilage practice", { free: true, questions: [Q.osteoclast, Q.epiglottis, Q.mandible] }],
              ["flashcards", "Bone cells — flashcards", { free: true, cards: [CARDS.osteoclast] }],
              video("The skull and the TMJ", false, 420),
            ],
          },
        ],
      },
      { title: "Physiology & Biochemistry", chapters: [{ title: "Coming soon", lessons: [] }] },
      {
        title: "Dental Anatomy & Oral Histology",
        chapters: [
          {
            title: "Enamel",
            lessons: [
              video("Amelogenesis in 3D", false, 540),
              ["mcq_set", "Enamel quick check", { free: false, questions: [Q.enamelRods, Q.osteoclast] }],
            ],
          },
        ],
      },
    ],
  },
  {
    slug: "bds-year-2",
    title: "2nd year BDS",
    track: "bds",
    bdsYear: 2,
    description: "Pathology & microbiology, pharmacology, dental materials, pre-clinical prosthodontics and conservative dentistry.",
    subjects: [
      {
        title: "Dental Materials",
        chapters: [
          {
            title: "Dental cements",
            lessons: [
              video("Zinc phosphate, step by step", true, 744),
              ["notes", "Dental Materials Handbook (sample)", { free: true, notes: true, summary: "The full handbook — flip to the cements chapter." }],
              ["mcq_set", "Dental cements practice", { free: true, questions: [Q.gic, Q.znpReaction, Q.znpSlab, Q.zoe, Q.polycarb] }],
              ["flashcards", "Cements flashcards", { free: true, cards: [CARDS.gic, CARDS.znp] }],
              video("GIC: composition & handling", false, 610),
            ],
          },
          {
            title: "Amalgam",
            lessons: [
              video("Amalgam: the gamma-2 phase", false, 520),
              ["mcq_set", "Amalgam & alloys practice", { free: false, questions: [Q.gamma2, Q.creep, Q.delayedExpansion, Q.gammaPhase] }],
              [
                "test",
                "Dental Materials mini test",
                {
                  free: false,
                  data: { durationMin: 15, negativeMarks: 0.25 },
                  questions: [Q.gamma2, Q.gic, Q.znpSlab, Q.zoe, Q.creep, Q.delayedExpansion, Q.alginate, Q.gypsum],
                },
              ],
            ],
          },
        ],
      },
      { title: "Pathology & Microbiology", chapters: [{ title: "Coming soon", lessons: [] }] },
      { title: "Pharmacology", chapters: [{ title: "Coming soon", lessons: [] }] },
    ],
  },
  {
    slug: "bds-year-3",
    title: "3rd year BDS",
    track: "bds",
    bdsYear: 3,
    description: "General medicine, general surgery, oral pathology & microbiology, and the start of clinical postings.",
    subjects: [
      {
        title: "Oral Pathology & Microbiology",
        chapters: [
          {
            title: "Cysts and tumours",
            lessons: [
              video("Odontogenic cysts at a glance", true, 600),
              ["mcq_set", "Oral pathology practice", { free: true, questions: [Q.oscc, Q.radicularCyst, Q.koilocytes] }],
              ["flashcards", "Oral cancer flashcards", { free: false, cards: [CARDS.oscc] }],
              video("Oral squamous cell carcinoma", false, 720),
            ],
          },
        ],
      },
      { title: "General Medicine", chapters: [{ title: "Coming soon", lessons: [] }] },
      { title: "General Surgery", chapters: [{ title: "Coming soon", lessons: [] }] },
    ],
  },
  {
    slug: "bds-final-year",
    title: "Final year BDS",
    track: "bds",
    bdsYear: 4,
    description: "Prosthodontics, conservative & endodontics, oral surgery, periodontics, orthodontics, pedodontics, oral medicine and public health dentistry.",
    subjects: [
      {
        title: "Prosthodontics",
        chapters: [
          {
            title: "Partial dentures and crowns",
            lessons: [
              video("Kennedy classification", true, 480),
              ["mcq_set", "Prosthodontics practice", { free: true, questions: [Q.kennedy, Q.ferrule] }],
              video("Crown preparation & finish lines", false, 900),
            ],
          },
        ],
      },
      {
        title: "Periodontics",
        chapters: [{ title: "Gingival disease", lessons: [["mcq_set", "Periodontics practice", { free: false, questions: [Q.plaque] }]] }],
      },
      {
        title: "Conservative & Endodontics",
        chapters: [{ title: "Irrigation", lessons: [["mcq_set", "Endodontics practice", { free: false, questions: [Q.hypochlorite] }]] }],
      },
    ],
  },
  {
    slug: "neet-mds",
    title: "NEET MDS & NExT",
    track: "mds",
    bdsYear: null,
    description: "Subject-wise MCQs, previous-year questions, grand tests and high-yield revision for the PG entrance.",
    subjects: [
      {
        title: "Grand tests",
        chapters: [
          {
            title: "Full-length practice",
            lessons: [
              ["mcq_set", "NEET MDS warm-up", { free: true, questions: [Q.gamma2, Q.oscc, Q.kennedy, Q.osteoclast] }],
              [
                "test",
                "Grand test 1",
                {
                  free: false,
                  data: { durationMin: 20, negativeMarks: 0.25 },
                  questions: [Q.gamma2, Q.gic, Q.creep, Q.alginate, Q.gypsum, Q.oscc, Q.radicularCyst, Q.koilocytes, Q.plaque, Q.kennedy, Q.ferrule, Q.hypochlorite],
                },
              ],
            ],
          },
        ],
      },
      {
        title: "Dental Materials",
        chapters: [
          {
            title: "High-yield revision",
            lessons: [
              video("Dental materials in 20 minutes", true, 1200),
              ["flashcards", "Materials rapid revision", { free: false, cards: [CARDS.gic, CARDS.znp] }],
            ],
          },
        ],
      },
      {
        title: "Oral Pathology",
        chapters: [{ title: "High-yield revision", lessons: [["mcq_set", "Oral pathology PYQs", { free: false, questions: [Q.oscc, Q.radicularCyst, Q.koilocytes] }]] }],
      },
    ],
  },
];

// ------------------------------------------------------------------ run

const force = process.argv.includes("--force");
const { db, pool } = createDb(config.databaseUrl);
await runMigrations(db);
await ensureSystemRoles(db);

const [{ n }] = await db.select({ n: count() }).from(courses);
if (n > 0 && !force) {
  console.log("Database already has courses — skipping seed (use --force to seed anyway).");
  await pool.end();
  process.exit(0);
}

await db.insert(plans).values(PLANS).onConflictDoNothing({ target: plans.slug });
for (const [key, value] of Object.entries(SETTING_DEFAULTS)) await putSetting(db, key, value);

// The sample notes PDF ships with the frontend.
const storage = createLocalStorage(config.storageDir);
const pdfPath = path.resolve(import.meta.dirname, "../../frontend/public/media/Dental_Materials_Science_Handbook.pdf");
let handbookId = null;
if (fs.existsSync(pdfPath)) {
  const buffer = fs.readFileSync(pdfPath);
  const key = await storage.put(buffer, ".pdf");
  [{ id: handbookId }] = await db
    .insert(files)
    .values({ storageKey: key, originalName: "Dental_Materials_Science_Handbook.pdf", mime: "application/pdf", size: buffer.length })
    .returning({ id: files.id });
}

for (const [ci, c] of COURSES.entries()) {
  const [course] = await db
    .insert(courses)
    .values({ slug: c.slug, title: c.title, description: c.description, track: c.track, bdsYear: c.bdsYear, sort: ci })
    .returning();
  for (const [si, s] of c.subjects.entries()) {
    const [subject] = await db.insert(subjects).values({ courseId: course.id, title: s.title, sort: si }).returning();
    for (const [chi, ch] of s.chapters.entries()) {
      const [chapter] = await db.insert(chapters).values({ subjectId: subject.id, title: ch.title, sort: chi }).returning();
      for (const [li, [type, title, opts]] of ch.lessons.entries()) {
        if (type === "notes" && !handbookId) continue;
        const data = type === "notes" ? { fileId: handbookId, pages: 40 } : (opts.data ?? {});
        const [lesson] = await db
          .insert(lessons)
          .values({ chapterId: chapter.id, type, title, summary: opts.summary ?? "", isFree: Boolean(opts.free), sort: li, data })
          .returning();
        if (opts.questions) {
          await db.insert(questions).values(opts.questions.map((qq, i) => ({ ...qq, lessonId: lesson.id, sort: i })));
        }
        if (opts.cards) {
          await db.insert(flashcards).values(opts.cards.map((cc, i) => ({ ...cc, lessonId: lesson.id, sort: i })));
        }
      }
    }
  }
}

console.log(`Seeded ${PLANS.length} plans and ${COURSES.length} courses.`);
await pool.end();
