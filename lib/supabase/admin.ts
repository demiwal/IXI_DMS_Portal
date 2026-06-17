import { HostingerClient } from "@/lib/hostinger/client";

export function createAdminClient() {
  return new HostingerClient();
}
