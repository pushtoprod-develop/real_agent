import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { PropertyImageCarousel } from "@/features/properties/components/property-image-carousel";

const images = [1, 2, 3].map((number) => ({
  url: `https://example.test/${number}.webp`,
  alt: `Shop view ${number}`,
}));
const current = () =>
  screen
    .getAllByRole("button", { name: /^Show photo/ })
    .findIndex((button) => button.getAttribute("aria-current") === "true") + 1;

function setWidth(width: number) {
  const track = screen.getByTestId("carousel-track");
  Object.defineProperty(track, "clientWidth", { value: width });
  return track;
}

afterEach(cleanup);

test("buttons, thumbnails and arrow keys change the photo and wrap around", async () => {
  const user = userEvent.setup();
  render(<PropertyImageCarousel images={images} />);
  const track = setWidth(400);
  expect(current()).toBe(1);
  await user.click(screen.getByRole("button", { name: "Previous photo" }));
  expect(current()).toBe(3);
  expect(track.scrollLeft).toBe(800);
  await user.click(screen.getByRole("button", { name: "Next photo" }));
  expect(current()).toBe(1);
  await user.click(screen.getByRole("button", { name: "Show photo 2" }));
  expect(track.scrollLeft).toBe(400);
  fireEvent.keyDown(track, { key: "ArrowRight" });
  expect(current()).toBe(3);
});

test("swiping updates the current photo", () => {
  render(<PropertyImageCarousel images={images} />);
  const track = setWidth(400);
  track.scrollLeft = 390;
  fireEvent.scroll(track);
  expect(current()).toBe(2);
});

test("a single photo has no carousel controls", () => {
  render(<PropertyImageCarousel images={images.slice(0, 1)} />);
  expect(screen.getByAltText("Shop view 1")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
});
