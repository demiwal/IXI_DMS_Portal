import { createClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/http";

export async function POST(request: Request) {
  const { email } = await request.json();
  if (!email) return fail("VALIDATION_ERROR", "Email is required");
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true }
  });
  if (error) return fail("OTP_SEND_FAILED", error.message, 400);
  return ok({ message: "OTP sent" });
}
