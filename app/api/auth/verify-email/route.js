import crypto from "crypto";
import { connectDB } from "../../../lib/db";
import User from "../../../schema/user";

export async function POST(req) {
  try {
    await connectDB();

    const body = await req.json().catch(() => ({}));
    const token = typeof body.token === "string" ? body.token.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (!token) {
      return Response.json({ message: "Verification token is required" }, { status: 400 });
    }

    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const now = new Date();

    const query = {
      verificationToken: tokenHash,
      verificationTokenExpiry: { $gt: now },
      ...(email ? { email } : {}),
    };

    const user = await User.collection.findOne(query);

    if (!user) {
      // If already verified, treat as success (link reuse).
      if (email) {
        const existing = await User.collection.findOne({ email });
        if (existing?.emailVerified && !existing?.verificationToken) {
          return Response.json({ message: "Email already verified. You can log in." });
        }
      }
      return Response.json(
        { message: "This verification link is invalid or has expired. Please sign up again to get a new link." },
        { status: 400 }
      );
    }

    await User.collection.updateOne(
      { _id: user._id },
      {
        $set: { emailVerified: now, verificationToken: null, verificationTokenExpiry: null },
      }
    );

    return Response.json({ message: "Email verified successfully. You can now log in." });
  } catch (err) {
    console.error("[verify-email]", err);
    return Response.json({ message: "Could not verify email. Please try again." }, { status: 500 });
  }
}
