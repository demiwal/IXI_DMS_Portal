import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function ShareVerifyPage() {
  return <main className="mx-auto max-w-xl p-6"><Card title="Verify Access"><p className="text-sm text-slate-600">Recipient verification is ready for Phase 2. For MVP, valid token links open the shared document route.</p></Card></main>;
}
