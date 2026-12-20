"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Trash2 } from "lucide-react";
import { deletePropertyImage, getPropertyImages } from "../actions";

export function PropertyImageManager({ propertyId }: { propertyId: string }) {
  const [images, setImages] = useState<
    { url: string; alt: string; storagePath: string }[]
  >([]);
  const [toDelete, setToDelete] = useState<string | null>(null);
  useEffect(() => {
    void getPropertyImages(propertyId).then(setImages);
  }, [propertyId]);
  if (!images.length) return null;
  const target = images.find((image) => image.storagePath === toDelete);
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {images.map((image) => (
        <div key={image.storagePath} className="relative">
          <img
            src={image.url}
            alt={image.alt}
            loading="lazy"
            decoding="async"
            className="h-28 w-full rounded-lg object-cover"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete ${image.alt}`}
            title="Delete image"
            className="absolute right-1.5 top-1.5 size-7 rounded-full bg-red-600 p-0 text-white shadow-md hover:bg-red-700 hover:text-white"
            onClick={() => setToDelete(image.storagePath)}
          >
            <Trash2 size={13} aria-hidden />
          </Button>
        </div>
      ))}
      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => !open && setToDelete(null)}
        title="Delete this photo?"
        description={`“${target?.alt ?? "This photo"}” will be removed from the property permanently. This can’t be undone.`}
        confirmLabel="Delete photo"
        pendingLabel="Deleting…"
        destructive
        onConfirm={async () => {
          if (!target) return;
          const result = await deletePropertyImage(target.storagePath);
          if (!result.ok) throw new Error(result.message);
          setImages((current) =>
            current.filter((item) => item.storagePath !== target.storagePath),
          );
        }}
      />
    </div>
  );
}
