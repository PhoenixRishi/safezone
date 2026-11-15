import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { username } from "better-auth/plugins";
import { toNextJsHandler } from "better-auth/next-js";
import { APIError } from "better-auth/api";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { users, authAccount, authSession, authVerification } from "@/lib/db/schema";
import { getAuthEnv } from "@/lib/env";
import { sendSafezoneEmail } from "@/lib/auth/email";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { consumeAuthRateLimit } from "@/lib/auth/rate-limit";

const env = getAuthEnv();
const db = getDb();

export const auth = betterAuth({
  appName: "SafeZone",
  baseURL: env.BETTER_AUTH_URL,
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [env.BETTER_AUTH_URL],
  database: drizzleAdapter(db, {
    provider: "pg",
    transaction: true,
    schema: { user: users, session: authSession, account: authAccount, verification: authVerification },
  }),
  user: {
    additionalFields: {
      // Never writable from sign-up or update-user HTTP requests.
      role: { type: "string", required: false, defaultValue: "user", input: false },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    autoSignIn: false,
    revokeSessionsOnPasswordReset: true,
    password: { hash: hashPassword, verify: verifyPassword },
    sendResetPassword: async ({ user, url }) => {
      await sendSafezoneEmail(user.email, "Reset your SafeZone password", `Reset your password using this one-time link (valid for a limited time):\n${url}\n\nIf you didn't request this, ignore this email.`);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    expiresIn: 60 * 60,
    sendVerificationEmail: async ({ user, url }) => {
      await sendSafezoneEmail(user.email, "Verify your SafeZone email", `Please verify your email using this link:\n${url}\n\nIf you didn't register, ignore this email.`);
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7,
    updateAge: 60 * 60 * 24,
    // No cookieCache: revoking a session takes effect immediately.
  },
  account: { accountLinking: { disableImplicitLinking: true } },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 30,
    customStorage: { consume: consumeAuthRateLimit },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          const [record] = await db.select({ disabledAt: users.disabledAt })
            .from(users).where(eq(users.id, session.userId)).limit(1);
          if (!record || record.disabledAt) {
            throw new APIError("FORBIDDEN", { message: "Account unavailable" });
          }
          return { data: session };
        },
      },
    },
  },
  socialProviders: env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET ? {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
      requireEmailVerification: true,
    },
  } : {},
  plugins: [username({ displayUsername: false, minUsernameLength: 3, maxUsernameLength: 30 })],
});

// Export only handler for Route Handlers; never place DB or email secrets in client bundles.
export const authHandler = toNextJsHandler(auth);
