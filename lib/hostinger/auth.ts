import crypto from "crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import { exec, one } from "@/lib/hostinger/db";
import { siteUrl } from "@/lib/env";
import type { Profile } from "@/lib/types";

export const SESSION_COOKIE = "ixi_session";

function hash(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function sixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function otpExpiryMinutes() {
  return Number(process.env.OTP_EXPIRY_MINUTES || 10);
}

function sessionDays() {
  return Number(process.env.SESSION_DAYS || 14);
}

async function sendMail(to: string, subject: string, text: string) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`[DEV OTP EMAIL] To: ${to}\n${text}`);
    return;
  }
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE ?? "true") !== "false",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text
  });
}

export async function sendOtp(emailInput: string) {
  const email = emailInput.trim().toLowerCase();
  const token = sixDigitOtp();
  await exec("delete from auth_otps where email = ? or expires_at < utc_timestamp()", [email]);
  await exec(
    `insert into auth_otps
      (id, email, token_hash, purpose, max_attempts, expires_at, created_at)
     values (?, ?, ?, 'login', 5, date_add(utc_timestamp(), interval ? minute), utc_timestamp())`,
    [crypto.randomUUID(), email, hash(token), otpExpiryMinutes()]
  );
  await sendMail(
    email,
    "IXI Document Management OTP",
    `Your IXI Document Management Portal OTP is ${token}. It is valid for ${otpExpiryMinutes()} minutes.\n\nLogin: ${siteUrl}/login`
  );
}

export async function verifyOtp(emailInput: string, token: string) {
  const email = emailInput.trim().toLowerCase();
  const otp = await one<any>(
    "select * from auth_otps where email = ? and token_hash = ? and purpose = 'login' and used_at is null and expires_at >= utc_timestamp()",
    [email, hash(token)]
  );
  if (!otp) throw new Error("Invalid or expired OTP");
  if (Number(otp.attempts || 0) >= Number(otp.max_attempts || 5)) throw new Error("OTP attempt limit reached");

  let profile = await one<Profile>("select * from profiles where email = ?", [email]);
  if (!profile) {
    const count = await one<{ total: number }>("select count(*) as total from profiles");
    const id = crypto.randomUUID();
    const role = Number(count?.total || 0) === 0 ? "superadmin" : "user";
    await exec(
      `insert into profiles
        (id, email, role, status, profile_completed, email_verified_at, created_at, updated_at)
       values (?, ?, ?, 'active', 0, utc_timestamp(), utc_timestamp(), utc_timestamp())`,
      [id, email, role]
    );
    profile = await one<Profile>("select * from profiles where id = ?", [id]);
  }

  await exec("update auth_otps set used_at = utc_timestamp() where id = ?", [otp.id]);
  await exec(
    "update profiles set email_verified_at = coalesce(email_verified_at, utc_timestamp()), last_login_at = utc_timestamp(), last_seen_at = utc_timestamp() where id = ?",
    [profile!.id]
  );
  await createSession(profile!.id, "otp");
  return profile!;
}

export async function createSession(userId: string, authMethod: "otp" | "password" | "share_token" | "system" = "otp", ipAddress?: string | null, userAgent?: string | null) {
  const rawSession = crypto.randomBytes(32).toString("base64url");
  await exec(
    `insert into sessions
      (id, user_id, token_hash, ip_address, user_agent, auth_method, expires_at, created_at)
     values (?, ?, ?, ?, ?, ?, date_add(utc_timestamp(), interval ? day), utc_timestamp())`,
    [crypto.randomUUID(), userId, hash(rawSession), ipAddress || null, userAgent || null, authMethod, sessionDays()]
  );
  cookies().set(SESSION_COOKIE, rawSession, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: sessionDays() * 24 * 60 * 60
  });
}

export async function getSessionProfileFromToken(rawSession?: string | null) {
  if (!rawSession) return null;
  return one<Profile>(
    `select p.*
     from sessions s
     join profiles p on p.id = s.user_id
     where s.token_hash = ?
       and s.expires_at >= utc_timestamp()
       and s.revoked_at is null
       and p.status = 'active'
     limit 1`,
    [hash(rawSession)]
  );
}

export async function getSessionProfile() {
  return getSessionProfileFromToken(cookies().get(SESSION_COOKIE)?.value);
}

