import "server-only";
import bcrypt from "bcryptjs";

const SALT_ROUNDS = 12;

export function hashPassword(plainText: string) {
  return bcrypt.hash(plainText, SALT_ROUNDS);
}

export function verifyPassword(plainText: string, hash: string) {
  return bcrypt.compare(plainText, hash);
}

export function validateNewPassword(form: FormData) {
  const password = form.get("newPassword");
  if (typeof password !== "string" || password.trim().length < 14) {
    return { error: "Use at least 14 characters for your new password." } as const;
  }
  if (Buffer.byteLength(password, "utf8") > 72) {
    return { error: "This password is too long. Use up to 72 bytes. Some characters count more than once." } as const;
  }
  if (password !== form.get("confirmation")) {
    return { error: "The new passwords don’t match." } as const;
  }
  return { password } as const;
}
