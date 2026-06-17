import { createClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/http";

export async function GET() {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return fail("UNAUTHENTICATED", "Please login", 401);
  const { data, error } = await supabase.from("profiles").select("*").eq("id", userData.user.id).single();
  if (error) return fail("NOT_FOUND", error.message, 404);
  return ok({ profile: data });
}

export async function PATCH(request: Request) {
  const supabase = createClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return fail("UNAUTHENTICATED", "Please login", 401);
  const input = await request.json();
  const payload = {
    full_name: input.full_name || null,
    mobile: input.mobile || null,
    organization_name: input.organization_name || null,
    state: input.state || null,
    district: input.district || null,
    address: input.address || null,
    profile_completed: Boolean(input.full_name)
  };
  const { data, error } = await supabase.from("profiles").update(payload).eq("id", userData.user.id).select("*").single();
  if (error) return fail("PROFILE_UPDATE_FAILED", error.message, 400);
  return ok({ profile: data });
}
