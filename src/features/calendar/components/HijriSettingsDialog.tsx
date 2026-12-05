"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { calendarService } from "@/features/calendar/services/calendarService";
import { getHijriDate } from "@/features/calendar/utils/hijri";
import { Loader2, MoonStar, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface HijriSettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  madrassaId: string;
  userId: string;
  currentOffset: number;
  onUpdated: (newOffset: number) => void;
}

const OFFSET_OPTIONS = [-2, -1, 0, 1, 2];

export function HijriSettingsDialog({
  isOpen,
  onClose,
  madrassaId,
  userId,
  currentOffset,
  onUpdated,
}: HijriSettingsDialogProps) {
  const [selectedOffset, setSelectedOffset] = useState(currentOffset);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedOffset(currentOffset);
    }
  }, [isOpen, currentOffset]);

  const today = new Date();

  const handleSave = async () => {
    setSaving(true);
    try {
      await calendarService.updateHijriOffset(madrassaId, selectedOffset, userId);
      onUpdated(selectedOffset);
      toast.success("Hijri moon-sighting adjustment saved");
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save adjustment");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-[440px] rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MoonStar className="h-5 w-5 text-emerald-600" />
            Hijri Moon-Sighting Adjustment
          </DialogTitle>
          <DialogDescription>
            Adjust the Hijri calendar by days if your madrassa follows locally confirmed moon sighting.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5 py-2">
          {OFFSET_OPTIONS.map((offset) => {
            const preview = getHijriDate(today, offset);
            const isSelected = selectedOffset === offset;
            const label =
              offset === 0
                ? "Standard (Umm al-Qura · 0 days)"
                : offset > 0
                  ? `+${offset} ${offset === 1 ? "Day" : "Days"} Ahead`
                  : `${offset} ${offset === -1 ? "Day" : "Days"} Behind`;

            return (
              <button
                key={offset}
                type="button"
                onClick={() => setSelectedOffset(offset)}
                className={cn(
                  "w-full flex items-center justify-between p-3.5 rounded-xl border text-left transition-all cursor-pointer",
                  isSelected
                    ? "border-[#ABC270] bg-[#ABC270]/15 ring-1 ring-[#ABC270]"
                    : "border-border hover:bg-muted/40"
                )}
              >
                <div>
                  <p className="text-sm font-bold text-foreground">{label}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Today shows as:{" "}
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {preview.formatted}
                    </span>
                  </p>
                </div>
                {isSelected && (
                  <div className="w-6 h-6 rounded-full bg-[#ABC270] text-[#473C33] flex items-center justify-center shrink-0">
                    <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold"
          >
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Adjustment
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
