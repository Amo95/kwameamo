import "server-only";
import { cookies } from "next/headers";
import { OWNER_COOKIE, cookieIsOwner } from "@/lib/owner";

/** Whether this request comes from the owner's signed-in browser. Checked on the server for every owner action. */
export async function isOwner(): Promise<boolean> {
  return cookieIsOwner((await cookies()).get(OWNER_COOKIE)?.value, process.env.WALL_OWNER_KEY);
}
