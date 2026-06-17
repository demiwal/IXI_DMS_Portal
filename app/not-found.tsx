import { Card, SecondaryLink } from "@/components/ui";

export default function NotFoundPage() {
  return <main className="grid min-h-screen place-items-center p-6"><Card title="Not Found"><p className="mb-4 text-sm text-slate-600">The requested page or document could not be found.</p><SecondaryLink href="/dashboard">Go to Dashboard</SecondaryLink></Card></main>;
}
