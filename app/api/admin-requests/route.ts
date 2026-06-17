import { createClient } from "@/lib/supabase/server";
import { createAuditLog } from "@/lib/audit";
import { fail, getIp, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";

export async function GET() {
  const profile = await requireProfile();
  const supabase = createClient();
  let query = supabase.from("admin_requests").select("*").order("created_at", { ascending: false });
  if (profile.role !== "superadmin") query = query.eq("user_id", profile.id);
  const { data, error } = await query;
  if (error) return fail("ADMIN_REQUEST_LIST_FAILED", error.message, 400);
  return ok({ requests: data || [] });
}

export async function POST(request: Request) {
  const profile = await requireProfile();
  const { reason } = await request.json();
  const supabase = createClient();
  const { data, error } = await supabase.from("admin_requests").insert({ user_id: profile.id, reason }).select("*").single();
  if (error) return fail("ADMIN_REQUEST_FAILED", error.message, 400);
  await createAuditLog({ actor_user_id: profile.id, actor_role: profile.role, action: "admin_request_created", ip_address: getIp(request), user_agent: request.headers.get("user-agent") });
  return ok({ request: data });
}
