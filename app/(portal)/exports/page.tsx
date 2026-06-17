import { ExportForm } from "@/components/forms";
import { Card, EmptyState } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function ExportsPage() {
  await requireRole(["admin", "superadmin"]);
  const supabase = createClient();
  const { data } = await supabase.from("export_jobs").select("*").order("created_at", { ascending: false }).limit(50);
  return (
    <div className="space-y-6">
      <Card title="Create Export Job"><ExportForm /></Card>
      <Card title="Export Jobs">
        {!data?.length ? <EmptyState title="No export jobs created yet." /> : <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left"><th className="py-2">Title</th><th>Format</th><th>Status</th><th>Created</th></tr></thead><tbody>{data.map((j: any) => <tr className="border-b" key={j.id}><td className="py-2">{j.title}</td><td>{j.export_format}</td><td>{j.status}</td><td>{new Date(j.created_at).toLocaleString()}</td></tr>)}</tbody></table></div>}
      </Card>
    </div>
  );
}
