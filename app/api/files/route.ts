import fs from "fs";
import { stat } from "fs/promises";
import path from "path";
import { NextResponse } from "next/server";
import { absoluteStoragePath, verifySignedStoragePath } from "@/lib/storage";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const storagePath = url.searchParams.get("path") || "";
  const expires = url.searchParams.get("expires") || "";
  const sig = url.searchParams.get("sig") || "";
  if (!storagePath || !expires || !sig || !verifySignedStoragePath(storagePath, expires, sig)) {
    return NextResponse.json({ ok: false, message: "File link is invalid or expired" }, { status: 403 });
  }
  const filePath = absoluteStoragePath(storagePath);
  const info = await stat(filePath).catch(() => null);
  if (!info?.isFile()) {
    return NextResponse.json({ ok: false, message: "File not found" }, { status: 404 });
  }
  const stream = fs.createReadStream(filePath);
  const name = path.basename(filePath);
  return new NextResponse(stream as any, {
    headers: {
      "content-type": "application/octet-stream",
      "content-length": String(info.size),
      "content-disposition": `inline; filename="${name.replaceAll('"', "")}"`
    }
  });
}
