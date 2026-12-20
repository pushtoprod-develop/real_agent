"use client";
import { X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

const tones = {
  success: "border-success/30 bg-success/10",
  warning: "border-warning/30 bg-warning/10",
  error: "border-destructive/30 bg-destructive/10",
};

/**
 * Success messages fade after a while. Warnings and errors stay until the
 * user dismisses them, so a failure is never missed by looking away.
 */
export function Feedback({
  tone,
  children,
}: {
  tone: "success" | "error" | "warning";
  children: ReactNode;
}) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (tone !== "success") return;
    const timer = setTimeout(() => setVisible(false), 8000);
    return () => clearTimeout(timer);
  }, [tone]);
  if (!visible) return null;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 rounded-lg border p-3 text-sm ${tones[tone]}`}
    >
      <p className="min-w-0 break-words">{children}</p>
      {tone !== "success" && (
        <button
          type="button"
          aria-label="Dismiss message"
          onClick={() => setVisible(false)}
          className="-m-1 grid size-8 shrink-0 place-items-center rounded-md hover:bg-muted"
        >
          <X size={16} aria-hidden />
        </button>
      )}
    </div>
  );
}
