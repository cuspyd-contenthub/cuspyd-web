import nodemailer from "nodemailer";

const BRAND = "#197CD6";
const INK = "#12263F";

function layout(title, bodyHtml) {
  return `<!doctype html><html><body style="margin:0;background:#F1F7FC;font-family:Arial,Helvetica,sans-serif;color:${INK}">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fff;border-radius:20px;border:1px solid #E3EAF8;padding:32px">
      <tr><td style="font-size:22px;font-weight:800;color:${BRAND};letter-spacing:.5px">CUSPYD</td></tr>
      <tr><td style="padding-top:20px;font-size:20px;font-weight:800">${title}</td></tr>
      <tr><td style="padding-top:12px;font-size:15px;line-height:1.6;color:#475569">${bodyHtml}</td></tr>
      <tr><td style="padding-top:28px;font-size:12px;color:#94A3B8">Made by dentists, for dental students.</td></tr>
    </table>
  </td></tr></table></body></html>`;
}

const codeBlock = (code) =>
  `<div style="margin:20px 0;padding:16px;border-radius:14px;background:#E6F2FC;text-align:center;font-size:34px;font-weight:800;letter-spacing:10px;color:${BRAND};font-family:'Courier New',monospace">${code}</div>`;

export const templates = {
  signupOtp: ({ name, code, minutes }) => ({
    subject: `${code} is your Cuspyd verification code`,
    text: `Hi ${name},\n\nYour Cuspyd verification code is ${code}. It expires in ${minutes} minutes.\n\nIf you didn't try to sign up, ignore this email.`,
    html: layout(
      "Verify your email",
      `Hi ${escape(name)}, use this code to finish creating your Cuspyd account.${codeBlock(code)}It expires in ${minutes} minutes. If you didn't try to sign up, you can ignore this email.`,
    ),
  }),
  loginOtp: ({ name, code, minutes }) => ({
    subject: `${code} is your Cuspyd login code`,
    text: `Hi ${name},\n\nYour Cuspyd login code is ${code}. It expires in ${minutes} minutes.\n\nIf you didn't try to log in, ignore this email.`,
    html: layout(
      "Your login code",
      `Hi ${escape(name)}, use this code to log in to Cuspyd.${codeBlock(code)}It expires in ${minutes} minutes. If you didn't try to log in, you can ignore this email.`,
    ),
  }),
  noAccount: ({ signupUrl }) => ({
    subject: "No Cuspyd account for this email",
    text: `Someone tried to log in to Cuspyd with this email, but there's no account for it.\n\nCreate one here: ${signupUrl}`,
    html: layout(
      "No account found",
      `Someone tried to log in to Cuspyd with this email, but there's no account for it yet.<br><br><a href="${signupUrl}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:${BRAND};color:#fff;font-weight:700;text-decoration:none">Create your account</a><br><br>If this wasn't you, ignore this email.`,
    ),
  }),
  welcome: ({ name, loginUrl }) => ({
    subject: "Your Cuspyd account is ready",
    text: `Hi ${name},\n\nAn account has been created for you on Cuspyd. Log in with this email — we'll send you a one-time code, no password needed:\n${loginUrl}\n\nHappy studying!`,
    html: layout(
      "Your account is ready",
      `Hi ${escape(name)}, an account has been created for you on Cuspyd. Log in with this email address — we'll send you a one-time code, no password needed.<br><br><a href="${loginUrl}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:${BRAND};color:#fff;font-weight:700;text-decoration:none">Log in to Cuspyd</a>`,
    ),
  }),
  paymentReceipt: ({ name, planName, amount, endsAt }) => ({
    subject: `Payment received: ${planName}`,
    text: `Hi ${name},\n\nWe received ${amount} for ${planName}. Your access runs until ${endsAt}.\n\nHappy studying!`,
    html: layout(
      "Payment received",
      `Hi ${escape(name)}, we received <b>${amount}</b> for <b>${escape(planName)}</b>.<br><br>Your access runs until <b>${endsAt}</b>. Happy studying!`,
    ),
  }),
};

function escape(s) {
  return String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

export function createMailer(smtp, { logOtps = false } = {}) {
  const transport = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
  });

  return {
    async send(to, message, { otp } = {}) {
      if (logOtps && otp) console.log(`[dev] OTP for ${to}: ${otp}`);
      await transport.sendMail({ from: smtp.from, to, ...message });
    },
  };
}

/** Collects messages in memory instead of sending them (tests). */
export function createMemoryMailer() {
  const outbox = [];
  return { outbox, send: async (to, message, meta = {}) => void outbox.push({ to, ...message, ...meta }) };
}
