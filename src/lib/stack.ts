// The photo stack's rules, kept apart from the component so they can be tested.

const THROW_PX = 70;
const FLICK_PX = 20;
const FLICK_SPEED = 0.5; // px per ms

/** Next sends the top card to the back; previous brings the back card to the top. */
export function rotate<T>(items: T[], by: 1 | -1): T[] {
  if (items.length < 2) return items;
  return by === 1 ? [...items.slice(1), items[0]] : [items[items.length - 1], ...items.slice(0, -1)];
}

/**
 * What a released drag does. Past 70px, or a quick flick past 20px the same way, the card is thrown: left shows the
 * next card, right the previous one. Anything else springs back.
 */
export function swipeOutcome(dx: number, velocity: number): "next" | "prev" | "stay" {
  const flick = Math.abs(dx) >= FLICK_PX && Math.abs(velocity) >= FLICK_SPEED && Math.sign(velocity) === Math.sign(dx);
  if (Math.abs(dx) < THROW_PX && !flick) return "stay";
  return dx < 0 ? "next" : "prev";
}
