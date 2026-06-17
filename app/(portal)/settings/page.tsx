import { Card } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function SettingsPage() {
  await requireRole(["superadmin"]);
  const supabase = createClient();
  const { data } = await supabase.from("portal_settings").select("*").order("key");
  return (
    <Card title="Settings">
      <div className="grid gap-4">
        {data?.map((setting: any) => <form key={setting.key} action={`/api/settings/${setting.key}`} method="post" className="rounded-md border p-4">
          <input type="hidden" name="_method" value="PATCH" />
          <div className="font-semibold">{setting.key}</div>
          <p className="text-sm text-slate-500">{setting.description}</p>
          <textarea name="value" defaultValue={JSON.stringify(setting.value, null, 2)} className="mt-3 min-h-32 w-full rounded-md border px-3 py-2 font-mono text-xs" />
          <button className="mt-3 rounded-md bg-ixi-blue px-3 py-2 text-sm font-semibold text-white">Save</button>
        </form>)}
      </div>
    </Card>
  );
}
