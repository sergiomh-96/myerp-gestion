"use client";

import * as React from "react";
import { Check, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ReferenciaOption {
  id: string;
  referencia: string;
  nombre: string;
  precio_venta: number;
  unidad: string;
  coste_unitario?: number;
}

interface ReferenciaAutocompleteProps {
  value: string;
  selectedArticuloId: string;
  options: ReferenciaOption[];
  onTextChange: (text: string) => void;
  onSelect: (option: ReferenciaOption) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}

export function ReferenciaAutocomplete({
  value,
  selectedArticuloId,
  options,
  onTextChange,
  onSelect,
  placeholder = "Buscar o escribir...",
  disabled = false,
  className,
}: ReferenciaAutocompleteProps) {
  const [open, setOpen] = React.useState(false);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [coords, setCoords] = React.useState<{
    top: number;
    left: number;
    width: number;
  }>({ top: 0, left: 0, width: 416 });

  const inputRef = React.useRef<HTMLInputElement>(null);
  const popupRef = React.useRef<HTMLDivElement>(null);

  const normalized = value.trim().toLowerCase();

  const matches = React.useMemo(() => {
    if (!normalized) return options.slice(0, 25);

    const scored: { opt: ReferenciaOption; score: number }[] = [];
    for (const opt of options) {
      const refLower = opt.referencia.toLowerCase();
      const nomLower = opt.nombre.toLowerCase();
      let score = 0;

      if (refLower === normalized) score = 100;
      else if (refLower.startsWith(normalized)) score = 80;
      else if (refLower.includes(normalized)) score = 60;
      else if (nomLower.startsWith(normalized)) score = 40;
      else if (nomLower.includes(normalized)) score = 20;

      if (score > 0) scored.push({ opt, score });
    }

    scored.sort((a, b) => b.score - a.score || a.opt.referencia.localeCompare(b.opt.referencia));
    return scored.slice(0, 25).map((s) => s.opt);
  }, [options, normalized]);

  function updateCoords() {
    const rect = inputRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(Math.max(rect.width * 2.5, 400), window.innerWidth - 24);
    const popupHeight = 270;
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= popupHeight || spaceBelow >= rect.top
        ? rect.bottom + 4
        : Math.max(12, rect.top - popupHeight - 4);
    const left = Math.min(rect.left, window.innerWidth - width - 12);
    setCoords({ top, left: Math.max(12, left), width });
  }

  React.useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        inputRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleScrollOrResize() {
      updateCoords();
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [open]);

  const trimmedValue = value.trim();
  const exactCatalogMatch = Boolean(
    normalized && options.some((o) => o.referencia.toLowerCase() === normalized),
  );
  const showFreeOption = Boolean(trimmedValue && !exactCatalogMatch);
  const totalItems = matches.length + (showFreeOption ? 1 : 0);

  function commitActiveOption() {
    if (activeIndex < matches.length) {
      const chosen = matches[activeIndex];
      if (chosen) {
        onSelect(chosen);
        setOpen(false);
      }
      return true;
    }
    if (showFreeOption && activeIndex === matches.length) {
      onTextChange(trimmedValue);
      setOpen(false);
      return true;
    }
    return false;
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      updateCoords();
      setOpen(true);
      setActiveIndex(0);
      return;
    }
    if (!open || totalItems === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % totalItems);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + totalItems) % totalItems);
    } else if (e.key === "Enter") {
      if (commitActiveOption()) {
        e.preventDefault();
      }
    } else if (e.key === "Tab" && !e.shiftKey && normalized.length > 0) {
      commitActiveOption();
    }
  }

  return (
    <div className={cn("relative w-full min-w-[8rem]", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/70" />
      <input
        ref={inputRef}
        type="text"
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onFocus={() => {
          updateCoords();
          setActiveIndex(0);
          setOpen(true);
        }}
        onBlur={() => {
          setOpen(false);
        }}
        onChange={(e) => {
          onTextChange(e.target.value);
          updateCoords();
          setActiveIndex(0);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={cn(
          "flex h-8 w-full min-w-0 rounded-lg border border-input bg-transparent pr-2 pl-7 text-xs font-mono transition-colors outline-none placeholder:font-sans placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
          selectedArticuloId ? "font-medium text-foreground" : "text-foreground",
        )}
      />

      {open && !disabled ? (
        <div
          ref={popupRef}
          style={{ top: coords.top, left: coords.left, width: coords.width }}
          className="fixed z-50 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="grid grid-cols-[9.5rem_minmax(0,1fr)] gap-3 border-b bg-muted/40 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <span>Referencia</span>
            <span>Descripción</span>
          </div>

          <div className="max-h-56 overflow-y-auto p-1">
            {matches.length === 0 ? (
              <div className="px-2.5 py-2 text-xs text-muted-foreground">
                Sin coincidencias en Productos.
              </div>
            ) : (
              matches.map((opt, idx) => {
                const isSelected = opt.id === selectedArticuloId;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelect(opt);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left",
                      isActive
                        ? "bg-accent text-accent-foreground"
                        : "hover:bg-accent hover:text-accent-foreground",
                    )}
                  >
                    <span className="grid min-w-0 flex-1 grid-cols-[9.5rem_minmax(0,1fr)] items-center gap-3">
                      <span className="truncate font-mono text-xs font-medium">
                        {opt.referencia}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">
                        {opt.nombre}
                      </span>
                    </span>
                    {isSelected ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          {showFreeOption ? (
            <div className="border-t p-1">
              <button
                type="button"
                onMouseEnter={() => setActiveIndex(matches.length)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onTextChange(trimmedValue);
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center rounded-md px-2 py-1.5 text-left text-xs transition-colors",
                  activeIndex === matches.length
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                <span>
                  Pulsa para añadir referencia:{" "}
                  <span className="font-mono font-semibold text-foreground">
                    {trimmedValue}
                  </span>
                </span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
