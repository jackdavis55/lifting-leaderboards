"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { moderationStatuses, requireAdmin } from "@/lib/member/admin";
import { readPage } from "@/lib/ranking/query";

const decision = z.object({
  attempt: z.uuid(),
  action: z.enum(["verified", "rejected"]),
  reason: z.string().trim().min(1).max(500),
  queue: z.enum(moderationStatuses),
  page: z.string(),
});

export async function moderateAttempt(form: FormData) {
  const { client } = await requireAdmin();
  const parsed = decision.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/admin?result=invalid");
  const { attempt, action, reason, queue, page } = parsed.data;
  const { error } = await client.rpc("moderate_attempt", {
    p_attempt: attempt, p_status: action, p_reason: reason,
  });
  redirect(`/admin?queue=${queue}&page=${readPage(page)}&result=${error ? "unavailable" : "saved"}`);
}
