const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateName(value) {
  const name = value.trim();
  if (!name) return "Enter your full name";
  if (name.length < 2) return "That name looks too short";
  if (name.length > 120) return "Keep it under 120 characters";
  return null;
}

export function validateEmail(value) {
  const email = value.trim();
  if (!email) return "Enter your email address";
  if (!EMAIL_RE.test(email)) return "Enter a valid email, like you@college.edu";
  return null;
}

// Common typos in the domains students use most. A wrong email is a dead end with OTP login.
const DOMAIN_FIXES = {
  "gmial.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmal.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.in": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahoo.co": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "hotmial.com": "hotmail.com",
  "hotmail.co": "hotmail.com",
  "outlok.com": "outlook.com",
  "outlook.co": "outlook.com",
  "rediffmail.co": "rediffmail.com",
  "icloud.co": "icloud.com",
};

/** "riya@gmial.com" → "riya@gmail.com", otherwise null. */
export function suggestEmail(value) {
  const [user, domain] = value.trim().toLowerCase().split("@");
  if (!user || !domain) return null;
  const fix = DOMAIN_FIXES[domain];
  return fix ? `${user}@${fix}` : null;
}

/**
 * Phone is optional. Ten digits are treated as an Indian mobile (+91);
 * anything starting with + is kept as an international number.
 * Returns { value, error } where value is what we send to the API.
 */
export function normalizePhone(raw) {
  const text = raw.trim();
  if (!text) return { value: null, error: null };
  const digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) {
    return digits.length >= 8 && digits.length <= 15
      ? { value: `+${digits}`, error: null }
      : { value: null, error: "Enter a valid international number" };
  }
  const local = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  if (local.length !== 10 || !/^[6-9]/.test(local)) return { value: null, error: "Enter a 10-digit mobile number" };
  return { value: `+91 ${local.slice(0, 5)} ${local.slice(5)}`, error: null };
}
