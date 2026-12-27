"use server";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { supabaseConfig } from "@/lib/supabase/config";
import {
  propertyInputSchema,
  propertySchema,
} from "@/features/properties/schema";
import { duplicatePropertyMessage } from "@/features/properties/duplicates";
import { duplicateCustomerMessage } from "@/features/customers/duplicates";
import { followUpInput, followUpResult } from "@/features/follow-ups/schema";
import { followUpOperation } from "@/features/follow-ups/server";
import { bookingInput, outcomeInput } from "@/features/visits/schema";
import { visitOperation } from "@/features/visits/server";
import {
  customerInput,
  customerSchema,
  requirementInput,
  requirementSchema,
} from "@/features/customers/schema";

const operationSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("property-list") }),
  z.object({ type: z.literal("customer-list") }),
  z.object({ type: z.literal("property-create"), input: propertyInputSchema }),
  z.object({
    type: z.literal("property-update"),
    id: z.uuid(),
    input: propertyInputSchema,
  }),
  z.object({
    type: z.enum([
      "property-archive",
      "property-restore",
      "customer-archive",
      "customer-restore",
    ]),
    id: z.uuid(),
  }),
  z.object({ type: z.literal("customer-delete"), id: z.uuid() }),
  z.object({ type: z.literal("team-list") }),
  z.object({ type: z.literal("follow-up-list") }),
  z.object({ type: z.literal("visit-list") }),
  z.object({ type: z.literal("visit-book"), input: bookingInput }),
  z.object({
    type: z.literal("visit-record"),
    id: z.uuid(),
    input: outcomeInput,
  }),
  z.object({
    type: z.literal("follow-up-save"),
    customerId: z.uuid(),
    input: followUpInput,
    existing: z.uuid().optional(),
  }),
  z.object({
    type: z.literal("follow-up-complete"),
    id: z.uuid(),
    result: followUpResult,
    next: followUpInput.nullable(),
  }),
  z.object({ type: z.literal("customer-create"), input: customerInput }),
  z.object({
    type: z.literal("customer-update"),
    id: z.uuid(),
    input: customerInput,
  }),
  z.object({
    type: z.literal("customer-requirement"),
    id: z.uuid(),
    input: requirementInput,
  }),
  z.object({ type: z.literal("shortlist-list"), customerId: z.uuid() }),
  z.object({
    type: z.literal("shortlist-add"),
    customerId: z.uuid(),
    propertyId: z.uuid(),
  }),
  z.object({
    type: z.literal("shortlist-remove"),
    customerId: z.uuid(),
    propertyId: z.uuid(),
  }),
  z.object({ type: z.literal("shortlist-clear"), customerId: z.uuid() }),
]);
type Operation = z.input<typeof operationSchema>;
type Result = { ok: true; data: unknown } | { ok: false; message: string };

