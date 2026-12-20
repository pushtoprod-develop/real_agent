import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";

afterEach(cleanup);

test("a loading button is disabled, busy and keeps its label visible", () => {
  render(<Button loading>Saving…</Button>);
  const button = screen.getByRole("button", { name: "Saving…" });
  expect(button.hasAttribute("disabled")).toBe(true);
  expect(button.getAttribute("aria-busy")).toBe("true");
  expect(button.querySelector("svg")).not.toBeNull();
});

test("an idle button has no busy state or spinner", () => {
  render(<Button>Save</Button>);
  const button = screen.getByRole("button", { name: "Save" });
  expect(button.hasAttribute("disabled")).toBe(false);
  expect(button.hasAttribute("aria-busy")).toBe(false);
  expect(button.querySelector("svg")).toBeNull();
});

test("a submit button shows the pending label while the form action runs", async () => {
  let finish!: () => void;
  const action = () => new Promise<void>((resolve) => (finish = resolve));
  render(
    <form action={action}>
      <SubmitButton pendingLabel="Sending invitation…">Send</SubmitButton>
    </form>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Send" }));
  const busy = await screen.findByRole("button", {
    name: "Sending invitation…",
  });
  expect(busy.getAttribute("aria-busy")).toBe("true");
  expect(screen.getByRole("status").textContent).toBe("Sending invitation…");
  finish();
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Send" })).toBeTruthy(),
  );
});
