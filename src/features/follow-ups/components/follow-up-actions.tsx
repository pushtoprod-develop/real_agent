"use client";
import { useState } from "react";
import { FormDialog } from "@/components/ui/form-dialog";
import { control } from "@/features/properties/components/property-ui";
import { notifyInventory } from "@/features/properties/components/property-ui";
import { useMembers, type Member } from "@/features/team/use-members";
import { followUpRepository } from "../repository";
import {
  followUpInput,
  followUpResult,
  type FollowUp,
  type FollowUpInput,
} from "../schema";

const label = "flex flex-col gap-1.5 text-sm font-medium";
const text = (form: FormData, name: string) => String(form.get(name) ?? "");

/** Reads the date, time, note and agent fields; `prefix` separates two sets. */
function readFields(form: FormData, prefix = ""): FollowUpInput {
  return {
    dueDate: text(form, `${prefix}dueDate`),
    dueTime: text(form, `${prefix}dueTime`) || null,
    note: text(form, `${prefix}note`),
    assigneeId: text(form, `${prefix}assigneeId`) || null,
  };
}
function parseFields(input: FollowUpInput) {
  const result = followUpInput.safeParse(input);
  if (!result.success) throw new Error(result.error.issues[0].message);
  return result.data;
}

export function ScheduleFields({
  prefix = "",
  value,
  members,
  currentUser,
  dateLabel = "Date",
}: {
  prefix?: string;
  value?: FollowUp;
  members: Member[];
  currentUser: string;
  dateLabel?: string;
}) {
  // A new follow-up defaults to the person creating it.
  const assignee = value ? (value.assigneeId ?? "") : currentUser;
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          {dateLabel}
          <input
            type="date"
            name={`${prefix}dueDate`}
            defaultValue={value?.dueDate}
            className={control}
          />
        </label>
        <label className={label}>
          Time (optional)
          <input
            type="time"
            name={`${prefix}dueTime`}
            defaultValue={value?.dueTime ?? ""}
            className={control}
          />
        </label>
      </div>
      <label className={label}>
        Note
        <input
          name={`${prefix}note`}
          maxLength={500}
          defaultValue={value?.note}
          className={control}
          autoComplete="off"
        />
      </label>
      <label className={label}>
        Responsible agent
        {/* Remounts once the team has loaded, so the default can apply. */}
        <select
          key={members.length}
          name={`${prefix}assigneeId`}
          defaultValue={assignee}
          className={control}
        >
          <option value="">Unassigned</option>
          {members.map((member) => (
            <option key={member.id} value={member.id}>
              {member.id === currentUser ? `${member.name} (me)` : member.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

/** "Add follow-up" when there is none; otherwise "Move" the open one. */
export function ScheduleFollowUp({
  customerId,
  customerName,
  followUp,
}: {
  customerId: string;
  customerName: string;
  followUp?: FollowUp;
}) {
  const [open, setOpen] = useState(false);
  const team = useMembers();
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger={followUp ? "Move" : "Add follow-up"}
      triggerVariant={followUp ? "outline" : "default"}
      triggerLabel={followUp ? `Move follow-up for ${customerName}` : undefined}
      title={followUp ? "Move follow-up" : "Add follow-up"}
      description={customerName}
      submitLabel="Save follow-up"
      onSubmit={async (form) => {
        await followUpRepository.save(
          customerId,
          parseFields(readFields(form)),
          followUp?.id,
        );
        notifyInventory("Follow-up saved.");
      }}
    >
      <ScheduleFields
        value={followUp}
        members={team.list}
        currentUser={team.userId}
      />
    </FormDialog>
  );
}

/** Marks done, records the result and sets the next date in one step. */
export function CompleteFollowUp({
  followUp,
  customerName,
}: {
  followUp: FollowUp;
  customerName: string;
}) {
  const [open, setOpen] = useState(false);
  const team = useMembers();
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      trigger="Done"
      triggerVariant="default"
      triggerLabel={`Mark follow-up done for ${customerName}`}
      title="Mark follow-up done"
      description={customerName}
      submitLabel="Save"
      onSubmit={async (form) => {
        const result = followUpResult.safeParse(text(form, "result"));
        if (!result.success) throw new Error(result.error.issues[0].message);
        const next = readFields(form, "next-");
        if (!next.dueDate && (next.dueTime || next.note.trim()))
          throw new Error("Choose a date for the next follow-up.");
        await followUpRepository.complete(
          followUp.id,
          result.data,
          next.dueDate ? parseFields(next) : null,
          team.userId,
        );
        notifyInventory(
          next.dueDate ? "Follow-up done. Next one saved." : "Follow-up done.",
        );
      }}
    >
      <label className={label}>
        Result
        <textarea name="result" rows={3} maxLength={1000} className={control} />
      </label>
      <fieldset className="space-y-3 rounded-lg border border-border p-3">
        <legend className="px-1 text-sm font-semibold">
          Next follow-up (optional)
        </legend>
        <ScheduleFields
          prefix="next-"
          dateLabel="Next date"
          members={team.list}
          currentUser={team.userId}
        />
      </fieldset>
    </FormDialog>
  );
}
