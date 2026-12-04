import { Caveat, Gloria_Hallelujah, Homemade_Apple, Permanent_Marker, Rock_Salt } from "next/font/google";
import type { Hand } from "@/lib/wall-style";

// The Wall's handwriting. Loaded only by the pages that use it.
export const hand = Caveat({ subsets: ["latin"], weight: ["500", "600"], display: "swap" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", display: "swap" });
const gloria = Gloria_Hallelujah({ subsets: ["latin"], weight: "400", display: "swap" });
const apple = Homemade_Apple({ subsets: ["latin"], weight: "400", display: "swap" });
const salt = Rock_Salt({ subsets: ["latin"], weight: "400", display: "swap" });

/** One font per hand a message can be written in. */
export const HANDS: Record<Hand, typeof hand> = { marker, caveat: hand, gloria, apple, salt };
