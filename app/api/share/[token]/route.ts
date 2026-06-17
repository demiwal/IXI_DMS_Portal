import { createAdminClient } from "@/lib/supabase/admin";
import { hashShareToken } from "@/lib/share-token";
import { fail, ok } from "@/lib/http";

export async function GET(_: Request, { params }: { params: { token: string } }) {
  const admin = createAdminClient();
  const { data } = await admin.from("document_shares").select("*, documents(title)").eq("share_token_hash", hashShareToken(params.token)).maybeSingle();
  if (!data || data.revoked_at) return fail("SHARE_REVOKED", "This share link is not active", 404);
  if (data.expires_at && new Date(data.expires_at) < new Date()) return fail("SHARE_EXPIRED", "This share link has expired", 410);
  return ok({ share: { id: data.id, document_id: data.document_id, title: data.documents?.title, can_download: data.can_download, can_print: data.can_print } });
}
