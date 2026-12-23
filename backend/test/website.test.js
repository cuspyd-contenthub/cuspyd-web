import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import { files } from "../src/db/schema.js";
import { ORIGIN, adminClient, startTestApp } from "./helpers.js";

let t;
before(async () => {
  t = await startTestApp();
});
after(() => t.close());

// 1×1 transparent PNG.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

async function upload(client, buffer, name) {
  // The helper client is JSON-only; send multipart with fetch and the same cookie.
  const me = await client.get("/auth/me");
  assert.ok(me.body.user);
  const form = new FormData();
  form.append("file", new Blob([buffer]), name);
  const res = await fetch(`${t.base}/admin/website/images`, { method: "POST", body: form, headers: { Origin: ORIGIN, Cookie: client.cookie() } });
  return { status: res.status, body: await res.json() };
}

test("admins manage testimonials with photos; visitors see published ones", async () => {
  const admin = await adminClient(t, { email: "web@test.dev", adminRole: "admin" });

  const bad = await upload(admin, Buffer.from("%PDF-1.4 not an image"), "x.png");
  assert.equal(bad.status, 400);

  const img = await upload(admin, PNG, "riya.png");
  assert.equal(img.status, 201);
  assert.match(img.body.file.url, /^\/api\/media\//);

  const created = await admin.post("/admin/website/testimonials", {
    quote: "The flashcards got me through my viva.",
    name: "Dr. Riya Sen",
    detail: "2nd year BDS · MAIDS Delhi",
    tag: "2nd year BDS",
    avatarFileId: img.body.file.id,
  });
  assert.equal(created.status, 201);
  const hidden = await admin.post("/admin/website/testimonials", { quote: "Not ready to show yet.", name: "Draft", published: false });
  assert.equal(hidden.status, 201);

  const pub = await t.client().get("/testimonials");
  assert.deepEqual(pub.body.testimonials.map((x) => x.name), ["Dr. Riya Sen"]);
  const photo = await fetch(`${t.base.replace("/api", "")}${pub.body.testimonials[0].avatar}`);
  assert.equal(photo.status, 200);
  assert.equal(photo.headers.get("content-type"), "image/png");

  // Replacing the photo deletes the old file.
  const img2 = await upload(admin, PNG, "new.png");
  await admin.patch(`/admin/website/testimonials/${created.body.testimonial.id}`, { avatarFileId: img2.body.file.id });
  assert.equal((await t.db.select().from(files).where(eq(files.id, img.body.file.id))).length, 0);

  // Reorder and delete.
  assert.equal((await admin.post("/admin/website/testimonials/reorder", { ids: [hidden.body.testimonial.id, created.body.testimonial.id] })).status, 204);
  assert.equal((await admin.del(`/admin/website/testimonials/${hidden.body.testimonial.id}`)).status, 204);
});

test("private files are never served as website media; roles without website.edit are refused", async () => {
  const [pdf] = await t.db.insert(files).values({ storageKey: "x/secret.pdf", originalName: "notes.pdf", mime: "application/pdf", size: 10 }).returning();
  assert.equal((await t.client().get(`/media/${pdf.id}`)).status, 404);

  const support = await adminClient(t, { email: "sup@test.dev", adminRole: "support" });
  assert.equal((await support.get("/admin/website/testimonials")).status, 403);
  assert.equal((await support.post("/admin/website/testimonials", { quote: "Sneaky edit here", name: "X" })).status, 403);
});

test("website sections: validated saves, public read, image clean-up and reset", async () => {
  const admin = await adminClient(t, { email: "web@test.dev", adminRole: "admin" });
  const defs = await admin.get("/admin/website/sections");
  assert.ok(defs.body.sections.some((s) => s.key === "appDownload"));

  const img = await upload(admin, PNG, "qr.png");
  const saved = await admin.put("/admin/website/sections/appDownload", {
    title: "Get Cuspyd on your phone",
    appStoreUrl: "https://apps.apple.com/app/id123",
    playStoreUrl: "https://play.google.com/store/apps/details?id=com.cuspyd",
    qrUrl: "https://cuspyd.example/app",
    qrImage: img.body.file.url,
  });
  assert.equal(saved.status, 200);
  const site = await t.client().get("/site");
  assert.equal(site.body.sections.appDownload.title, "Get Cuspyd on your phone");

  // Unsafe links and unknown fields are refused.
  assert.equal((await admin.put("/admin/website/sections/appDownload", { appStoreUrl: "javascript:alert(1)" })).status, 422);
  assert.equal((await admin.put("/admin/website/sections/footer", { instagram: "http://insecure.example" })).status, 422);
  assert.equal((await admin.put("/admin/website/sections/hero", { headline: "Hi", sneaky: true })).status, 422);
  assert.equal((await admin.put("/admin/website/sections/nope", {})).status, 404);

  // Nested lists validate too.
  const neet = await admin.put("/admin/website/sections/neetMds", { features: [{ icon: "Trophy", title: "Grand tests", desc: "Full-length papers." }] });
  assert.equal(neet.status, 200);
  assert.equal((await admin.put("/admin/website/sections/neetMds", { features: [{ icon: "NotAnIcon", title: "x" }] })).status, 422);

  // Dropping the custom QR image deletes the upload; reset goes back to defaults.
  await admin.put("/admin/website/sections/appDownload", { title: "Get Cuspyd on your phone", qrUrl: "https://cuspyd.example/app" });
  assert.equal((await t.db.select().from(files).where(eq(files.id, img.body.file.id))).length, 0);
  assert.equal((await admin.del("/admin/website/sections/appDownload")).status, 204);
  assert.equal((await t.client().get("/site")).body.sections.appDownload, undefined);

  const content = await adminClient(t, { email: "cnt@test.dev", adminRole: "content" });
  assert.equal((await content.put("/admin/website/sections/hero", { headline: "Hacked" })).status, 403);
});
