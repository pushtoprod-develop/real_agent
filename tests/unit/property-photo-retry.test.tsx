import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { seedProperties } from "../fixtures/properties";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  upload: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/features/workspace/client", async (original) => ({
  ...(await original<typeof import("@/features/workspace/client")>()),
  isSupabaseWorkspace: () => true,
}));
vi.mock("@/features/properties/actions", () => ({
  uploadPropertyImage: mocks.upload,
}));
vi.mock("@/features/properties/repository", async (original) => ({
  ...(await original<typeof import("@/features/properties/repository")>()),
  propertyRepository: { create: mocks.create, update: mocks.update },
}));
import { PropertyForm } from "@/features/properties/components/property-form";

const saved = seedProperties[0];

beforeEach(() => {
  localStorage.clear();
  vi.clearAllMocks();
  mocks.create.mockResolvedValue(saved);
  mocks.update.mockResolvedValue(saved);
  vi.stubGlobal("createImageBitmap", async () => ({
    width: 10,
    height: 10,
    close() {},
  }));
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage() {},
  } as never);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
    done({
      size: 3,
      type: "image/webp",
      arrayBuffer: async () => new ArrayBuffer(3),
    } as Blob),
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

test("retrying after a failed photo updates the saved property and skips finished photos", async () => {
  mocks.upload
    .mockResolvedValueOnce({ ok: true })
    .mockResolvedValueOnce({ ok: false, message: "Upload failed." })
    .mockResolvedValue({ ok: true });
  const user = userEvent.setup();
  const { container } = render(<PropertyForm />);
  await user.type(screen.getByLabelText("Property title"), "Retry Plot");
  await user.selectOptions(screen.getByLabelText("Property type"), "PLOT");
  await user.type(screen.getByLabelText("Locality"), "Wakad");
  await user.type(screen.getByLabelText("Sale Price (₹)"), "7800000");
  await user.upload(
    container.querySelector<HTMLInputElement>('input[type="file"]')!,
    [
      new File(["a"], "one.png", { type: "image/png" }),
      new File(["b"], "two.png", { type: "image/png" }),
    ],
  );

  const save = screen.getByRole("button", { name: "Save Property" });
  await user.click(save);
  expect(
    await screen.findByText(/property was saved.*Upload failed/),
  ).toBeTruthy();
  expect(mocks.push).not.toHaveBeenCalled();

  await user.click(save);
  await waitFor(() => expect(mocks.push).toHaveBeenCalledTimes(1));
  expect(mocks.create).toHaveBeenCalledTimes(1);
  expect(mocks.update).toHaveBeenCalledWith(saved.id, expect.anything());
  expect(mocks.upload.mock.calls.map(([input]) => input.fileName)).toEqual([
    "one.webp",
    "two.webp",
    "two.webp",
  ]);
});
