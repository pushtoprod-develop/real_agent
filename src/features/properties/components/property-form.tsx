"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { useForm, useWatch, type RegisterOptions } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadingIndicator } from "@/components/ui/loading-indicator";
import { useDraftStorage } from "@/lib/use-draft-storage";
import {
  areaLabel,
  availabilityLabels,
  canFurnish,
  furnishingLabels,
  isResidential,
  propertyTypes,
  transactions,
} from "../constants";
import { exactRupees, formatPrice } from "../format";
import { propertyRepository } from "../repository";
import { uploadPropertyImage } from "../actions";
import { isSupabaseWorkspace } from "@/features/workspace/client";
import { Skeleton } from "@/components/ui/skeleton";
import {
  parseRupees,
  propertyInputSchema,
  type Property,
  type PropertyInput,
} from "../schema";
import {
  control,
  notifyInventory,
  panel,
  propertyErrorMessage,
  PropertyPlaceholder,
} from "./property-ui";

const PropertyImageManager = dynamic(
  () =>
    import("./property-image-manager").then(
      (module) => module.PropertyImageManager,
    ),
  {
    loading: () => <Skeleton className="h-28 w-full sm:col-span-2" />,
  },
);

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className={`${panel} min-w-0 p-4 sm:p-5`}>
      <legend className="px-2 font-semibold">{title}</legend>
      {description && (
        <p className="mb-4 text-sm text-muted-foreground">{description}</p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

const optionalNumber = (value: string) =>
  value === "" ? undefined : Number(value);

async function compressImage(file: File) {
  // Chrome and Firefox cannot open HEIC, the iPhone photo format.
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(
      `“${file.name}” can’t be opened in this browser. Please choose a JPG or PNG photo instead.`,
    );
  });
  const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser cannot process this image.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const encode = (type: string, quality: number) =>
    new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, type, quality),
    );
  let blob = await encode("image/webp", 0.8);
  // Safari cannot write WebP and returns a large PNG instead of null.
  if (blob?.type !== "image/webp") {
    // JPEG has no transparency; without this, clear areas turn black.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await encode("image/jpeg", 0.82);
  }
  if (!blob) throw new Error("The image could not be compressed.");
  const webp = blob.type === "image/webp";
  return {
    blob,
    contentType: webp ? "image/webp" : "image/jpeg",
    fileName: `${file.name.replace(/\.[^.]+$/, "")}.${webp ? "webp" : "jpg"}`,
  };
}

