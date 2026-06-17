import { Card } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function UsersPage() {
  await requireRole(["superadmin"]);
  const supabase = createClient();
  const { data } = await supabase.from("profiles_safe").select("*").order("created_at", { ascending: false });
  return (
    <Card title="User Management">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th className="py-2">Name</th>
              <th>Email</th>
              <th>Role</th>
              <th>Status</th>
              <th>Password</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {data?.map((u: any) => (
              <tr key={u.id} className="border-b align-top">
                <td className="py-3">{u.full_name || "-"}</td>
                <td className="py-3">{u.email}</td>
                <td className="py-3">{u.role}</td>
                <td className="py-3">{u.status}</td>
                <td className="py-3">{u.has_password ? "Enabled" : "Not set"}</td>
                <td className="space-y-2 py-3">
                  <form action={`/api/users/${u.id}/role`} method="post" className="flex flex-wrap gap-2">
                    <select name="role" defaultValue={u.role} className="rounded border px-2 py-1">
                      <option>user</option>
                      <option>admin</option>
                      <option>superadmin</option>
                    </select>
                    <button className="rounded bg-ixi-blue px-2 py-1 text-white">Save Role</button>
                  </form>
                  <form action={`/api/users/${u.id}/password`} method="post" className="flex flex-wrap items-center gap-2">
                    <input name="password" type="password" placeholder="New password" className="w-40 rounded border px-2 py-1" />
                    <label className="text-xs"><input name="must_change_password" type="checkbox" /> Must change</label>
                    <button className="rounded border px-2 py-1">Set Password</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
