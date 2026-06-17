import { HostingerClient } from "@/lib/hostinger/client";

export function createClient() {
  return new HostingerClient();
}
