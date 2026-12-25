// Only Cloudflare Access identity is authoritative. No header or cookie fallback.
export async function roleFor(ctx, env) {
  const admin = (env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!admin || !ctx.access || !admin.includes("@")) return null;
  try {
    const identity = await ctx.access.getIdentity();
    const email = identity?.email?.trim().toLowerCase();
    if (!email) return null;
    if (email === admin) return "admin";
    return (env.READER_EMAILS || "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .includes(email)
      ? "reader"
      : null;
  } catch {
    return null;
  }
}
export function writeAllowed(request, role) {
  return (
    role === "admin" &&
    request.headers.get("origin") === new URL(request.url).origin &&
    request.headers.get("x-sparebucket-write") === "1" &&
    request.headers.get("content-type")?.split(";")[0].trim() ===
      "application/json"
  );
}
export const LIMIT = 12 * 1024 * 1024;
export function validSnapshot(d) {
  const chunks = ["core", "raw", "adds", "photo"];
  if (
    !d ||
    typeof d !== "object" ||
    Array.isArray(d) ||
    Object.keys(d).some(
      (k) => !chunks.includes(k) && k !== "drive" && k !== "seed",
    )
  )
    return false;
  if (
    !chunks.every(
      (k) =>
        typeof d[k] === "string" &&
        d[k].length % 4 === 0 &&
        !/[^A-Za-z0-9+/=]/.test(d[k]),
    )
  )
    return false;
  return (
    d.core.startsWith("H4sI") &&
    d.raw.startsWith("H4sI") &&
    (!d.adds || d.adds.startsWith("H4sI")) &&
    (!d.photo || d.photo.startsWith("/9j/")) &&
    typeof d.drive === "string" &&
    /^https:\/\/drive\.google\.com\/drive\/folders\/[A-Za-z0-9_-]+(?:\?usp=sharing)?$/.test(
      d.drive,
    ) &&
    Array.isArray(d.seed) &&
    d.seed.length <= 30 &&
    d.seed.every((k) => typeof k === "string" && k.length < 80)
  );
}