export async function workspaceAction(raw: Operation): Promise<Result> {
  const parsed = operationSchema.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Invalid request.",
    };
  const config = supabaseConfig();
  if (!config)
    return { ok: false, message: "Workspace access is unavailable." };
  const client = await createSupabaseServerClient();
  const { data: identity, error: authError } = await client.auth.getClaims();
  if (authError || !identity?.claims?.sub)
    return { ok: false, message: "Sign in to access your workspace." };
  const actor = identity.claims.sub;
  const { data: membership, error: membershipError } = await client
    .from("agency_members")
    .select("agency_id, role")
    .eq("user_id", actor)
    .maybeSingle();
  if (membershipError || !membership)
    return {
      ok: false,
      message: "Your agency membership could not be verified.",
    };
  const agency = membership.agency_id;
  const input = parsed.data;
  if (
    input.type === "follow-up-list" ||
    input.type === "follow-up-save" ||
    input.type === "follow-up-complete"
  )
    return followUpOperation(client, agency, input);
  if (
    input.type === "visit-list" ||
    input.type === "visit-book" ||
    input.type === "visit-record"
  )
    return visitOperation(client, agency, input);
  if (input.type === "team-list") {
    const { data, error } = await client.rpc("list_agency_team");
    const team = z
      .object({
        members: z.array(
          z.object({
            userId: z.uuid(),
            email: z.string().nullable(),
            displayName: z.string(),
          }),
        ),
      })
      .safeParse(data);
    return error || !team.success
      ? { ok: false, message: "The team could not be loaded." }
      : {
          ok: true,
          data: team.data.members.map((member) => ({
            id: member.userId,
            name: member.displayName || member.email || "Agent",
          })),
        };
  }
  if (input.type === "customer-delete") {
    if (membership.role !== "ADMIN")
      return {
        ok: false,
        message: "Only agency admins can permanently delete customers.",
      };
    // The database function repeats the admin and archived checks and deletes
    // everything in one transaction.
    const { error } = await client.rpc("delete_customer_permanently", {
      target_customer: input.id,
    });
    if (!error) return { ok: true, data: true };
    return {
      ok: false,
      message:
        error.code === "42501"
          ? "Only agency admins can permanently delete customers."
          : error.code === "P0002"
            ? "This record no longer exists."
            : error.code === "23514"
              ? "Archive this customer before deleting."
              : "The customer could not be deleted. Nothing was removed.",
    };
  }
  if (input.type.startsWith("shortlist-")) {
    const shortlist = input as {
      type: string;
      customerId: string;
      propertyId?: string;
    };
    if (shortlist.type === "shortlist-list") {
      const { data, error } = await client
        .from("shortlists")
        .select("property_id")
        .eq("agency_id", agency)
        .eq("customer_id", shortlist.customerId);
      return error
        ? {
            ok: false,
            message: `Shortlist could not be loaded (${error.code ?? "database"}). ${error.message}`,
          }
        : { ok: true, data: data.map((row) => row.property_id) };
    }
    if (shortlist.type === "shortlist-clear") {
      const { error } = await client.rpc("mutate_shortlist", {
        target_customer: shortlist.customerId,
        target_property: null,
        operation: "clear",
      });
      return error
        ? { ok: false, message: "Shortlist could not be cleared." }
        : { ok: true, data: true };
    }
    if (shortlist.type === "shortlist-add") {
      const { error } = await client.rpc("mutate_shortlist", {
        target_customer: shortlist.customerId,
        target_property: shortlist.propertyId ?? null,
        operation: "add",
      });
      return error
        ? { ok: false, message: "Property could not be shortlisted." }
        : { ok: true, data: true };
    }
    const { error } = await client.rpc("mutate_shortlist", {
      target_customer: shortlist.customerId,
      target_property: shortlist.propertyId ?? null,
      operation: "remove",
    });
    return error
      ? {
          ok: false,
          message: "Property could not be removed from the shortlist.",
        }
      : { ok: true, data: true };
  }
  // PostgREST applies a server-side row cap; fetch every page rather than
  // silently omitting records once an agency grows beyond that limit.
  async function readAll(
    table: "properties" | "customers" | "customer_requirements",
  ) {
    const rows: unknown[] = [];
    const pageSize = 1000;
    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await client
        .from(table)
        .select("data")
        .eq("agency_id", agency)
        .order("id")
        .range(offset, offset + pageSize - 1);
      if (error) return null;
      rows.push(...data.map((row) => row.data));
      if (data.length < pageSize) return rows;
    }
  }
  if (input.type === "property-list") {
    const data = await readAll("properties");
    if (!data) return { ok: false, message: "Properties could not be loaded." };
    const records = z.array(propertySchema).safeParse(data);
    return records.success
      ? { ok: true, data: records.data }
      : { ok: false, message: "Saved property data is invalid." };
  }
  if (input.type === "customer-list") {
    const [customers, requirements] = await Promise.all([
      readAll("customers"),
      readAll("customer_requirements"),
    ]);
    if (!customers || !requirements)
      return { ok: false, message: "Customers could not be loaded." };
    const people = z.array(customerSchema).safeParse(customers);
    const needs = z.array(requirementSchema).safeParse(requirements);
    if (!people.success || !needs.success)
      return { ok: false, message: "Saved customer data is invalid." };
    const active = new Map(
      needs.data.filter((r) => r.isActive).map((r) => [r.customerId, r]),
    );
    return {
      ok: true,
      data: people.data.map((customer) => ({
        customer,
        requirement: active.get(customer.id) ?? null,
      })),
    };
  }
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret)
    return { ok: false, message: "Workspace updates are not configured." };
  const service = createClient(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const isProperty = input.type.startsWith("property-");
  const operation = input.type.split("-")[1];
  const recordId = "id" in input ? input.id : crypto.randomUUID();
  const args = isProperty
    ? {
        actor,
        agency,
        record_id: recordId,
        operation,
        payload: "input" in input ? input.input : {},
      }
    : {
        actor,
        agency,
        record_id: recordId,
        operation,
        customer_payload:
          "input" in input && "customer" in input.input
            ? input.input.customer
            : {},
        requirement_payload:
          "input" in input
            ? "requirement" in input.input
              ? input.input.requirement
              : input.input
            : {},
      };
  const { data, error } = await service.rpc(
    isProperty ? "server_save_property" : "server_save_customer",
    args,
  );
  if (error) {
    if (error.code === "42501")
      return {
        ok: false,
        message: "Your agency membership does not allow this change.",
      };
    if (error.code === "P0002")
      return { ok: false, message: "This record no longer exists." };
    if (error.code === "23505")
      return {
        ok: false,
        message: isProperty
          ? duplicatePropertyMessage
          : duplicateCustomerMessage,
      };
    if (error.code === "23514")
      return { ok: false, message: "Restore this record before editing." };
    return {
      ok: false,
      message: "The record could not be saved. Please try again.",
    };
  }
  if (isProperty) {
    const record = propertySchema.safeParse(data);
    return record.success
      ? { ok: true, data: record.data }
      : { ok: false, message: "Saved property data is invalid." };
  }
  const record = z
    .object({
      customer: customerSchema,
      requirement: requirementSchema.nullable(),
    })
    .safeParse(data);
  return record.success
    ? { ok: true, data: record.data }
    : { ok: false, message: "Saved customer data is invalid." };
}
