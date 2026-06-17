import { UploadForm } from "@/components/forms";
import { Card } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function UploadPage() {
  await requireRole(["admin", "superadmin"]);
  const supabase = createClient();
  const [{ data: nodes }, { data: types }, { data: statuses }] = await Promise.all([
    supabase.from("document_node_tree").select("id,name,full_path").eq("is_active", true),
    supabase.from("document_types").select("id,name").eq("is_active", true).order("sort_order"),
    supabase.from("document_statuses").select("id,name").eq("is_active", true).order("sort_order")
  ]);
  return <Card title="Upload Document"><UploadForm nodes={nodes || []} types={types || []} statuses={statuses || []} /></Card>;
}
