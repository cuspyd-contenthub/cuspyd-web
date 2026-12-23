import { z } from "zod";

/**
 * Mobile number in international form, as the signup form sends it:
 * "+91 98765 43210" or "+447911123456" (8–15 digits after the +).
 */
export const mobileNumber = z
  .string({ error: "Enter your mobile number" })
  .trim()
  .min(1, "Enter your mobile number")
  .max(24)
  .refine((v) => /^\+[\d\s()-]+$/.test(v), "Include the country code, e.g. +91 98765 43210")
  .refine((v) => {
    const digits = v.replace(/\D/g, "");
    if (digits.startsWith("91")) return digits.length === 12 && /^91[6-9]/.test(digits);
    return digits.length >= 8 && digits.length <= 15;
  }, "Enter a valid mobile number")
  .transform((v) => v.replace(/\s+/g, " "));
