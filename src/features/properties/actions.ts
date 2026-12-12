"use server";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { supabaseConfig } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const input = z.object({
  propertyId: z.uuid(),
  fileName: z.string().min(1).max(180),
  contentType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  bytes: z
    .number()
    .int()
    .positive()
    .max(8 * 1024 * 1024),
  data: z.string().min(1),
});

export async function uploadPropertyImage(raw: unknown) {
  const parsed = input.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false as const,
      message: "Choose a JPG, PNG or WebP image up to 8 MB.",
    };
  const config = supabaseConfig();
  if (!config)
    return {
      ok: false as const,
      message: "Image uploads require the Supabase workspace.",
    };
  const client = await createSupabaseServerClient();
  const { data: claims } = await client.auth.getClaims();
  const actor = claims?.claims?.sub;
  if (!actor)
    return { ok: false as const, message: "Sign in to upload images." };
  const { data: membership } = await client
    .from("agency_members")
    .select("agency_id")
    .eq("user_id", actor)
    .maybeSingle();
  if (!membership)
    return {
      ok: false as const,
      message: "Your agency membership could not be verified.",
    };
  const access = await client.rpc("assert_workspace_mutation");
  if (access.error)
    return {
      ok: false as const,
      message: "Your subscription does not allow image changes right now.",
    };
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!secret)
    return { ok: false as const, message: "Image storage is not configured." };
  const service = createClient(config.url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const ext = parsed.data.contentType.split("/")[1];
  const path = `${membership.agency_id}/${parsed.data.propertyId}/${crypto.randomUUID()}.${ext}`;
  const binary = Buffer.from(parsed.data.data, "base64");
  const uploaded = await service.storage
    .from("property-images")
    .upload(path, binary, {
      contentType: parsed.data.contentType,
      upsert: false,
    });
  if (uploaded.error)
    return { ok: false as const, message: "The image could not be uploaded." };
  const saved = await service
    .from("property_images")
    .insert({
      agency_id: membership.agency_id,
      property_id: parsed.data.propertyId,
      storage_path: path,
      alt: parsed.data.fileName,
    })
    .select("id,storage_path,alt")
    .single();
  if (saved.error) {
    await service.storage.from("property-images").remove([path]);
    return {
      ok: false as const,
      message: `The image metadata could not be saved (${saved.error.code ?? "database error"}). ${saved.error.message}`,
    };
  }
  return { ok: true as const, image: saved.data };
}

export async function getPropertyImages(propertyId: string) {
  const parsed = z.uuid().safeParse(propertyId);
  if (!parsed.success) return [];
  const config = supabaseConfig();
  if (!config) return [];
  const client = await createSupabaseServerClient();
  const { data: claims } = await client.auth.getClaims();
  if (!claims?.claims?.sub) return [];
  const { data: membership } = await client
    .from("agency_members")
    .select("agency_id")
    .eq("user_id", claims.claims.sub)
    .maybeSingle();
  if (!membership || !process.env.SUPABASE_SECRET_KEY) return [];
  const access = await client
    .from("properties")
    .select("id")
    .eq("id", parsed.data)
    .eq("agency_id", membership.agency_id)
    .maybeSingle();
  if (access.error || !access.data) return [];
  const service = createClient(config.url, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data } = await service
    .from("property_images")
    .select("storage_path,alt,display_order")
    .eq("agency_id", membership.agency_id)
    .eq("property_id", parsed.data)
    .order("display_order");
  if (!data) return [];
  return (
    await Promise.all(
      data.map(async (image) => {
        const transformed = await service.storage
          .from("property-images")
          .createSignedUrl(image.storage_path, 3600, {
            transform: {
              width: 1200,
              height: 900,
              resize: "contain",
              quality: 78,
            },
          });
        const signed =
          transformed.error !== null
            ? await service.storage
                .from("property-images")
                .createSignedUrl(image.storage_path, 3600)
            : transformed;
        return signed.data?.signedUrl
          ? {
              url: signed.data.signedUrl,
              alt: image.alt,
              storagePath: image.storage_path,
            }
          : null;
      }),
    )
  ).filter(Boolean) as { url: string; alt: string; storagePath: string }[];
}

export async function deletePropertyImage(storagePath: string) {
  if (!storagePath || storagePath.includes(".."))
    return { ok: false as const, message: "Invalid image." };
  const config = supabaseConfig();
  if (!config || !process.env.SUPABASE_SECRET_KEY)
    return { ok: false as const, message: "Image storage is not configured." };
  const client = await createSupabaseServerClient();
  const { data: claims } = await client.auth.getClaims();
  if (!claims?.claims?.sub)
    return { ok: false as const, message: "Sign in to manage images." };
  const { data: membership } = await client
    .from("agency_members")
    .select("agency_id")
    .eq("user_id", claims.claims.sub)
    .maybeSingle();
  if (!membership || !storagePath.startsWith(`${membership.agency_id}/`))
    return { ok: false as const, message: "Image access denied." };
  const access = await client.rpc("assert_workspace_mutation");
  if (access.error)
    return {
      ok: false as const,
      message: "Your subscription does not allow image changes right now.",
    };
  const service = createClient(config.url, process.env.SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const removed = await service.storage
    .from("property-images")
    .remove([storagePath]);
  if (removed.error)
    return {
      ok: false as const,
      message: "The image file could not be removed.",
    };
  const deleted = await service
    .from("property_images")
    .delete()
    .eq("agency_id", membership.agency_id)
    .eq("storage_path", storagePath);
  if (deleted.error)
    return {
      ok: false as const,
      message: "The image record could not be removed.",
    };
  return { ok: true as const };
}
