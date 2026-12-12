"use client";
import { isSupabaseWorkspace } from "@/features/workspace/client";
import * as Dialog from "@radix-ui/react-dialog";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { control } from "@/features/properties/components/property-ui";
import type { Customer } from "@/features/customers/schema";
import type { PropertyMatch } from "../engine";
import { shareableProperty, whatsappLink, whatsappMessage } from "../whatsapp";
import { useWorkspace } from "@/features/workspace/context";

export function WhatsAppPreview({
  customer,
  selected,
}: {
  customer: Customer;
  selected: PropertyMatch[];
}) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [feedback, setFeedback] = useState("");
  const { agencyName, agentName, live } = useWorkspace();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const link = whatsappLink(message, customer.phone);
  async function copy() {
    try {
      await navigator.clipboard.writeText(message);
      setFeedback("Message copied.");
    } catch {
      textarea.current?.focus();
      textarea.current?.select();
      setFeedback(
        "Clipboard access is unavailable. The message is selected so you can copy it manually.",
      );
    }
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        if (value) {
          setMessage(
            whatsappMessage(
              customer.name,
              selected.map((item) => shareableProperty(item.property)),
              isSupabaseWorkspace() || live
                ? { agent: agentName, agency: agencyName }
                : undefined,
            ),
          );
          setFeedback("");
        }
        setOpen(value);
      }}
    >
      <Dialog.Trigger asChild>
        <Button type="button" disabled={!selected.length}>
          Prepare WhatsApp Message
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-secondary/45" />
        <Dialog.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[90dvh] overflow-y-auto rounded-t-2xl bg-card p-5 shadow-xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[min(42rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl">
          <Dialog.Title className="text-xl font-semibold">
            WhatsApp message preview
          </Dialog.Title>
          <Dialog.Description className="mt-2 break-words text-sm text-muted-foreground">
            {customer.name} · {selected.length}{" "}
            {selected.length === 1 ? "property" : "properties"}
          </Dialog.Description>
          {!link.targeted && (
            <p className="mt-2 text-sm text-muted-foreground">
              This preview opens without a preselected recipient.
            </p>
          )}
          <label className="mt-4 block text-sm font-medium">
            Message
            <textarea
              rows={10}
              ref={textarea}
              className={`${control} mt-1`}
              value={message}
              onChange={(event) => {
                setMessage(event.target.value);
                setFeedback("");
              }}
            />
          </label>
          {link.tooLong && (
            <p role="alert" className="mt-2 text-sm text-destructive">
              This message is too long for a WhatsApp link. Shorten it or copy
              it to paste into WhatsApp.
            </p>
          )}
          {feedback && (
            <p role="status" className="mt-2 text-sm">
              {feedback}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={!message.trim()}
              onClick={copy}
            >
              Copy Message
            </Button>
            {link.href ? (
              <Button asChild>
                <a href={link.href} target="_blank" rel="noopener noreferrer">
                  Open WhatsApp
                </a>
              </Button>
            ) : (
              <Button type="button" disabled>
                Open WhatsApp
              </Button>
            )}
            <Dialog.Close asChild>
              <Button type="button" variant="ghost">
                Cancel
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
