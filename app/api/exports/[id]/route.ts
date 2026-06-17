import { createClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/http";
import { requireRole } from "@/lib/auth";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  await requireRole(["admin", "superadmin"]);
  const supabase = createClient();
  const { data, error } = await supabase.from("export_jobs").select("*").eq("id", params.id).single();
  if (error) return fail("EXPORT_NOT_FOUND", error.message, 404);
  return ok({ job: data });
}
