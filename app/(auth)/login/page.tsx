import { LoginForm } from "@/components/forms";
import { IxiLogo } from "@/components/logo";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen place-items-center bg-ixi-mist p-4">
      <section className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-8 flex justify-center"><IxiLogo /></div>
        <h1 className="text-center text-2xl font-bold text-ixi-ink">Login with Email OTP</h1>
        <p className="mt-2 text-center text-sm text-slate-500">Secure access for IXI Document Management Portal.</p>
        <div className="mt-6"><LoginForm /></div>
      </section>
    </main>
  );
}
