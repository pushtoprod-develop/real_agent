"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const paymentInput = z.object({
  requestId: z.uuid(),
  paymentReference: z.string().trim().min(3).max(160),
  amountMinor: z.coerce.number().int().positive(),
  paymentReceivedAt: z.string().min(1),
  paymentNotes: z.string().max(500),
});

function adminResult(
  error: { code?: string; message?: string } | null,
  requestId?: string,
) {
  if (!error) return;
  const path = requestId ? `/admin/billing/${requestId}` : "/admin/billing";
  const message = error.message?.toLowerCase() ?? "";
  const reason =
    error.code === "22023" && message.includes("amount does not match")
      ? "amount"
      : error.code === "23505"
        ? "duplicate"
        : error.code === "42501"
          ? "denied"
          : error.code === "22023"
            ? "invalid"
            : (error.code ?? "operation");
  redirect(`${path}?error=${encodeURIComponent(reason)}`);
}

export async function verifyManualPayment(form: FormData) {
  const parsed = paymentInput.safeParse({
    requestId: form.get("requestId"),
    paymentReference: form.get("paymentReference"),
    amountMinor: form.get("amountMinor"),
    paymentReceivedAt: form.get("paymentReceivedAt"),
    paymentNotes: form.get("paymentNotes"),
  });
  if (!parsed.success) redirect("/admin/billing?error=invalid");
  const receivedAt = new Date(parsed.data.paymentReceivedAt);
  if (!Number.isFinite(receivedAt.getTime()) || receivedAt > new Date())
    redirect("/admin/billing?error=invalid-date");
  const client = await createSupabaseServerClient();
  const { error } = await client.rpc("admin_verify_manual_payment", {
    target_request: parsed.data.requestId,
    payment_reference: parsed.data.paymentReference,
    received_amount_minor: parsed.data.amountMinor,
    payment_received_at: receivedAt.toISOString(),
    payment_notes: parsed.data.paymentNotes,
  });
  adminResult(error, parsed.data.requestId);
  revalidatePath("/admin/billing");
  revalidatePath(`/admin/billing/${parsed.data.requestId}`);
  redirect("/admin/billing?updated=payment");
}

export async function rejectBillingRequest(form: FormData) {
  const requestId = z.uuid().safeParse(form.get("requestId"));
  const reason = z
    .string()
    .trim()
    .min(3)
    .max(500)
    .safeParse(form.get("reason"));
  if (!requestId.success || !reason.success)
    redirect("/admin/billing?error=invalid");
  const client = await createSupabaseServerClient();
  const { error } = await client.rpc("admin_reject_billing_request", {
    target_request: requestId.data,
    rejection_reason: reason.data,
  });
  adminResult(error, requestId.data);
  revalidatePath("/admin/billing");
  revalidatePath(`/admin/billing/${requestId.data}`);
  redirect("/admin/billing?updated=rejected");
}

export async function setSubscriptionState(form: FormData) {
  const agencyId = z.uuid().safeParse(form.get("agencyId"));
  const action = z
    .enum(["CANCEL_AT_PERIOD_END", "SUSPEND", "REACTIVATE"])
    .safeParse(form.get("action"));
  const reason = z
    .string()
    .trim()
    .min(3)
    .max(500)
    .safeParse(form.get("reason"));
  if (!agencyId.success || !action.success || !reason.success)
    redirect("/admin/billing?error=invalid");
  const client = await createSupabaseServerClient();
  const { error } = await client.rpc("admin_set_subscription_state", {
    target_agency: agencyId.data,
    requested_action: action.data,
    action_reason: reason.data,
  });
  adminResult(error);
  revalidatePath("/admin/billing");
  redirect("/admin/billing?updated=subscription");
}