export async function signOut() {
  const rawSession = cookies().get(SESSION_COOKIE)?.value;
  if (rawSession) await exec("update sessions set revoked_at = utc_timestamp() where token_hash = ?", [hash(rawSession)]);
  cookies().delete(SESSION_COOKIE);
}

export async function verifyPasswordLogin(emailInput: string, password: string, ipAddress?: string | null, userAgent?: string | null) {
  const email = emailInput.trim().toLowerCase();
  const profile = await one<Profile>("select * from profiles where email = ? and status = 'active'", [email]);
  const credential = profile ? await one<any>("select * from user_password_credentials where user_id = ?", [profile.id]) : null;

  async function logAttempt(success: boolean, failureReason?: string) {
    await exec(
      `insert into login_attempts
        (id, email, user_id, login_method, success, failure_reason, ip_address, user_agent, created_at)
       values (?, ?, ?, 'password', ?, ?, ?, ?, utc_timestamp())`,
      [crypto.randomUUID(), email, profile?.id || null, success ? 1 : 0, failureReason || null, ipAddress || null, userAgent || null]
    );
  }

  if (!profile || !credential) {
    await logAttempt(false, "credentials_not_found");
    throw new Error("Invalid email or password");
  }
  if (credential.locked_until && new Date(credential.locked_until) > new Date()) {
    await logAttempt(false, "account_locked");
    throw new Error("Password login is temporarily locked");
  }
  if (credential.password_algorithm !== "bcrypt") {
    await logAttempt(false, "unsupported_password_algorithm");
    throw new Error("Password login is not configured for this account");
  }

  const valid = await bcrypt.compare(password, credential.password_hash);
  if (!valid) {
    const failedAttempts = Number(credential.failed_login_attempts || 0) + 1;
    const lockLimit = Number(process.env.PASSWORD_FAILED_ATTEMPT_LIMIT || 5);
    const lockMinutes = Number(process.env.PASSWORD_LOCK_MINUTES || 30);
    await exec(
      "update user_password_credentials set failed_login_attempts = ?, locked_until = case when ? >= ? then date_add(utc_timestamp(), interval ? minute) else locked_until end where user_id = ?",
      [failedAttempts, failedAttempts, lockLimit, lockMinutes, profile.id]
    );
    await logAttempt(false, "invalid_password");
    throw new Error("Invalid email or password");
  }

  await exec(
    "update user_password_credentials set failed_login_attempts = 0, locked_until = null, last_password_login_at = utc_timestamp() where user_id = ?",
    [profile.id]
  );
  await exec("update profiles set last_login_at = utc_timestamp(), last_seen_at = utc_timestamp() where id = ?", [profile.id]);
  await logAttempt(true);
  await createSession(profile.id, "password", ipAddress, userAgent);
  return profile;
}

export async function setUserPassword(userId: string, password: string, changedBy?: string | null, mustChangePassword = false) {
  if (password.length < Number(process.env.PASSWORD_MIN_LENGTH || 10)) {
    throw new Error(`Password must be at least ${process.env.PASSWORD_MIN_LENGTH || 10} characters`);
  }
  const passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_ROUNDS || 12));
  const existing = await one<{ user_id: string; password_hash: string; password_algorithm: string }>(
    "select user_id, password_hash, password_algorithm from user_password_credentials where user_id = ?",
    [userId]
  );
  if (existing) {
    await exec(
      "insert into password_history (id, user_id, password_hash, password_algorithm, changed_by, changed_at) values (?, ?, ?, ?, ?, utc_timestamp())",
      [crypto.randomUUID(), userId, existing.password_hash, existing.password_algorithm, changedBy || null]
    );
    await exec(
      `update user_password_credentials
       set password_hash = ?, password_algorithm = 'bcrypt', password_changed_at = utc_timestamp(),
           must_change_password = ?, failed_login_attempts = 0, locked_until = null, updated_by = ?
       where user_id = ?`,
      [passwordHash, mustChangePassword ? 1 : 0, changedBy || null, userId]
    );
  } else {
    await exec(
      `insert into user_password_credentials
        (user_id, password_hash, password_algorithm, must_change_password, created_by, updated_by, created_at, updated_at)
       values (?, ?, 'bcrypt', ?, ?, ?, utc_timestamp(), utc_timestamp())`,
      [userId, passwordHash, mustChangePassword ? 1 : 0, changedBy || null, changedBy || null]
    );
  }
}
