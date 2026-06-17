import { Card, SecondaryLink } from "@/components/ui";

export default function AccessDeniedPage() {
  return <main className="grid min-h-screen place-items-center p-6"><Card title="Access Denied"><p className="mb-4 text-sm text-slate-600">You do not have permission to access this page or document.</p><SecondaryLink href="/dashboard">Go to Dashboard</SecondaryLink></Card></main>;
}
