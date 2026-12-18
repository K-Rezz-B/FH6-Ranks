"use client";

import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";

export const MAP_SRC = "/carte.webp";

export type Pin = {
  id: number;
  slug: string;
  x: number;
  y: number;
  /** Couleur du détenteur, null si personne n'a de record */
  color: string | null;
  title: string;
  detail: string;
  dim?: boolean;
};

type Props = {
  pins: Pin[];
  activeId?: number | null;
  /** Mode placement : un clic sur la carte renvoie une position normalisée */
  onPlace?: (x: number, y: number) => void;
  onMove?: (id: number, x: number, y: number) => void;
  onSelect?: (pin: Pin) => void;
  focus?: { x: number; y: number; zoom?: number } | null;
  className?: string;
  interactive?: boolean;
  /** Emplacements libres repérés sur la carte, affichés en creux (mode placement) */
  ghosts?: { x: number; y: number }[];
};

export function ZoneMap({
  pins,
  activeId,
  onPlace,
  onMove,
  onSelect,
  focus,
  className,
  interactive = true,
  ghosts,
}: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const L = useRef<typeof Leaflet | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const size = useRef<{ w: number; h: number } | null>(null);
  const handlers = useRef({ onPlace, onMove, onSelect });
  handlers.current = { onPlace, onMove, onSelect };
  const [ready, setReady] = useState(false);
  const [missing, setMissing] = useState(false);

  // Création de la carte, une seule fois
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.src = MAP_SRC;
    img.onerror = () => !cancelled && setMissing(true);
    img.onload = async () => {
      const leaflet = await import("leaflet");
      if (cancelled || !el.current) return;
      L.current = leaflet;
      const w = img.naturalWidth;
      const h = img.naturalHeight;
      size.current = { w, h };
      const bounds = leaflet.latLngBounds([0, 0], [h, w]);
      const m = leaflet.map(el.current, {
        crs: leaflet.CRS.Simple,
        // L'image fait ~4000 px : il faut pouvoir dézoomer sous 1:1
        minZoom: -6,
        maxZoom: 3,
        attributionControl: false,
        zoomSnap: 0.25,
        zoomDelta: 0.5,
        maxBounds: bounds.pad(0.1),
        maxBoundsViscosity: 0.8,
        dragging: interactive,
        scrollWheelZoom: interactive,
        doubleClickZoom: interactive,
        touchZoom: interactive,
        zoomControl: interactive,
        keyboard: interactive,
      });
      leaflet.imageOverlay(MAP_SRC, bounds, { className: "map-image" }).addTo(m);
      m.fitBounds(bounds);
      m.setMinZoom(m.getZoom() - 0.5);
      m.setMaxZoom(Math.max(1, m.getZoom() + 4));
      m.on("click", (e: Leaflet.LeafletMouseEvent) => {
        const fn = handlers.current.onPlace;
        if (!fn || !size.current) return;
        const nx = e.latlng.lng / size.current.w;
        const ny = 1 - e.latlng.lat / size.current.h;
        if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) fn(nx, ny);
      });
      layer.current = leaflet.layerGroup().addTo(m);
      map.current = m;
      setReady(true);
    };
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
  }, [interactive]);

  // Épingles
  useEffect(() => {
    const leaflet = L.current;
    const group = layer.current;
    const s = size.current;
    if (!ready || !leaflet || !group || !s) return;
    group.clearLayers();
    for (const g of ghosts ?? []) {
      const ghost = leaflet.marker([(1 - g.y) * s.h, g.x * s.w], {
        icon: leaflet.divIcon({ className: "zone-ghost", iconSize: [24, 24], html: "<span></span>" }),
        keyboard: false,
      });
      ghost.on("click", () => handlers.current.onPlace?.(g.x, g.y));
      ghost.addTo(group);
    }
    const sorted = [...pins].sort((a, b) => Number(a.id === activeId) - Number(b.id === activeId));
    for (const pin of sorted) {
      const active = pin.id === activeId;
      const d = active ? 16 : 12;
      const icon = leaflet.divIcon({
        className: `zone-pin${active ? " is-active" : ""}${pin.dim ? " is-dim" : ""}`,
        iconSize: [24, 24],
        html: `<span style="width:${d}px;height:${d}px;background:${pin.color ?? "#5a5a5f"}"></span>`,
      });
      const marker = leaflet.marker([(1 - pin.y) * s.h, pin.x * s.w], {
        icon,
        draggable: Boolean(handlers.current.onMove),
        keyboard: false,
        zIndexOffset: active ? 1000 : 0,
      });
      marker.bindTooltip(
        `<div style="font-weight:500">${escapeHtml(pin.title)}</div><div style="color:var(--color-ink-2)">${escapeHtml(pin.detail)}</div>`,
        { className: "zone-tip", direction: "top", offset: [0, -10] },
      );
      marker.on("click", () => handlers.current.onSelect?.(pin));
      marker.on("dragend", () => {
        const ll = marker.getLatLng();
        handlers.current.onMove?.(pin.id, clamp(ll.lng / s.w), clamp(1 - ll.lat / s.h));
      });
      marker.addTo(group);
    }
  }, [ready, pins, activeId, ghosts]);

  // Recentrage
  useEffect(() => {
    const s = size.current;
    if (!ready || !map.current || !s || !focus) return;
    map.current.flyTo([(1 - focus.y) * s.h, focus.x * s.w], focus.zoom ?? map.current.getZoom() + 1.5, {
      duration: 0.5,
    });
  }, [ready, focus]);

  if (missing) {
    return (
      <div className={`grid place-items-center bg-ground text-center ${className ?? ""}`}>
        <div className="max-w-xs px-6 text-ink-2">
          <p className="text-ink">Carte pas encore importée</p>
          <p className="mt-1">
            Ajoute une capture de la carte du jeu dans <span className="num">public/carte.webp</span>
          </p>
        </div>
      </div>
    );
  }

  return <div ref={el} className={className} style={{ cursor: onPlace ? "crosshair" : undefined }} />;
}

function clamp(n: number) {
  return Math.min(1, Math.max(0, n));
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
