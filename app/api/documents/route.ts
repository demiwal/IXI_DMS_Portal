import { createClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/http";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const supabase = createClient();
  let query = supabase
    .from("documents")
    .select("*, document_nodes(name), document_types(name), document_statuses(name)")
    .eq("is_deleted", false)
    .eq("is_upload_complete", true)
    .order("created_at", { ascending: false });
  const q = url.searchParams.get("q");
  if (q) query = query.textSearch("search_vector", q, { type: "websearch" });
  for (const key of ["node_id", "document_type_id", "document_status_id", "visibility"]) {
    const value = url.searchParams.get(key);
    if (value) query = query.eq(key, value);
  }
  const { data, error } = await query.limit(100);
  if (error) return fail("DOCUMENT_LIST_FAILED", error.message, 400);
  return ok({ documents: data || [] });
}
