import { createClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/http";
import { requireRole } from "@/lib/auth";

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const profile = await requireRole(["admin", "superadmin"]);
  const input = await request.json();
  const supabase = createClient();
  const { data, error } = await supabase.from("document_nodes").update({ ...input, updated_by: profile.id }).eq("id", params.id).select("*").single();
  if (error) return fail("NODE_UPDATE_FAILED", error.message, 400);
  return ok({ node: data });
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  await requireRole(["admin", "superadmin"]);
  const supabase = createClient();
  const { error } = await supabase.from("document_nodes").delete().eq("id", params.id);
  if (error) return fail("NODE_DELETE_FAILED", error.message, 400);
  return ok({});
}
