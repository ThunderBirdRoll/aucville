import crypto from "crypto";
import { getServerSession } from "next-auth";
import { authOptions } from "../api/auth/[...nextauth]/route";

/**
 * Guard for routes that must only be called by our own server code
 * (e.g. /api/fedex/ship, /api/fedex/pickup). Compares the x-internal-key
 * header with INTERNAL_API_KEY in constant time.
 */
export function isInternalRequest(req) {
  const provided = req.headers.get("x-internal-key") || "";
  const expected = process.env.INTERNAL_API_KEY || "";
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Internal call OR an authenticated user who is a party to the order.
 * `roles` selects which order fields count as ownership, e.g.
 * ["senderId"] for shipping (seller only) or ["senderId","receiverId"] for rates.
 */
export async function isInternalOrOrderParty(req, order, roles = ["senderId", "receiverId"]) {
  if (isInternalRequest(req)) return true;
  if (!order) return false;
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return false;
  return roles.some((role) => String(order[role]) === String(userId));
}
