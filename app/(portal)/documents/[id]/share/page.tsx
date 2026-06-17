import { ShareForm } from "@/components/forms";
import { Card } from "@/components/ui";
import { getDocumentPermissions } from "@/lib/permissions";
import { notFound } from "next/navigation";

export default async function SharePage({ params }: { params: { id: string } }) {
  const perms = await getDocumentPermissions(params.id);
  if (!perms.canShare) notFound();
  return <Card title="Share Document"><ShareForm documentId={params.id} /></Card>;
}
