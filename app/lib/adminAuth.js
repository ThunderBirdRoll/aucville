import { getServerSession } from "next-auth";
import { authOptions } from "../api/auth/[...nextauth]/route";

/**
 * Single superadmin: the session email must match ADMIN_EMAIL (env).
 * Returns the session when the caller is the admin, otherwise null.
 */
export async function requireAdmin() {
  const session = await getServerSession(authOptions);
  const email = session?.user?.email;
  const adminEmail = process.env.ADMIN_EMAIL;
  if (!email || !adminEmail) return null;
  return email.toLowerCase() === adminEmail.toLowerCase() ? session : null;
}
