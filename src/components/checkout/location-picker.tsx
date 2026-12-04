"use client";

import { useEffect, useRef, useState } from "react";

type Coordinates = { lat: number; lng: number };

type LocationPickerProps = {
  initialLat?: number | null;
  initialLng?: number | null;
  onClose: () => void;
  onConfirm: (coords: Coordinates) => void;
};

/** Default map center: Alexandria, Egypt. */
const DEFAULT_CENTER: Coordinates = { lat: 31.2156, lng: 29.9553 };

function isValidCoordinate(
  lat: number | null | undefined,
  lng: number | null | undefined,
) {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

export function LocationPicker({
  initialLat,
  initialLng,
  onClose,
  onConfirm,
}: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<Coordinates>(() =>
    isValidCoordinate(initialLat, initialLng)
      ? { lat: initialLat as number, lng: initialLng as number }
      : DEFAULT_CENTER,
  );
  const [isReady, setIsReady] = useState(false);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const start = isValidCoordinate(initialLat, initialLng)
      ? { lat: initialLat as number, lng: initialLng as number }
      : DEFAULT_CENTER;

    let cancelled = false;
    let map: import("leaflet").Map | null = null;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    void (async () => {
      try {
        const L = (await import("leaflet")).default;
        if (cancelled || !containerRef.current) return;

        map = L.map(containerRef.current, {
          center: [start.lat, start.lng],
          zoom: 16,
          zoomControl: true,
        });

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
        }).addTo(map);

        const pin = L.marker([start.lat, start.lng], {
          draggable: true,
          icon: L.divIcon({
            className: "",
            html: '<div style="width:24px;height:24px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#b07f3f;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>',
            iconSize: [24, 24],
            iconAnchor: [12, 24],
          }),
        }).addTo(map);

        const update = (lat: number, lng: number) => {
          setCoords({
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
          });
        };

        pin.on("dragend", () => {
          const position = pin.getLatLng();
          update(position.lat, position.lng);
        });

        map.on("click", (event) => {
          pin.setLatLng(event.latlng);
          update(event.latlng.lat, event.latlng.lng);
        });

        // The dialog animates in; recalculate once it is visible.
        window.setTimeout(() => map?.invalidateSize(), 80);
        setIsReady(true);
      } catch (error) {
        console.error("Unable to load the map.", error);
        if (!cancelled) {
          setLoadError(
            "تعذر تحميل الخريطة. تأكد من اتصال الإنترنت وحاول مرة أخرى.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
      document.body.style.overflow = previousOverflow;
      map?.remove();
      map = null;
    };
  }, [initialLat, initialLng]);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[2000] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="location-picker-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line p-4">
          <div>
            <h2
              id="location-picker-title"
              className="text-base font-bold text-ink"
            >
              حدد موقعك على الخريطة
            </h2>
            <p className="mt-1 text-[12px] leading-5 text-muted">
              اضغط على الخريطة أو اسحب الدبوس حتى يقع على مكان التوصيل بالظبط.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex size-9 shrink-0 items-center justify-center rounded-full text-xl leading-none text-muted hover:bg-soft-surface"
            aria-label="إغلاق الخريطة"
          >
            ×
          </button>
        </div>

        <div className="relative z-0 bg-[#e8ece6]">
          <div
            ref={containerRef}
            className="h-[46vh] min-h-[260px] w-full sm:h-[380px]"
          />
          {!isReady && !loadError && (
            <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">
              جارٍ تحميل الخريطة...
            </p>
          )}
          {loadError && (
            <p className="absolute inset-0 flex items-center justify-center bg-white p-6 text-center text-sm text-[#9b2939]">
              {loadError}
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-line p-4">
          <p
            dir="ltr"
            className="rounded-md bg-[#faf6f2] p-2 text-center text-xs font-semibold text-[#493a34]"
          >
            {coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="button"
              disabled={!isReady || Boolean(loadError)}
              onClick={() => onConfirm(coords)}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-brand px-5 font-semibold text-white transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              تأكيد هذا الموقع
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-field-line bg-white px-5 font-semibold text-warm hover:bg-brand-light"
            >
              إلغاء
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
