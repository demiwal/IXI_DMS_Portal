import { createClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/http";
import { requireRole } from "@/lib/auth";

export async function GET() {
  await requireRole(["superadmin"]);
  const supabase = createClient();
  const { data, error } = await supabase.from("profiles_safe").select("*").order("created_at", { ascending: false }).limit(100);
  if (error) return fail("USER_LIST_FAILED", error.message, 400);
  return ok({ users: data || [] });
}
