"use client";

import * as React from "react";
import { Calendar as CalendarIcon } from "lucide-react";
import { format } from "date-fns";

import { cn } from "@/lib/utils";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover";

function parseIsoDate(iso: string | undefined | null): Date | undefined {
  if (!iso || typeof iso !== "string") return undefined;
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return undefined;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(year, month - 1, day);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return undefined;
  }
  return d;
}

function parseDisplayDate(display: string): Date | undefined {
  const match = display.trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (!match) return undefined;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1900 || year > 2100) return undefined;
  const d = new Date(year, month - 1, day);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return undefined;
  }
  return d;
}

function toIsoString(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatTypedDisplay(raw: string, prev: string): string {
  const cleaned = raw.replace(/[^\d/]/g, "").slice(0, 10);
  if (cleaned.length <= prev.length) {
    return cleaned;
  }
  // If user typed pure digits (no slashes yet or typing continuously), format as DD/MM/YYYY
  const digits = cleaned.replace(/\D/g, "").slice(0, 8);
  if (!cleaned.includes("/")) {
    if (digits.length > 4) {
      return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
    }
    if (digits.length > 2) {
      return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    return digits;
  }
  // Collapse accidental duplicate slashes
  return cleaned.replace(/\/{2,}/g, "/");
}

export type DatePickerInputProps = Omit<React.ComponentProps<"input">, "type">;

const DatePickerInput = React.forwardRef<HTMLInputElement, DatePickerInputProps>(
  (
    {
      className,
      value,
      defaultValue,
      onChange,
      onBlur,
      disabled,
      min,
      max,
      name,
      id,
      placeholder,
      required,
      readOnly,
      ...rest
    },
    forwardedRef
  ) => {
    const hiddenInputRef = React.useRef<HTMLInputElement | null>(null);
    const [open, setOpen] = React.useState(false);

    const initialIso =
      value !== undefined
        ? String(value ?? "")
        : defaultValue !== undefined
          ? String(defaultValue ?? "")
          : "";

    const [isoValue, setIsoValue] = React.useState<string>(initialIso);
    const [displayText, setDisplayText] = React.useState<string>(() => {
      const parsed = parseIsoDate(initialIso);
      return parsed ? format(parsed, "dd/MM/yyyy") : "";
    });

    const syncFromIso = React.useCallback((nextIso: string) => {
      const safeIso = typeof nextIso === "string" ? nextIso : "";
      setIsoValue(safeIso);
      const parsed = parseIsoDate(safeIso);
      setDisplayText(parsed ? format(parsed, "dd/MM/yyyy") : "");
    }, []);

    // Keep in sync when controlled `value` changes
    React.useEffect(() => {
      if (value !== undefined) {
        syncFromIso(String(value ?? ""));
      }
    }, [value, syncFromIso]);

    // Merge external ref (including react-hook-form register) and intercept imperative value/valueAsDate updates
    const setHiddenRef = React.useCallback(
      (el: HTMLInputElement | null) => {
        hiddenInputRef.current = el;

        if (el) {
          const protoValueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
          const protoDateDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "valueAsDate");

          if (protoValueDesc && !("_dateSyncHooked" in el)) {
            Object.defineProperty(el, "_dateSyncHooked", { value: true });

            Object.defineProperty(el, "value", {
              configurable: true,
              get() {
                return protoValueDesc.get?.call(this) ?? "";
              },
              set(v: string) {
                protoValueDesc.set?.call(this, v);
                syncFromIso(String(v ?? ""));
              },
            });

            if (protoDateDesc) {
              Object.defineProperty(el, "valueAsDate", {
                configurable: true,
                get() {
                  return protoDateDesc.get?.call(this) ?? null;
                },
                set(d: Date | null) {
                  protoDateDesc.set?.call(this, d);
                  const nextIso = protoValueDesc.get?.call(this) ?? "";
                  syncFromIso(String(nextIso ?? ""));
                },
              });
            }
          }
        }

        if (typeof forwardedRef === "function") {
          forwardedRef(el);
        } else if (forwardedRef) {
          forwardedRef.current = el;
        }

        if (el && value === undefined) {
          const currentElVal = el.value;
          if (currentElVal) {
            syncFromIso(currentElVal);
          }
        }
      },
      [forwardedRef, syncFromIso, value]
    );

    const minDate = React.useMemo(
      () => (typeof min === "string" ? parseIsoDate(min) : undefined),
      [min]
    );
    const maxDate = React.useMemo(
      () => (typeof max === "string" ? parseIsoDate(max) : undefined),
      [max]
    );

    const isWithinBounds = React.useCallback(
      (d: Date) => {
        if (minDate && d < minDate) return false;
        if (maxDate && d > maxDate) return false;
        return true;
      },
      [minDate, maxDate]
    );

    const emitIsoChange = React.useCallback(
      (nextIso: string) => {
        const el = hiddenInputRef.current;
        if (el) {
          const protoValueDesc = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
          protoValueDesc?.set?.call(el, nextIso);
        }
        if (value === undefined) {
          setIsoValue(nextIso);
        }
        if (onChange) {
          const target = el || ({ value: nextIso, name: name || "" } as HTMLInputElement);
          onChange({
            target,
            currentTarget: target,
            type: "change",
          } as React.ChangeEvent<HTMLInputElement>);
        }
      },
      [name, onChange, value]
    );

    const selectedDate = React.useMemo(() => parseIsoDate(isoValue), [isoValue]);

    const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (readOnly || disabled) return;
      const formatted = formatTypedDisplay(e.target.value, displayText);
      setDisplayText(formatted);

      if (formatted === "") {
        emitIsoChange("");
        return;
      }

      const parsed = parseDisplayDate(formatted);
      if (parsed && isWithinBounds(parsed)) {
        emitIsoChange(toIsoString(parsed));
      }
    };

    const handleTextBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      if (displayText.trim() !== "") {
        const parsed = parseDisplayDate(displayText);
        if (parsed && isWithinBounds(parsed)) {
          setDisplayText(format(parsed, "dd/MM/yyyy"));
        } else {
          // Revert incomplete/out-of-range text back to last valid date
          const valid = parseIsoDate(isoValue);
          setDisplayText(valid ? format(valid, "dd/MM/yyyy") : "");
        }
      }
      if (onBlur) {
        onBlur(e);
      }
    };

    const handleCalendarSelect = (date: Date | undefined) => {
      if (!date) return;
      if (!isWithinBounds(date)) return;
      const nextIso = toIsoString(date);
      setDisplayText(format(date, "dd/MM/yyyy"));
      setIsoValue(nextIso);
      emitIsoChange(nextIso);
      setOpen(false);
    };

    return (
      <Popover open={open} onOpenChange={(next) => !disabled && !readOnly && setOpen(next)}>
        <PopoverAnchor asChild>
          <div className="relative flex items-center w-full">
            {/* Hidden native date input keeps RHF register(name, { valueAsDate: true }) and native valueAsDate compatible */}
            <input
              ref={setHiddenRef}
              type="date"
              name={name}
              min={min}
              max={max}
              disabled={disabled}
              required={required}
              defaultValue={value === undefined ? defaultValue : undefined}
              value={value !== undefined ? isoValue : undefined}
              onChange={() => {}}
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only pointer-events-none"
            />
            <input
              {...rest}
              id={id}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              disabled={disabled}
              readOnly={readOnly}
              placeholder={placeholder || "DD/MM/YYYY"}
              value={displayText}
              onChange={handleTextChange}
              onBlur={handleTextBlur}
              className={cn(
                "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 pr-9 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
                className
              )}
            />
            <button
              type="button"
              disabled={disabled || readOnly}
              onClick={() => setOpen((prev) => !prev)}
              aria-label="Choose date"
              className="absolute right-2 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted/60 disabled:opacity-50 disabled:pointer-events-none transition-colors"
            >
              <CalendarIcon className="h-4 w-4" />
            </button>
          </div>
        </PopoverAnchor>
        <PopoverContent
          align="start"
          sideOffset={6}
          className="w-auto p-0 z-[100] pointer-events-auto"
        >
          <Calendar
            mode="single"
            selected={selectedDate}
            defaultMonth={selectedDate || minDate || new Date()}
            onSelect={handleCalendarSelect}
            captionLayout="dropdown"
            startMonth={new Date(1930, 0)}
            endMonth={new Date(2040, 11)}
            disabled={(d) => !isWithinBounds(d)}
            autoFocus
          />
        </PopoverContent>
      </Popover>
    );
  }
);
DatePickerInput.displayName = "DatePickerInput";

export { DatePickerInput };
