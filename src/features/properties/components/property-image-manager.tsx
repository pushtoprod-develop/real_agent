"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { deletePropertyImage, getPropertyImages } from "../actions";

export function PropertyImageManager({ propertyId }: { propertyId: string }) {
  const [images, setImages] = useState<
    { url: string; alt: string; storagePath: string }[]
  >([]);
  const [message, setMessage] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  useEffect(() => {
    void getPropertyImages(propertyId).then(setImages);
  }, [propertyId]);
  if (!images.length) return null;
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {images.map((image) => (
        <div key={image.storagePath} className="relative">
          <img
            src={image.url}
            alt={image.alt}
            loading="lazy"
            decoding="async"
            className={`h-28 w-full rounded-lg object-cover transition-opacity ${deleting === image.storagePath ? "opacity-40" : ""}`}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete ${image.alt}`}
            title={
              deleting === image.storagePath ? "Deleting…" : "Delete image"
            }
            loading={deleting === image.storagePath}
            disabled={deleting !== null}
            className="absolute right-1.5 top-1.5 size-7 rounded-full bg-red-600 p-0 text-white shadow-md hover:bg-red-700 hover:text-white"
            onClick={async () => {
              setMessage("");
              setDeleting(image.storagePath);
              try {
                const result = await deletePropertyImage(image.storagePath);
                if (!result.ok) setMessage(result.message);
                else
                  setImages((current) =>
                    current.filter(
                      (item) => item.storagePath !== image.storagePath,
                    ),
                  );
              } catch {
                setMessage("The image could not be deleted. Try again.");
              } finally {
                setDeleting(null);
              }
            }}
          >
            {deleting !== image.storagePath && <Trash2 size={13} aria-hidden />}
          </Button>
        </div>
      ))}
      {message && (
        <p role="alert" className="text-sm text-destructive sm:col-span-3">
          {message}
        </p>
      )}
    </div>
  );
}
