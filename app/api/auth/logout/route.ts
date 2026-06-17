import { redirect } from "next/navigation";
import { signOut } from "@/lib/hostinger/auth";

export async function POST() {
  await signOut();
  redirect("/login");
}
