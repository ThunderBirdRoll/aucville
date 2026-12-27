import crypto from "crypto";
import bcrypt from "bcryptjs";
import { connectDB } from "../../../lib/db";
import User from "../../../schema/user";
import { sendEmail } from "../../../lib/sendEmail";

function buildVerifyLink(token, email) {
  const base = (process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000").replace(/\/$/, "");
  return `${base}/verify-email?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
}

export async function POST(req) {
  try {
    await connectDB();

    const body = await req.json().catch(() => ({}));
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!username || !email || !password) {
      return Response.json({ message: "Name, email and password are required" }, { status: 400 });
    }
    if (password.length < 8) {
      return Response.json({ message: "Password must be at least 8 characters" }, { status: 400 });
    }

    const rawToken = crypto.randomBytes(32).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const tokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      if (existingUser.password === "google_oauth") {
        return Response.json({ message: "This email is linked to Google sign-in. Please continue with Google." }, { status: 400 });
      }
      // Already verified or legacy account — keep existing behavior.
      if (existingUser.emailVerified || !existingUser.verificationToken) {
        return Response.json({ message: "User already exists" }, { status: 400 });
      }
      // Exists but not verified yet: refresh token and resend verification.
      existingUser.username = username || existingUser.username;
      existingUser.password = await bcrypt.hash(password, 10);
      existingUser.verificationToken = tokenHash;
      existingUser.verificationTokenExpiry = tokenExpiry;
      await existingUser.save();
    } else {
      const hashedPassword = await bcrypt.hash(password, 10);
      await User.create({
        username,
        email,
        password: hashedPassword,
        address: null,
        emailVerified: null,
        verificationToken: tokenHash,
        verificationTokenExpiry: tokenExpiry,
      });
    }

    const verifyLink = buildVerifyLink(rawToken, email);
    await sendEmail({
      to: email,
      subject: "Verify your Aucville email",
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #111;">
          <h2 style="margin-bottom: 8px;">Verify your email</h2>
          <p>Welcome to Aucville. Please confirm your email address to activate your account.</p>
          <p style="margin: 24px 0;">
            <a href="${verifyLink}" style="background:#1a7a48;color:#ffffff;padding:12px 18px;border-radius:8px;text-decoration:none;display:inline-block;">
              Verify Email
            </a>
          </p>
          <p>This link will expire in <strong>1 hour</strong>.</p>
          <p>If you did not create an Aucville account, you can ignore this email.</p>
        </div>
      `,
    });

    return Response.json({
      message: "Verification email sent. Please check your inbox to verify your account.",
    });
  } catch (err) {
    console.error("[register]", err);
    return Response.json({ message: "Could not create account. Please try again." }, { status: 500 });
  }
}