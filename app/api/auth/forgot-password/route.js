import crypto from "crypto";
import { connectDB } from "../../../lib/db";
import User from "../../../schema/user";
import { sendEmail } from "../../../lib/sendEmail";

const TOKEN_TTL_MINUTES = 60;

// Escape user input before using it inside a RegExp.
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildResetEmailHtml({ username, resetUrl }) {
  return `
    <div style="font-family: Arial, Helvetica, sans-serif; max-width: 600px; margin: 0 auto; background-color: #f4f4f7; padding: 24px;">
      <div style="background-color: #ffffff; border-radius: 8px; overflow: hidden; border: 1px solid #e5e7eb;">

        <div style="background-color: #4d148c; padding: 20px 24px;">
          <h1 style="color: #ffffff; font-size: 20px; margin: 0;">Aucville</h1>
        </div>

        <div style="padding: 24px;">
          <h2 style="color: #111827; font-size: 18px; margin-top: 0;">Reset your password 🔐</h2>

          <p style="color: #374151; font-size: 15px; line-height: 1.6;">
            Hi ${username || "there"},
          </p>

          <p style="color: #374151; font-size: 15px; line-height: 1.6;">
            We received a request to reset the password for your Aucville account.
            Click the button below to choose a new password. This link is valid for
            <strong>${TOKEN_TTL_MINUTES} minutes</strong> and can only be used once.
          </p>

          <p style="text-align: center; margin: 28px 0;">
            <a href="${resetUrl}"
               style="background-color: #1a7a48; color: #ffffff; text-decoration: none;
                      padding: 13px 28px; border-radius: 8px; font-size: 15px;
                      font-weight: 600; display: inline-block;">
              Reset Password
            </a>
          </p>

          <p style="color: #6b7280; font-size: 13px; line-height: 1.6;">
            If the button doesn't work, copy and paste this link into your browser:<br />
            <a href="${resetUrl}" style="color: #1a7a48; word-break: break-all;">${resetUrl}</a>
          </p>

          <div style="background-color: #fff7e6; border-left: 4px solid #f59e0b; padding: 12px 16px; border-radius: 4px; margin: 20px 0;">
            <p style="margin: 0; color: #92400e; font-size: 14px;">
              Didn't request this? You can safely ignore this email — your password
              will stay the same.
            </p>
          </div>
        </div>

        <div style="background-color: #f9fafb; padding: 16px 24px; text-align: center;">
          <p style="color: #9ca3af; font-size: 12px; margin: 0;">
            This is an automated message from Aucville. Please don't reply directly to this email.
          </p>
        </div>

      </div>
    </div>
  `;
}

export async function POST(req) {
  // Same message for every outcome — prevents revealing which emails exist.
  const genericResponse = {
    message: "If an account exists with that email, a reset link has been sent.",
  };

  try {
    await connectDB();

    const { email } = await req.json().catch(() => ({}));
    const cleanEmail = (email || "").trim().toLowerCase();

    if (!cleanEmail) {
      return Response.json({ message: "Email is required" }, { status: 400 });
    }

    // Case-insensitive lookup (users may have registered with mixed case).
    const user = await User.findOne({
      email: { $regex: `^${escapeRegex(cleanEmail)}$`, $options: "i" },
    });

    if (!user) {
      return Response.json(genericResponse, { status: 200 });
    }

    // Raw token goes in the email; only its SHA-256 hash is stored in the DB.
    const token = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    // Raw collection write: works even if the running dev server still has an
    // older cached Mongoose model (which would silently drop newly added fields).
    await User.collection.updateOne(
      { _id: user._id },
      {
        $set: {
          resetToken: hashedToken,
          resetTokenExpiry: new Date(Date.now() + TOKEN_TTL_MINUTES * 60 * 1000),
        },
      }
    );

    const baseUrl =
      process.env.NEXT_PUBLIC_BASE_URL ||
      process.env.NEXTAUTH_URL ||
      "http://localhost:3000";
    const resetUrl = `${baseUrl}/reset-password?token=${token}`;

    try {
      await sendEmail({
        to: user.email,
        subject: "Reset your Aucville password",
        html: buildResetEmailHtml({ username: user.username, resetUrl }),
      });
    } catch (emailErr) {
      // Don't fail the request (and don't leak) if email delivery breaks.
      console.error("[forgot-password] email failed:", emailErr.message);
    }

    return Response.json(genericResponse, { status: 200 });
  } catch (err) {
    console.error("[forgot-password] error:", err);
    return Response.json(genericResponse, { status: 200 });
  }
}
