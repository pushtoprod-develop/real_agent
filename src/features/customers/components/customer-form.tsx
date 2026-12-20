"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useId, useRef, useState, useTransition, type ReactNode } from "react";
import {
  useForm,
  useWatch,
  type FieldPath,
  type RegisterOptions,
} from "react-hook-form";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { LoadingIndicator } from "@/components/ui/loading-indicator";
import { useDraftStorage } from "@/lib/use-draft-storage";
import { normalise } from "@/lib/normalise";
import {
  areaLabel,
  canFurnish,
  furnishingLabels,
  isResidential,
  propertyTypes,
} from "@/features/properties/constants";
import { formatPrice } from "@/features/properties/format";
import { parseRupees } from "@/features/properties/schema";
import { useInventory } from "@/features/properties/use-inventory";
import {
  control,
  notifyInventory,
  panel,
} from "@/features/properties/components/property-ui";
import { customerRepository } from "../repository";
import {
  customerInput,
  demandTypes,
  leadSources,
  statuses,
  timelines,
  type CustomerInput,
  type CustomerRecord,
} from "../schema";
import { customerError, customerUrl, matchingUrl } from "./customer-ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className={`${panel} min-w-0 p-4 sm:p-5`}>
      <legend className="px-2 font-semibold">{title}</legend>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
const optionalAmount = (value: string | number) =>
  value === "" || value === undefined ? undefined : parseRupees(value);
const defaultRequirement = {
  transactionType: "BUY",
  propertyType: "FLAT",
  city: "Pune",
  preferredLocalities: [],
  preferredBhks: [],
} as const;

