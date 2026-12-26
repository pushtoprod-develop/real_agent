"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PropertyImageCarousel({
  images,
}: {
  images: { url: string; alt: string }[];
}) {
  const track = useRef<HTMLDivElement>(null);
  // Slide a button is scrolling to; scroll events on the way are ignored.
  const target = useRef<number | null>(null);
  const [index, setIndex] = useState(0);
  const count = images.length;
  const many = count > 1;

  function show(next: number) {
    const element = track.current;
    if (!element) return;
    const slide = (next + count) % count;
    target.current = slide;
    setIndex(slide);
    // Animated by the track's scroll-smooth class unless motion is reduced.
    element.scrollLeft = slide * element.clientWidth;
  }

  function syncIndex() {
    const element = track.current;
    if (!element?.clientWidth) return;
    const position = element.scrollLeft / element.clientWidth;
    if (target.current !== null) {
      if (Math.abs(position - target.current) > 0.02) return;
      target.current = null;
    }
    setIndex(Math.min(count - 1, Math.max(0, Math.round(position))));
  }

  function releaseTarget() {
    target.current = null;
  }

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label="Property photos"
      className="min-w-0 space-y-2"
    >
      <div className="relative overflow-hidden rounded-lg bg-muted">
        <div
          ref={track}
          data-testid="carousel-track"
          role="group"
          aria-label="Photo slides"
          tabIndex={many ? 0 : undefined}
          onScroll={syncIndex}
          onPointerDown={releaseTarget}
          onWheel={releaseTarget}
          onKeyDown={(event) => {
            if (!many) return;
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            show(index + (event.key === "ArrowRight" ? 1 : -1));
          }}
          className="flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden"
        >
          {images.map((image, position) => (
            <div
              key={image.url}
              role="group"
              aria-roledescription="slide"
              aria-label={`${position + 1} of ${count}`}
              aria-hidden={position !== index}
              className="h-full w-full shrink-0 snap-center snap-always"
            >
              <img
                src={image.url}
                alt={image.alt}
                loading={position === 0 ? "eager" : "lazy"}
                decoding="async"
                draggable={false}
                className="h-full w-full object-contain"
              />
            </div>
          ))}
        </div>
        {many && (
          <>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous photo"
              onClick={() => show(index - 1)}
              className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next photo"
              onClick={() => show(index + 1)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </Button>
            <p
              aria-live="polite"
              className="pointer-events-none absolute bottom-2 right-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-medium text-white"
            >
              <span className="sr-only">Photo </span>
              {index + 1} / {count}
            </p>
          </>
        )}
      </div>
      {many && (
        <div className="flex gap-2 overflow-x-auto p-1">
          {images.map((image, position) => (
            <button
              key={image.url}
              type="button"
              aria-label={`Show photo ${position + 1}`}
              aria-current={position === index ? "true" : undefined}
              onClick={() => show(position)}
              className={cn(
                "h-12 w-16 shrink-0 overflow-hidden rounded-md transition-opacity",
                position === index
                  ? "ring-2 ring-primary"
                  : "opacity-60 hover:opacity-100",
              )}
            >
              <img
                src={image.url}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
