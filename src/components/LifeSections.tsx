import PhotoStack from "@/components/PhotoStack";
import { GYM_PHOTOS, LIFTS, TRAVEL } from "@/content/life";
import { monthLabel } from "@/lib/life";

const H2 = "font-mono text-[11.5px] font-medium uppercase tracking-[0.08em] text-muted";
const LINE = "mt-1 text-[15px] text-muted";

/** Places I've been, as a stack of photos. Nothing shows until a trip is listed in src/content/life.ts. */
export function Travel() {
  if (TRAVEL.length === 0) return null;
  return (
    <div id="travel">
      <h2 className={H2}>Travel</h2>
      <p className={LINE}>Places I&apos;ve been, from my phone.</p>
      <div className="mt-5">
        <PhotoStack label="Travel photos" items={TRAVEL.map((t) => ({ photo: t.photo, title: t.place, subtitle: monthLabel(t.month) }))} />
      </div>
    </div>
  );
}

/** Best lifts as big numbers, then gym photos. Each part shows only when something is listed. */
export function Gym() {
  if (LIFTS.length === 0 && GYM_PHOTOS.length === 0) return null;
  return (
    <div id="gym">
      <h2 className={H2}>Gym</h2>
      {LIFTS.length > 0 && <p className={LINE}>Best lifts so far.</p>}
      {LIFTS.length > 0 && (
        <ul className="mt-4 grid grid-cols-3 gap-1.5">
          {LIFTS.map((lift) => (
            <li key={lift.name} className="min-w-0 rounded-2xl bg-panel px-3.5 py-3 sm:px-4 sm:py-3.5">
              <p className="truncate text-[12.5px] text-muted">{lift.name}</p>
              <p className="mt-0.5 text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-foreground sm:text-[30px]">
                {lift.kg}
                <span className="ml-0.5 text-[14px] font-semibold tracking-normal text-muted">kg</span>
              </p>
              <p className="text-[12px] text-muted">{monthLabel(lift.date)}</p>
            </li>
          ))}
        </ul>
      )}
      {GYM_PHOTOS.length > 0 && (
        <div className="mt-6">
          <PhotoStack label="Gym photos" items={GYM_PHOTOS.map((g) => ({ photo: g.photo, title: g.caption, subtitle: monthLabel(g.month) }))} />
        </div>
      )}
    </div>
  );
}
