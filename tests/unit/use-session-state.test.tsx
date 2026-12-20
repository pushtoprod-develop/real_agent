import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { useSessionState } from "@/lib/use-session-state";

function Counter() {
  const [count, setCount] = useSessionState("test:count:v1", 0);
  return <button onClick={() => setCount(count + 1)}>count {count}</button>;
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

test("a view's state is restored when the user comes back to it", async () => {
  const first = render(<Counter />);
  await userEvent.click(screen.getByRole("button"));
  await userEvent.click(screen.getByRole("button"));
  expect(screen.getByRole("button").textContent).toBe("count 2");
  first.unmount();
  render(<Counter />);
  expect(await screen.findByText("count 2")).toBeTruthy();
});

test("corrupt saved state falls back to the default", async () => {
  sessionStorage.setItem("test:count:v1", "{not json");
  render(<Counter />);
  expect(await screen.findByText("count 0")).toBeTruthy();
});
