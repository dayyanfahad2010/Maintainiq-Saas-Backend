import { Organization } from "../models/Organization.js";

// Turns "Dow University" into "dow-university". Not exported alone since
// callers need the uniqueness guarantee generateUniqueSlug() provides.
function slugify(name) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "org";
}

// Generates a URL/code-safe slug for a new organization and guarantees it
// doesn't collide with an existing one by appending -2, -3, ... as needed.
// This slug doubles as the "organization code" technicians enter at signup
// to join their admin's workspace.
export async function generateUniqueSlug(name) {
  const base = slugify(name);
  let candidate = base;
  let suffix = 2;

  while (await Organization.findOne({ slug: candidate })) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}
