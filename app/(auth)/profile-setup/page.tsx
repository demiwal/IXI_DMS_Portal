import { ProfileForm } from "@/components/forms";
import { Card } from "@/components/ui";
import { requireProfile } from "@/lib/auth";

export default async function ProfileSetupPage() {
  const profile = await requireProfile();
  return (
    <main className="mx-auto min-h-screen max-w-2xl p-4 sm:p-8">
      <Card title="Complete Profile Setup">
        <p className="mb-5 text-sm text-slate-500">Please complete your basic profile. Role and account status are controlled by Superadmin.</p>
        <ProfileForm profile={profile} />
      </Card>
    </main>
  );
}
