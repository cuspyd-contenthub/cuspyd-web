import crypto from "node:crypto";

export const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

export const hmac = (secret, value) => crypto.createHmac("sha256", secret).update(value).digest("hex");

export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString("base64url");

export const otpCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
