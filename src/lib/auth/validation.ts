import { z } from "zod";

export const emailSchema = z.email().max(254).transform((value) => value.trim().toLowerCase());
export const passwordSchema = z.string().min(8, "Use at least 8 characters").max(128);
export const usernameSchema = z.string().trim().toLowerCase()
  .regex(/^[a-z][a-z0-9_]{2,29}$/, "3–30 letters, digits or underscores; start with a letter");

export const registrationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export const loginSchema = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(1),
});
export const forgotSchema = z.object({ email: emailSchema });
export const resetSchema = z.object({ token: z.string().min(10), newPassword: passwordSchema });
export const departmentSchema = z.object({ name: z.string().trim().min(3).max(160) });
export const inviteSchema = z.object({
  email: emailSchema,
  departmentId: z.uuid(),
});
export const invitationTokenSchema = z.string().regex(/^[a-f0-9]{64}$/);