export function PropertyForm({ property }: { property?: Property }) {
  const router = useRouter();
  const formId = useId();
  const locked = useRef(false);
  // Survive a failed save so that a retry continues instead of starting over.
  const created = useRef<Property | null>(null);
  const uploaded = useRef(new WeakSet<File>());
  const [discardOpen, setDiscardOpen] = useState(false);
  const [status, setStatus] = useState("Saving property…");
  const [navigating, startNavigation] = useTransition();
  const {
    register,
    control: formControl,
    setValue,
    setError,
    clearErrors,
    reset,
    handleSubmit,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<PropertyInput>({
    resolver: zodResolver(propertyInputSchema),
    defaultValues: property ?? {
      title: "",
      city: "Pune",
      locality: "",
      transactionType: "SALE",
      propertyType: "FLAT",
      availability: "AVAILABLE",
    },
  });
  const transaction = useWatch({
    control: formControl,
    name: "transactionType",
  });
  const type = useWatch({ control: formControl, name: "propertyType" });
  const price = useWatch({ control: formControl, name: "priceInr" });
  const safePrice =
    typeof price === "number" ? price : parseRupees(String(price ?? ""));
  const target = property ? `/properties/${property.id}` : "/properties";
  const draftKey = `propvia:draft:property:${property?.id ?? "new"}`;
  const draftValues = useWatch({ control: formControl });
  const { draft, clear: clearDraft } = useDraftStorage(
    draftKey,
    draftValues,
    isDirty,
  );

  useEffect(() => {
    if (!isDirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  function field(
    name: keyof PropertyInput,
    label: string,
    render: (props: {
      id: string;
      className: string;
      "aria-invalid": boolean;
      "aria-describedby"?: string;
    }) => ReactNode,
  ) {
    const error = errors[name]?.message;
    const id = `${formId}-${name}`;
    return (
      <div key={name} className="min-w-0 space-y-2">
        <label htmlFor={id} className="block text-sm font-medium">
          {label}
        </label>
        {render({
          id,
          className: control,
          "aria-invalid": Boolean(error),
          "aria-describedby": error ? `${id}-error` : undefined,
        })}
        {error && (
          <p
            id={`${id}-error`}
            role="alert"
            className="text-sm text-destructive"
          >
            {error}
          </p>
        )}
      </div>
    );
  }

  function text(
    name: keyof PropertyInput,
    label: string,
    options?: RegisterOptions<PropertyInput>,
    inputMode?: "numeric" | "decimal" | "tel",
  ) {
    return field(name, label, (props) => (
      <input
        {...props}
        autoComplete="off"
        inputMode={inputMode}
        {...register(name, options)}
      />
    ));
  }

  function select(
    name: keyof PropertyInput,
    label: string,
    values: Record<string, string>,
    optional = false,
  ) {
    return field(name, label, (props) => {
      const registered = register(
        name,
        optional ? { setValueAs: (value) => value || undefined } : undefined,
      );
      return (
        <select
          {...props}
          {...registered}
          onChange={(event) => {
            const value = event.target.value;
            void registered.onChange(event);
            if (name === "transactionType" && transaction !== value) {
              setValue("priceInr", undefined, { shouldDirty: true });
              clearErrors("priceInr");
            }
            if (name === "propertyType" && type !== value) {
              const next = value as PropertyInput["propertyType"];
              const clear = { shouldDirty: true };
              if (!isResidential(next)) setValue("bhk", undefined, clear);
              if (!canFurnish(next)) setValue("furnishing", undefined, clear);
              if (next === "PLOT") setValue("carpetAreaSqft", undefined, clear);
              else setValue("landAreaSqft", undefined, clear);
              clearErrors([
                "bhk",
                "furnishing",
                "carpetAreaSqft",
                "landAreaSqft",
              ]);
            }
          }}
        >
          {optional && <option value="">Not specified</option>}
          {Object.entries(values).map(([value, name]) => (
            <option key={value} value={value}>
              {name}
            </option>
          ))}
        </select>
      );
    });
  }

  const busy = isSubmitting || navigating;

  const save = handleSubmit(async (input) => {
    if (locked.current) return;
    locked.current = true;
    setStatus("Saving property details…");
    try {
      const existingId = property?.id ?? created.current?.id;
      const result = existingId
        ? await propertyRepository.update(existingId, input)
        : await propertyRepository.create(input);
      if (!property) created.current = result;
      const picker = document.getElementById(
        `${formId}-images`,
      ) as HTMLInputElement | null;
      if (picker?.files?.length && isSupabaseWorkspace()) {
        const files = Array.from(picker.files);
        for (const [index, file] of files.entries()) {
          if (uploaded.current.has(file)) continue;
          setStatus(
            files.length > 1
              ? `Uploading photo ${index + 1} of ${files.length}…`
              : "Uploading photo…",
          );
          const compressed = await compressImage(file);
          // Base64 adds a third, and the host rejects requests over 6 MB.
          if (compressed.blob.size > 4 * 1024 * 1024)
            throw new Error(
              "An image is still larger than 4 MB after compression.",
            );
          const data = await compressed.blob.arrayBuffer();
          const bytes = new Uint8Array(data);
          let binary = "";
          for (const byte of bytes) binary += String.fromCharCode(byte);
          const upload = await uploadPropertyImage({
            propertyId: result.id,
            fileName: compressed.fileName,
            contentType: compressed.contentType,
            bytes: compressed.blob.size,
            data: btoa(binary),
          });
          if (!upload.ok) throw new Error(upload.message);
          uploaded.current.add(file);
        }
      }
      notifyInventory(
        property
          ? "Property updated. Review the latest details."
          : "Property created. Add photos or review the details.",
      );
      clearDraft();
      setStatus("Saved. Opening property…");
      startNavigation(() => router.push(`/properties/${result.id}`));
    } catch (error) {
      locked.current = false;
      setError("root", {
        message: `${created.current ? "The property was saved, but the last step failed. Save again to retry. " : ""}${
          error instanceof Error ? error.message : propertyErrorMessage(error)
        }`,
      });
    }
  });

  return (
    <form onSubmit={save} noValidate className="max-w-4xl space-y-5">
      {draft && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm font-semibold">Saved draft found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Restore your unsaved property details from this browser?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => {
                const parsed = propertyInputSchema.safeParse(draft);
                if (parsed.success) reset(parsed.data);
                else clearDraft();
              }}
            >
              Restore draft
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                clearDraft();
              }}
            >
              Discard draft
            </Button>
          </div>
        </div>
      )}
      <Section title="Basic information">
        {text("title", "Property title")}
        {select("transactionType", "Transaction type", transactions)}
        {select("propertyType", "Property type", propertyTypes)}
        {select("availability", "Availability", availabilityLabels)}
      </Section>
      <Section title="Location">
        {text("city", "City")}
        {text("locality", "Locality")}
        {text("societyName", "Society or project name")}
        {text("address", "Address")}
      </Section>
      <Section title="Property specifications">
        {isResidential(type) &&
          text(
            "bhk",
            "BHK configuration",
            { setValueAs: optionalNumber },
            "numeric",
          )}
        {type === "PLOT"
          ? text(
              "landAreaSqft",
              `${areaLabel(type)} (sq ft)`,
              { setValueAs: optionalNumber },
              "decimal",
            )
          : text(
              "carpetAreaSqft",
              `${areaLabel(type)} (sq ft)`,
              { setValueAs: optionalNumber },
              "decimal",
            )}
        {canFurnish(type) &&
          select("furnishing", "Furnishing", furnishingLabels, true)}
      </Section>
      <Section
        title="Pricing"
        description={
          property && transaction !== property.transactionType
            ? "Enter a new amount for the selected transaction type."
            : "Enter the full amount in rupees."
        }
      >
        {text(
          "priceInr",
          transaction === "RENT" ? "Monthly Rent (₹)" : "Sale Price (₹)",
          { setValueAs: parseRupees },
          "numeric",
        )}
        {Number.isSafeInteger(safePrice) && safePrice > 0 && (
          <p className="self-end pb-2 text-sm text-muted-foreground">
            {formatPrice(safePrice, transaction)} · Exact amount{" "}
            {exactRupees(safePrice)}
          </p>
        )}
      </Section>
      <Section
        title="Private owner information"
        description="These details are for your agency’s internal use."
      >
        {text("ownerName", "Owner name")}
        {text("ownerPhone", "Owner phone number", undefined, "tel")}
      </Section>
      <Section title="Additional information">
        {field("description", "Property description", (props) => (
          <textarea {...props} rows={4} {...register("description")} />
        ))}
        {field("internalNotes", "Internal notes", (props) => (
          <textarea {...props} rows={4} {...register("internalNotes")} />
        ))}
      </Section>
      <Section title="Property images">
        {property && <PropertyImageManager propertyId={property.id} />}
        <div className="sm:col-span-2 space-y-2">
          <label
            htmlFor={`${formId}-images`}
            className="block text-sm font-medium"
          >
            Upload images
          </label>
          <input
            id={`${formId}-images`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className={control}
            disabled={!property && busy}
          />
          <p className="text-xs text-muted-foreground">
            JPG, PNG or WebP · maximum 8 MB each. Images are private to your
            agency.
          </p>
        </div>
        {property?.images?.length ? (
          property.images.map((image, index) => (
            <PropertyPlaceholder key={index} alt={image.alt} className="h-24" />
          ))
        ) : (
          <PropertyPlaceholder className="h-24 w-32" />
        )}
      </Section>
      {errors.root?.message && (
        <p role="alert" className="text-sm text-destructive">
          {errors.root.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" loading={busy}>
          {busy ? "Saving…" : "Save Property"}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            if (isDirty) setDiscardOpen(true);
            else router.push(target);
          }}
        >
          Cancel
        </Button>
        {busy && (
          <div role="status" aria-live="polite">
            <LoadingIndicator label={status} />
          </div>
        )}
      </div>
      <ConfirmDialog
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard unsaved changes?"
        description="Your edits to this form will be lost, including the draft saved on this device."
        confirmLabel="Discard changes"
        pendingLabel="Leaving…"
        destructive
        onConfirm={() => {
          clearDraft();
          router.push(target);
        }}
      />
    </form>
  );
}
