import { z } from "zod";

// Mirrors the options in the frontend's trial dialog, plus the footer newsletter.
export const INTERESTS = [
  "1st year BDS",
  "2nd year BDS",
  "3rd year BDS",
  "Final year BDS",
  "NEET MDS / NExT",
  "Hands-on program",
  "newsletter",
];

const optionalText = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

export const leadInput = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.email("Enter a valid email").trim().toLowerCase().max(254),
  phone: optionalText(32).refine((v) => v === null || /^[+\d][\d\s()-]{5,}$/.test(v), {
    message: "Enter a valid phone number",
  }),
  interest: z.enum(INTERESTS),
  plan: optionalText(80),
});

export const leadListQuery = z.object({
  interest: z.enum(INTERESTS).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
