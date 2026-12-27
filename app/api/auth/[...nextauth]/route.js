

import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { connectDB } from "../../../lib/db";
import User from "../../../schema/user";

export const authOptions = {
  providers: [
    // GOOGLE LOGIN
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),

    // CREDENTIALS LOGIN
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: {},
        password: {},
      },

      async authorize(credentials) {
        await connectDB();

        const email = typeof credentials?.email === "string" ? credentials.email.trim().toLowerCase() : "";
        const user = await User.findOne({ email });

        if (!user) throw new Error("User not found");

        const isValid = await bcrypt.compare(
          credentials.password,
          user.password
        );

        if (!isValid) throw new Error("Invalid password");

        // Block unverified credential signups. Legacy accounts (no verification token) are allowed.
        if (!user.emailVerified && user.verificationToken) {
          throw new Error("Please verify your email before logging in. Check your inbox for the verification link.");
        }

        return user;
      },
    }),
  ],

  session: {
    strategy: "jwt",
  },

  callbacks: {
    async signIn({ user, account }) {
      if (account.provider === "google") {
        await connectDB();

        const email = typeof user.email === "string" ? user.email.toLowerCase() : user.email;
        const existingUser = await User.findOne({ email });

        if (!existingUser) {
          await User.create({
            username: user.name,
            email,
            address: null,
            password: "google_oauth",
            emailVerified: new Date(),
          });
        } else if (!existingUser.emailVerified) {
          // Google has verified this email; mark the account verified.
          existingUser.emailVerified = new Date();
          existingUser.verificationToken = null;
          existingUser.verificationTokenExpiry = null;
          await existingUser.save();
        }
      }

      return true;
    },

    async jwt({ token, user, account }) {
      if (user) {
        if (account?.provider === "google") {
          await connectDB();
          const dbUser = await User.findOne({ email: user.email });
          token.id = dbUser?._id?.toString();
        } else {
          token.id = user._id?.toString();
        }
        token.email = user.email;
        token.name = user.name || user.username;
      }
      return token;
    },

    async session({ session, token }) {
      session.user = {
        id: token.id,
        email: token.email,
        name: token.name,
      };
      return session;
    },
  },

  pages: {
    signIn: "/login",
  },

  secret: process.env.NEXTAUTH_SECRET,
}
const handler = NextAuth(authOptions);

export { handler as GET, handler as POST };