export function CustomerForm({ record }: { record?: CustomerRecord }) {
  const router = useRouter();
  const id = useId();
  const locked = useRef(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const cancelHref = record ? customerUrl(record.customer.id) : "/customers";
  const [submitting, setSubmitting] = useState<"save" | "match" | null>(null);
  const [status, setStatus] = useState("Saving customer…");
  const [navigating, startNavigation] = useTransition();
  const [localitySearch, setLocalitySearch] = useState("");
  const inventory = useInventory();
  const {
    register,
    control: formControl,
    setValue,
    handleSubmit,
    formState,
    getFieldState,
    setError,
    clearErrors,
    reset,
  } = useForm<CustomerInput>({
    resolver: zodResolver(customerInput),
    defaultValues: {
      customer: record?.customer ?? { name: "", phone: "", status: "NEW" },
      requirement: record?.requirement ?? {
        ...defaultRequirement,
        preferredLocalities: [],
        preferredBhks: [],
      },
    },
  });
  const r = useWatch({ control: formControl, name: "requirement" });
  const draftValues = useWatch({ control: formControl });
  const draftKey = `propvia:draft:customer:${record?.customer.id ?? "new"}`;
  const { draft, clear: clearDraft } = useDraftStorage(
    draftKey,
    draftValues,
    formState.isDirty,
  );
  const { propertyType, transactionType } = r;
  const localities = r.preferredLocalities ?? [];
  const bhks = r.preferredBhks ?? [];
  const knownLocalities = new Map(
    (inventory.status === "ready" ? inventory.data : [])
      .filter(
        (property) =>
          !property.archivedAt &&
          normalise(property.city) === normalise(r.city ?? ""),
      )
      .map((property) => [normalise(property.locality), property.locality]),
  );
  for (const locality of localities)
    knownLocalities.set(normalise(locality), locality);
  const suggestions = [...knownLocalities.values()]
    .filter((locality) =>
      normalise(locality).includes(normalise(localitySearch)),
    )
    .sort((a, b) => a.localeCompare(b, "en-IN"));
  const requested = localitySearch.trim().replace(/\s+/g, " ");
  const canAdd =
    requested &&
    !knownLocalities.has(normalise(requested)) &&
    requested.length <= 100 &&
    localities.length < 30;
  const updateLocalities = (items: string[]) =>
    setValue("requirement.preferredLocalities", items, {
      shouldDirty: true,
      shouldValidate: true,
    });

  const busy = formState.isSubmitting || navigating;

  const save = handleSubmit(async (input, event) => {
    if (locked.current) return;
    locked.current = true;
    const submitter = (event?.nativeEvent as SubmitEvent | undefined)
      ?.submitter;
    const goToMatches = submitter?.getAttribute("value") === "match";
    setSubmitting(goToMatches ? "match" : "save");
    setStatus("Saving customer and requirements…");
    try {
      const saved = record
        ? await customerRepository.update(record.customer.id, input)
        : await customerRepository.create(input);
      notifyInventory(
        record
          ? "Customer updated. Review the requirements or find matches."
          : "Customer created. Add requirements or find matching properties.",
      );
      clearDraft();
      setStatus(
        goToMatches ? "Saved. Finding matches…" : "Saved. Opening customer…",
      );
      startNavigation(() =>
        router.push(
          goToMatches
            ? matchingUrl(saved.customer.id)
            : customerUrl(saved.customer.id),
        ),
      );
    } catch (error) {
      locked.current = false;
      setSubmitting(null);
      setError("root", { message: customerError(error) });
    }
  });
  function field(
    name: FieldPath<CustomerInput>,
    label: string,
    render: (props: {
      id: string;
      className: string;
      "aria-invalid": boolean;
      "aria-describedby"?: string;
    }) => ReactNode,
  ) {
    const error = getFieldState(name, formState).error?.message;
    const fieldId = `${id}-${name}`;
    return (
      <div key={name} className="min-w-0 space-y-2">
        <label htmlFor={fieldId} className="block text-sm font-medium">
          {label}
        </label>
        {render({
          id: fieldId,
          className: control,
          "aria-invalid": Boolean(error),
          "aria-describedby": error ? `${fieldId}-error` : undefined,
        })}
        {error && (
          <p
            id={`${fieldId}-error`}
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
    name: FieldPath<CustomerInput>,
    label: string,
    options?: RegisterOptions<CustomerInput>,
    inputMode?: "tel" | "email" | "numeric" | "decimal",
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
    name: FieldPath<CustomerInput>,
    label: string,
    values: Record<string, string>,
    optional = false,
  ) {
    const registration = register(
      name,
      optional ? { setValueAs: (value) => value || undefined } : undefined,
    );
    return field(name, label, (props) => (
      <select
        {...props}
        {...registration}
        onChange={(event) => {
          const next = event.target.value;
          void registration.onChange(event);
          const dirty = { shouldDirty: true };
          if (
            name === "requirement.transactionType" &&
            transactionType !== next
          ) {
            setValue("requirement.minimumBudgetInr", undefined, dirty);
            setValue("requirement.maximumBudgetInr", undefined, dirty);
            clearErrors([
              "requirement.minimumBudgetInr",
              "requirement.maximumBudgetInr",
            ]);
          }
          if (name === "requirement.propertyType" && propertyType !== next) {
            const type = next as NonNullable<typeof propertyType>;
            if (!isResidential(type))
              setValue("requirement.preferredBhks", [], dirty);
            if (!canFurnish(type))
              setValue("requirement.furnishingPreference", undefined, dirty);
            if (type === "PLOT")
              setValue("requirement.minimumCarpetAreaSqft", undefined, dirty);
            else setValue("requirement.minimumLandAreaSqft", undefined, dirty);
            clearErrors([
              "requirement.preferredBhks",
              "requirement.furnishingPreference",
              "requirement.minimumCarpetAreaSqft",
              "requirement.minimumLandAreaSqft",
            ]);
          }
        }}
      >
        {optional && <option value="">Not specified</option>}
        {Object.entries(values).map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    ));
  }

  const budgetName =
    transactionType === "RENT" ? "monthly rent" : "purchase budget";
  const listingType = propertyType ?? "FLAT";
  const localityError =
    formState.errors.requirement?.preferredLocalities?.message;
  return (
    <form noValidate onSubmit={save} className="max-w-4xl space-y-5">
      {draft && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-sm font-semibold">Saved draft found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Restore your unsaved customer details from this browser?
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={() => {
                const parsed = customerInput.safeParse(draft);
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
      <Section title="Customer information">
        {text("customer.name", "Customer name")}
        {text("customer.phone", "Mobile number", undefined, "tel")}
        {text("customer.email", "Email", undefined, "email")}
        {select("customer.leadSource", "Lead source", leadSources, true)}
        {select("customer.status", "Customer status", statuses)}
      </Section>
      <Section title="Property requirements">
        {select("requirement.transactionType", "Transaction type", demandTypes)}
        {select("requirement.propertyType", "Property type", propertyTypes)}
        {text("requirement.city", "Preferred city")}
        <fieldset className="min-w-0 space-y-2 sm:col-span-2">
          <legend className="mb-1 text-sm font-semibold">
            Preferred localities
          </legend>
          <label className="block text-sm">
            Search or enter a locality
            <input
              className={control}
              value={localitySearch}
              onChange={(event) => setLocalitySearch(event.target.value)}
              aria-invalid={Boolean(localityError)}
              aria-describedby={
                localityError ? `${id}-locality-error` : undefined
              }
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (canAdd) {
                    updateLocalities([...localities, requested]);
                    setLocalitySearch("");
                  }
                }
              }}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((value) => {
              const checked = localities.some(
                (item) => normalise(item) === normalise(value),
              );
              return (
                <label
                  key={value}
                  className="flex min-h-10 max-w-full items-center gap-2 rounded-lg border border-border px-3 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    disabled={!checked && localities.length >= 30}
                    onChange={() =>
                      updateLocalities(
                        checked
                          ? localities.filter(
                              (item) => normalise(item) !== normalise(value),
                            )
                          : [...localities, value],
                      )
                    }
                  />
                  <span className="break-all">{value}</span>
                </label>
              );
            })}
            {canAdd && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  updateLocalities([...localities, requested]);
                  setLocalitySearch("");
                }}
              >
                Add {requested}
              </Button>
            )}
          </div>
          {localities.length > 0 && (
            <p className="break-words text-sm text-muted-foreground">
              Selected: {localities.join(", ")}
            </p>
          )}
          {localityError && (
            <p
              id={`${id}-locality-error`}
              role="alert"
              className="text-sm text-destructive"
            >
              {localityError}
            </p>
          )}
        </fieldset>
        {isResidential(listingType) && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-2 text-sm font-semibold">
              Preferred BHK configurations
            </legend>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, ...bhks.filter((value) => value > 6)].map(
                (value) => (
                  <label
                    key={value}
                    className="flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={bhks.includes(value)}
                      onChange={() =>
                        setValue(
                          "requirement.preferredBhks",
                          bhks.includes(value)
                            ? bhks.filter((item) => item !== value)
                            : [...bhks, value],
                          { shouldDirty: true, shouldValidate: true },
                        )
                      }
                    />
                    {value} BHK
                  </label>
                ),
              )}
              {bhks.filter((value) => value > 6).length < 14 && (
                <select
                  aria-label="Add a larger BHK preference"
                  className={`${control} w-auto`}
                  value=""
                  onChange={(event) => {
                    if (event.target.value)
                      setValue(
                        "requirement.preferredBhks",
                        [...bhks, Number(event.target.value)],
                        { shouldDirty: true, shouldValidate: true },
                      );
                  }}
                >
                  <option value="">More BHK options</option>
                  {Array.from({ length: 14 }, (_, index) => index + 7)
                    .filter((value) => !bhks.includes(value))
                    .map((value) => (
                      <option key={value} value={value}>
                        {value} BHK
                      </option>
                    ))}
                </select>
              )}
            </div>
          </fieldset>
        )}
      </Section>
      <Section title="Budget">
        {text(
          "requirement.minimumBudgetInr",
          `Minimum ${budgetName} (₹)`,
          { setValueAs: optionalAmount },
          "numeric",
        )}
        {text(
          "requirement.maximumBudgetInr",
          `Maximum ${budgetName} (₹)`,
          { setValueAs: optionalAmount },
          "numeric",
        )}
        {Number.isSafeInteger(r.maximumBudgetInr) &&
          r.maximumBudgetInr! > 0 && (
            <p className="text-sm text-muted-foreground sm:col-span-2">
              Maximum{" "}
              {formatPrice(
                r.maximumBudgetInr!,
                transactionType === "RENT" ? "RENT" : "SALE",
              )}
            </p>
          )}
      </Section>
      <Section title="Additional preferences">
        {text(
          listingType === "PLOT"
            ? "requirement.minimumLandAreaSqft"
            : "requirement.minimumCarpetAreaSqft",
          `Minimum ${areaLabel(listingType).toLowerCase()} (sq ft)`,
          { setValueAs: (value) => (value === "" ? undefined : Number(value)) },
          "decimal",
        )}
        {canFurnish(listingType) &&
          select(
            "requirement.furnishingPreference",
            "Furnishing preference",
            furnishingLabels,
            true,
          )}
        {select(
          "requirement.purchaseTimeline",
          transactionType === "RENT" ? "Rental timeline" : "Purchase timeline",
          timelines,
          true,
        )}
        {field(
          "requirement.additionalPreferences",
          "Additional preferences",
          (props) => (
            <textarea
              {...props}
              rows={3}
              {...register("requirement.additionalPreferences")}
            />
          ),
        )}
      </Section>
      <Section title="Internal notes">
        {field("customer.internalNotes", "Private customer notes", (props) => (
          <textarea
            {...props}
            rows={3}
            {...register("customer.internalNotes")}
          />
        ))}
      </Section>
      {formState.errors.root?.message && (
        <p role="alert" className="text-sm text-destructive">
          {formState.errors.root.message}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          value="save"
          variant="outline"
          loading={busy && submitting === "save"}
          disabled={busy}
        >
          {busy && submitting === "save" ? "Saving…" : "Save Customer"}
        </Button>
        <Button
          type="submit"
          value="match"
          loading={busy && submitting === "match"}
          disabled={busy}
        >
          {busy && submitting === "match" ? "Saving…" : "Save & Find Matches"}
        </Button>
        <Button asChild variant="ghost">
          <Link
            href={cancelHref}
            onClick={(event) => {
              if (busy) event.preventDefault();
              else if (formState.isDirty) {
                event.preventDefault();
                setDiscardOpen(true);
              }
            }}
          >
            Cancel
          </Link>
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
          router.push(cancelHref);
        }}
      />
    </form>
  );
}
