import { notFound } from "next/navigation";
import { requireMember } from "@/lib/supabase/server";

export async function requireAdmin() {
  const member = await requireMember();
  const { data, error } = await member.client.rpc("is_admin");
  if (error || data !== true) notFound();
  return member;
}

export const moderationStatuses = ["submitted", "verified", "rejected"] as const;
export const moderationLabels = { submitted: "Awaiting review", verified: "Approved", rejected: "Rejected" } as const;
