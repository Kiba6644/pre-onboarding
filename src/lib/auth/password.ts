import bcrypt from "bcryptjs";
import crypto from "crypto";

const SALT_ROUNDS = 12;

export async function hashPassword(plainText: string): Promise<string> {
  return bcrypt.hash(plainText, SALT_ROUNDS);
}

export async function verifyPassword(plainText: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plainText, hash);
}

export function generateTemporaryPassword(length: number = 12): string {
  // Generate high-entropy temp password with upper, lower, numbers, symbols
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const special = "!@#$%&*";
  
  let pwd = "";
  pwd += upper[crypto.randomInt(0, upper.length)];
  pwd += lower[crypto.randomInt(0, lower.length)];
  pwd += digits[crypto.randomInt(0, digits.length)];
  pwd += special[crypto.randomInt(0, special.length)];

  const all = upper + lower + digits + special;
  for (let i = pwd.length; i < length; i++) {
    pwd += all[crypto.randomInt(0, all.length)];
  }

  // Cryptographically secure Fisher-Yates shuffle
  const arr = pwd.split("");
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join("");
}

export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
}

export function validatePasswordPolicy(
  newPassword: string,
  email?: string,
  tempPassword?: string
): PasswordValidationResult {
  const errors: string[] = [];

  if (newPassword.length < 10) {
    errors.push("Password must be at least 10 characters long.");
  }
  if (!/[A-Z]/.test(newPassword)) {
    errors.push("Password must include at least one uppercase letter.");
  }
  if (!/[a-z]/.test(newPassword)) {
    errors.push("Password must include at least one lowercase letter.");
  }
  if (!/[0-9]/.test(newPassword)) {
    errors.push("Password must include at least one number.");
  }
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(newPassword)) {
    errors.push("Password must include at least one special character.");
  }
  if (email && newPassword.toLowerCase() === email.toLowerCase()) {
    errors.push("Password cannot be identical to your email address.");
  }
  if (tempPassword && newPassword === tempPassword) {
    errors.push("Password cannot be the same as your temporary password.");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
