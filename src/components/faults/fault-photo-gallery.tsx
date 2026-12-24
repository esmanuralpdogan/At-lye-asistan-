"use client";

import { useState } from "react";
import Image from "next/image";
import { Expand, ImageIcon } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDateTimeTr, formatFileSizeBytesTr } from "@/lib/format";
import type { SerializedFaultMediaItem } from "@/server/faults";

type FaultPhotoGalleryProps = {
  faultTitle: string;
  photos: SerializedFaultMediaItem[];
};

export function FaultPhotoGallery({ faultTitle, photos }: FaultPhotoGalleryProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<SerializedFaultMediaItem | null>(null);

  if (photos.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface-muted/50 px-4 py-8 text-center">
        <ImageIcon aria-hidden="true" className="size-8 text-foreground-muted" />
        <p className="mt-2 text-sm font-semibold text-foreground">Bu bildirimde fotoğraf yok</p>
        <p className="mt-1 text-xs text-foreground-muted">
          Operatör arızayı yalnızca metin açıklamasıyla bildirmiş.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((photo, index) => (
          <button
            key={photo.id}
            type="button"
            onClick={() => setSelectedPhoto(photo)}
            aria-label={`${index + 1}. arıza fotoğrafını büyüt`}
            className="group overflow-hidden rounded-xl border border-border bg-surface-muted text-left transition-colors hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <div className="relative aspect-4/3 w-full overflow-hidden bg-surface-muted">
              <Image
                src={photo.url}
                alt={`${faultTitle} — Fotoğraf ${index + 1}`}
                width={photo.width ?? 1600}
                height={photo.height ?? 1200}
                unoptimized
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
              />
              <span className="absolute right-2 bottom-2 inline-flex min-h-9 items-center gap-1 rounded-lg bg-surface/90 px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs backdrop-blur-xs">
                <Expand aria-hidden="true" className="size-3.5" />
                <span>Büyüt</span>
              </span>
            </div>
            <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-foreground-muted">
              <span className="font-mono">
                {photo.width && photo.height ? `${photo.width}×${photo.height}px` : "WebP"}
              </span>
              <span className="font-mono">{formatFileSizeBytesTr(photo.sizeBytes)}</span>
            </div>
          </button>
        ))}
      </div>

      <Dialog open={selectedPhoto !== null} onOpenChange={(open) => !open && setSelectedPhoto(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-4xl">
          {selectedPhoto ? (
            <>
              <DialogHeader>
                <DialogTitle>{faultTitle}</DialogTitle>
                <DialogDescription>
                  Yüklenme: {formatDateTimeTr(selectedPhoto.createdAt)} ·{" "}
                  {formatFileSizeBytesTr(selectedPhoto.sizeBytes)}
                  {selectedPhoto.width && selectedPhoto.height
                    ? ` · ${selectedPhoto.width}×${selectedPhoto.height}px`
                    : ""}
                </DialogDescription>
              </DialogHeader>

              <div className="overflow-hidden rounded-lg border border-border bg-surface-muted">
                <Image
                  src={selectedPhoto.url}
                  alt={faultTitle}
                  width={selectedPhoto.width ?? 1600}
                  height={selectedPhoto.height ?? 1200}
                  unoptimized
                  className="max-h-[70dvh] w-full object-contain"
                />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
