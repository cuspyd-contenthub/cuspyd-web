/** "riya.sen@gmail.com" → "r•••n@gmail.com" */
export function maskEmail(email) {
  if (!email) return email;
  const [user, domain] = email.split("@");
  if (!domain) return "•••";
  const shown = user.length <= 2 ? user[0] : `${user[0]}•••${user.at(-1)}`;
  return `${shown}@${domain}`;
}

/** "+91 98765 43210" → "+91 ••••• •3210" (keeps the country code and last 4 digits) */
export function maskPhone(phone) {
  if (!phone) return phone;
  const digits = phone.replace(/\D/g, "");
  const last = digits.slice(-4);
  const cc = phone.trim().startsWith("+91") ? "+91 " : phone.trim().startsWith("+") ? "+" : "";
  return `${cc}••••••${last}`;
}
