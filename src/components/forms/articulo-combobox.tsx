"use client";

import * as React from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ArticuloComboboxOption {
  id: string;
  referencia: string;
  nombre: string;
}

interface ArticuloComboboxProps {
  value: string;
  options: ArticuloComboboxOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  emptyOptionLabel?: string;
  disabled?: boolean;
  className?: string;
}

export function ArticuloCombobox({
  value,
  options,
  onChange,
  placeholder = "Sin seleccionar",
  emptyOptionLabel = "Sin seleccionar",
  disabled = false,
  className,
}: ArticuloComboboxProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [coords, setCoords] = React.useState<{
    top: number;
    left: number;
    width: number;
  }>({ top: 0, left: 0, width: 416 });

  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const popupRef = React.useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.id === value) ?? null;

  function openDropdown() {
    if (disabled) return;
    if (open) {
      setOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const width = Math.min(Math.max(rect.width * 2, 416), window.innerWidth - 24);
      const popupHeight = 310;
      const spaceBelow = window.innerHeight - rect.bottom;
      const top =
        spaceBelow >= popupHeight || spaceBelow >= rect.top
          ? rect.bottom + 4
          : Math.max(12, rect.top - popupHeight - 4);
      const left = Math.min(rect.left, window.innerWidth - width - 12);
      setCoords({ top, left: Math.max(12, left), width });
    }
    setQuery("");
    setOpen(true);
  }

  React.useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const normalized = query.trim().toLowerCase();
  const filtered = normalized
    ? options.filter(
        (o) =>
          o.referencia.toLowerCase().includes(normalized) ||
          o.nombre.toLowerCase().includes(normalized),
      )
    : options;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={openDropdown}
        className={cn(
          "flex h-8 w-full min-w-0 items-center justify-between gap-1.5 rounded-lg border border-input bg-transparent px-2.5 text-left text-xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            selected ? "font-mono font-medium text-foreground" : "text-muted-foreground",
          )}
        >
          {selected ? selected.referencia : placeholder}
        </span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
      </button>

      {open ? (
        <div
          ref={popupRef}
          style={{ top: coords.top, left: coords.left, width: coords.width }}
          className="fixed z-50 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg"
        >
          <div className="flex items-center gap-2 border-b px-2.5 py-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por referencia o descripción..."
              className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
            />
          </div>

          <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 border-b bg-muted/40 px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <span>Referencia</span>
            <span>Descripción</span>
          </div>

          <div className="max-h-60 overflow-y-auto p-1">
            {!normalized ? (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              >
                <span>{emptyOptionLabel}</span>
                {!value ? <Check className="h-3.5 w-3.5 text-primary" /> : null}
              </button>
            ) : null}

            {filtered.length === 0 ? (
              <p className="px-2 py-4 text-center text-xs text-muted-foreground">
                Sin coincidencias para &ldquo;{query}&rdquo;.
              </p>
            ) : (
              filtered.map((opt) => {
                const isSelected = opt.id === value;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onChange(opt.id);
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent hover:text-accent-foreground"
                  >
                    <span className="grid min-w-0 flex-1 grid-cols-[9rem_minmax(0,1fr)] items-center gap-3">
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
        </div>
      ) : null}
    </>
  );
}
