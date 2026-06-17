import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { siteUrl } from "@/lib/env";

const uploadRoot = process.env.HOSTINGER_UPLOAD_DIR || path.join(process.cwd(), "private_uploads");

function signingSecret() {
  const secret = process.env.FILE_SIGNING_SECRET || process.env.NEXTAUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("Missing FILE_SIGNING_SECRET");
  }
  return secret || "change-this-file-signing-secret";
}

export function absoluteStoragePath(storagePath: string) {
  const safePath = storagePath.replace(/^\/+/, "").replace(/\.\./g, "");
  return path.join(uploadRoot, safePath);
}

export function signStoragePath(storagePath: string, expiresIn = 120) {
  const expires = Math.floor(Date.now() / 1000) + expiresIn;
  const payload = `${storagePath}.${expires}`;
  const sig = crypto.createHmac("sha256", signingSecret()).update(payload).digest("hex");
  const params = new URLSearchParams({ path: storagePath, expires: String(expires), sig });
  return `${siteUrl}/api/files?${params.toString()}`;
}

export function verifySignedStoragePath(storagePath: string, expires: string, sig: string) {
  if (Number(expires) < Math.floor(Date.now() / 1000)) return false;
  const payload = `${storagePath}.${expires}`;
  const expected = crypto.createHmac("sha256", signingSecret()).update(payload).digest("hex");
  if (expected.length !== sig.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
}

export async function createSignedFileUrl(path: string, expiresIn = 120) {
  return signStoragePath(path, expiresIn);
}

export async function createSignedUploadUrl(path: string) {
  return { signedUrl: "", token: "", path };
}

export async function fileExists(path: string) {
  try {
    await fs.access(absoluteStoragePath(path));
    return true;
  } catch {
    return false;
  }
}

export async function savePrivateFile(storagePath: string, file: File) {
  const target = absoluteStoragePath(storagePath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  const bytes = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(target, bytes);
  return { size: bytes.length, checksumSha256: crypto.createHash("sha256").update(bytes).digest("hex") };
}
