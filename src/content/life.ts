import type { GymPhoto, Lift, Trip } from "../lib/life.ts";

// Travel and Gym on the home page. Add to these lists, then run `npm test`: it checks every photo and line, and says
// what to fix. A section with nothing listed doesn't show.
//
// Photos: put them in public/travel/ or public/gym/ as JPEG, PNG or WebP (on iPhone, export as JPEG, "Most
// Compatible"), under 8 MB. Remove the location first (iPhone: Share, Options, Location off): files in public/ can be
// downloaded as they are, and the test fails on any photo that still says where it was taken.

// Newest first. Example: { photo: "/travel/cape-coast.jpg", place: "Cape Coast, Ghana", month: "2026-03" },
export const TRAVEL: Trip[] = [];

// Newest first. Example: { photo: "/gym/leg-day.jpg", caption: "Leg day, Accra", month: "2026-05" },
export const GYM_PHOTOS: GymPhoto[] = [];

// Best lifts, in the order shown. Example: { name: "Deadlift", kg: 180, date: "2026-05" },
export const LIFTS: Lift[] = [];
