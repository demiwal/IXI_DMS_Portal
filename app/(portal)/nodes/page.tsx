import { NodeForm } from "@/components/forms";
import { Badge, Card, EmptyState } from "@/components/ui";
import { requireProfile } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function NodesPage() {
  const profile = await requireProfile();
  const supabase = createClient();
  const { data: nodes } = await supabase.from("document_node_tree_with_counts").select("*");
  const rows = nodes || [];
  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Folder / Branch / Class Tree</h1><p className="text-sm text-slate-500">Generic hierarchy for any document purpose.</p></div>
      {profile.role !== "user" && <Card title="Create Node"><NodeForm nodes={rows} /></Card>}
      <Card title="Hierarchy">
        {rows.length === 0 ? <EmptyState title="No folders created yet." body="Create a main folder to organize documents." /> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left"><th className="py-2">Name</th><th>Type</th><th>Path</th><th>Docs</th><th>Status</th></tr></thead>
              <tbody>{rows.map((n: any) => (
                <tr key={n.id} className="border-b">
                  <td className="py-2 font-semibold" style={{ paddingLeft: `${Math.min(n.level || 0, 6) * 18}px` }}>{n.name}</td>
                  <td><Badge tone="slate">{n.node_kind}</Badge></td>
                  <td className="text-slate-500">{n.full_path}</td>
                  <td>{n.total_documents || 0}</td>
                  <td>{n.is_active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
