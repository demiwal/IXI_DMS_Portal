import { Card } from "@/components/ui";
import { getDocumentPermissions } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";

export default async function EditDocumentPage({ params }: { params: { id: string } }) {
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canEdit) notFound();
  const supabase = createClient();
  const { data: doc } = await supabase.from("documents").select("*").eq("id", params.id).single();
  return (
    <Card title="Edit Document">
      <form action={`/api/documents/${params.id}`} method="post" className="grid gap-3">
        <input name="_method" value="PATCH" type="hidden" />
        <input name="title" defaultValue={doc?.title} className="rounded-md border px-3 py-2" />
        <textarea name="description" defaultValue={doc?.description} className="rounded-md border px-3 py-2" />
        <select name="visibility" defaultValue={doc?.visibility} className="rounded-md border px-3 py-2"><option>private</option><option>unlisted</option><option>public</option></select>
        <button className="rounded-md bg-ixi-blue px-4 py-2 font-semibold text-white">Save Changes</button>
      </form>
    </Card>
  );
}
