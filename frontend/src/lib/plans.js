import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/**
 * Shown while the API loads (and if it's unreachable), so the landing page
 * never renders an empty pricing section. Same shape as GET /api/plans.
 */
export const FALLBACK_PLANS = [
  {
    slug: "bds-foundation",
    name: "BDS Foundation",
    blurb: "One BDS year, done properly.",
    bdsCoverage: "own_year",
    coversMds: false,
    priceMonthly: 59900,
    priceAnnual: 449900,
    features: [
      "That year's full syllabus as 3D video lectures",
      "Structured, colour-coded notes",
      "Topic-wise MCQs & flashcards",
      "Year-wise tests with explanations",
    ],
    popular: false,
  },
  {
    slug: "bds-all-access-pro",
    name: "BDS All-Access Pro",
    blurb: "All four years in one plan.",
    bdsCoverage: "all",
    coversMds: false,
    priceMonthly: 89900,
    priceAnnual: 699900,
    features: [
      "All 4 BDS years, every subject",
      "12,000+ MCQs & NExT-pattern QBank",
      "3D anatomical animations",
      "Spaced-repetition flashcards",
      "OSCE & clinical guides",
    ],
    popular: true,
  },
  {
    slug: "neet-mds-next-elite",
    name: "NEET MDS & NExT Elite",
    blurb: "For the PG entrance run.",
    bdsCoverage: "all",
    coversMds: true,
    priceMonthly: 129900,
    priceAnnual: 999900,
    features: [
      "Everything in All-Access Pro",
      "NEET MDS grand mocks & PYQs",
      "Weakness diagnostics & score tracking",
      "Faculty mentorship webinars",
    ],
    popular: false,
  },
];

export function usePlans() {
  return useQuery({
    queryKey: ["plans"],
    queryFn: async () => (await api.get("/plans")).plans,
    placeholderData: FALLBACK_PLANS,
    staleTime: 5 * 60 * 1000,
  });
}

/** Which "I'm preparing for" option fits a plan, for pre-filling signup. */
// BDS plans pre-select the BDS track but leave the year for the student to pick.
export const interestForPlan = (plan) => (plan.coversMds ? "NEET MDS / NExT" : "BDS");

/** Can this user buy this plan? One-year BDS plans are for BDS students only. */
export const canBuy = (user, plan) => !(plan.bdsCoverage === "own_year" && user?.track !== "bds");
