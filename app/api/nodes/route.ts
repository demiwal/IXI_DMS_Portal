import { createClient } from "@/lib/supabase/server";
import { fail, ok } from "@/lib/http";
import { requireProfile } from "@/lib/auth";

function slugify(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export async function GET() {
  const supabase = createClient();
  const { data, error } = await supabase.from("document_node_tree_with_counts").select("*");
  if (error) return fail("NODE_LIST_FAILED", error.message, 400);
  return ok({ nodes: data || [] });
}

export async function POST(request: Request) {
  const profile = await requireProfile();
  if (profile.role === "user") return fail("PERMISSION_DENIED", "Only Admin/Superadmin can create nodes", 403);
  const input = await request.json();
  const name = String(input.name || "").trim();
  if (!name) return fail("VALIDATION_ERROR", "Node name is required");
  const supabase = createClient();
  const { data, error } = await supabase.from("document_nodes").insert({
    name,
    slug: slugify(String(input.slug || name)),
    parent_id: input.parent_id || null,
    node_kind: input.node_kind || "folder",
    description: input.description || null,
    created_by: profile.id
  }).select("*").single();
  if (error) return fail("NODE_CREATE_FAILED", error.message, 400);
  return ok({ node: data });
}
