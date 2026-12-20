import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import {
  ConfirmActionForm,
  ConfirmDialog,
} from "@/components/ui/confirm-dialog";
import { Feedback } from "@/components/ui/feedback";
import { Pagination } from "@/components/ui/pagination";
import { PhoneLink } from "@/components/ui/phone-link";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test("confirm dialog runs the action only after confirming and shows failures", async () => {
  const onConfirm = vi
    .fn<() => Promise<void>>()
    .mockRejectedValueOnce(new Error("Could not delete."))
    .mockResolvedValueOnce();
  const onOpenChange = vi.fn();
  render(
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title="Delete photo?"
      description="Permanent."
      confirmLabel="Delete photo"
      destructive
      onConfirm={onConfirm}
    />,
  );
  expect(onConfirm).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Delete photo" }));
  expect((await screen.findByRole("alert")).textContent).toBe(
    "Could not delete.",
  );
  expect(onOpenChange).not.toHaveBeenCalledWith(false);
  await userEvent.click(screen.getByRole("button", { name: "Delete photo" }));
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
});

test("a destructive form action needs confirmation before it submits", async () => {
  const action = vi.fn(async () => {});
  render(
    <ConfirmActionForm
      action={action}
      fields={{ user: "u-1" }}
      triggerLabel="Remove"
      title="Remove Asha?"
      description="They lose access."
      confirmLabel="Remove agent"
      pendingLabel="Removing…"
      destructive
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Remove" }));
  expect(action).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Remove agent" }));
  await waitFor(() => expect(action).toHaveBeenCalledTimes(1));
  const data = (action.mock.calls[0] as unknown as [FormData])[0];
  expect(data.get("user")).toBe("u-1");
});

test("errors stay until dismissed while success messages fade", () => {
  vi.useFakeTimers();
  render(
    <>
      <Feedback tone="error">Invite failed</Feedback>
      <Feedback tone="success">Invitation sent</Feedback>
    </>,
  );
  act(() => void vi.advanceTimersByTime(60_000));
  expect(screen.getByText("Invite failed")).toBeTruthy();
  expect(screen.queryByText("Invitation sent")).toBeNull();
  act(() => screen.getByRole("button", { name: "Dismiss message" }).click());
  expect(screen.queryByText("Invite failed")).toBeNull();
});

test("phone numbers become call and WhatsApp links, demo numbers stay text", () => {
  const { container, rerender } = render(<PhoneLink phone="98765 43210" />);
  expect(container.querySelector("a[href='tel:+919876543210']")).not.toBeNull();
  expect(
    container.querySelector("a[href='https://wa.me/919876543210']"),
  ).not.toBeNull();
  rerender(<PhoneLink phone="+1 202 555 0142" />);
  expect(container.querySelector("a")).toBeNull();
  rerender(<PhoneLink phone="not a number" />);
  expect(container.textContent).toBe("not a number");
});

test("pagination announces the page and disables edges", async () => {
  const onPage = vi.fn();
  render(
    <Pagination
      label="Pages"
      page={1}
      pageCount={3}
      pageSize={10}
      onPage={onPage}
      onPageSize={vi.fn()}
    />,
  );
  expect(screen.getByRole("status").textContent).toBe("Page 1 of 3");
  expect(
    screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled"),
  ).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onPage).toHaveBeenCalledWith(2);
});

test("the theme choice is saved, applied and can return to the device setting", async () => {
  const { ThemeToggle } = await import("@/components/ui/theme-toggle");
  localStorage.clear();
  render(<ThemeToggle />);
  await userEvent.click(screen.getByRole("button", { name: /Light/ }));
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(localStorage.getItem("propvia:theme:v1")).toBe("light");
  await userEvent.click(screen.getByRole("button", { name: /Dark/ }));
  expect(document.documentElement.dataset.theme).toBe("dark");
  await userEvent.click(screen.getByRole("button", { name: /Auto/ }));
  expect(localStorage.getItem("propvia:theme:v1")).toBeNull();
});

test("sortable headers expose aria-sort and call back on click", async () => {
  const { SortableTh } = await import("@/components/ui/sortable-th");
  const onSort = vi.fn();
  render(
    <table>
      <thead>
        <tr>
          <SortableTh label="Price" direction="descending" onSort={onSort} />
        </tr>
      </thead>
    </table>,
  );
  expect(
    screen
      .getByRole("columnheader", { name: "Price" })
      .getAttribute("aria-sort"),
  ).toBe("descending");
  await userEvent.click(screen.getByRole("button", { name: "Price" }));
  expect(onSort).toHaveBeenCalled();
});

test("search input clears with one tap and keeps focus", async () => {
  const { SearchInput } = await import("@/components/ui/search-input");
  const onChange = vi.fn();
  render(
    <SearchInput
      label="Search"
      placeholder="Find"
      value="asha"
      onChange={onChange}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(onChange).toHaveBeenCalledWith("");
  expect(document.activeElement).toBe(screen.getByRole("searchbox"));
});
