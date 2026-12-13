import crypto from "crypto";
import bcrypt from "bcryptjs";
import { connectDB } from "../../../lib/db";
import User from "../../../schema/user";

const MIN_PASSWORD_LENGTH = 8;

export async function POST(req) {
  try {
    await connectDB();

    const { token, password } = await req.json().catch(() => ({}));

    if (!token || !password) {
      return Response.json(
        { message: "Token and new password are required" },
        { status: 400 }
      );
    }

    if (password.length < MIN_PASSWORD_LENGTH) {
      return Response.json(
        { message: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` },
        { status: 400 }
      );
    }

    // Only the hash is stored in the DB, so hash the incoming token to look it up.
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      resetToken: hashedToken,
      resetTokenExpiry: { $gt: new Date() },
    });

    if (!user) {
      return Response.json(
        { message: "This reset link is invalid or has expired" },
        { status: 400 }
      );
    }

    user.password = await bcrypt.hash(password, 10);
    // Invalidate the token so the link can only be used once.
    user.resetToken = null;
    user.resetTokenExpiry = null;
    await user.save();

    return Response.json({ message: "Password updated successfully" }, { status: 200 });
  } catch (err) {
    console.error("[reset-password] error:", err);
    return Response.json(
      { message: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
