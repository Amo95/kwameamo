import { Caveat } from "next/font/google";

// Caveat on its own, so the home page can write by hand without loading the Wall's other hands.
export const hand = Caveat({ subsets: ["latin"], weight: ["500", "600"], display: "swap" });
