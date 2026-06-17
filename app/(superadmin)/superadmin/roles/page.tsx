import { Card } from "@/components/ui";
import { requireRole } from "@/lib/auth";

export default async function RolesPage() {
  await requireRole(["superadmin"]);
  return <Card title="Role Management"><p className="text-sm text-slate-600">Roles are managed from User Management. Keep at least one Superadmin active at all times.</p></Card>;
}
