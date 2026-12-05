"use client";

import { useEffect, useState } from "react";
import { CalendarEvent, CalendarEventCategory } from "@/types/schema";
import { CALENDAR_CATEGORIES } from "@/features/calendar/constants/categories";
import { getHijriDate, parseDateKey } from "@/features/calendar/utils/hijri";
import { calendarService } from "@/features/calendar/services/calendarService";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, MoonStar } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface EventFormDialogProps {
  isOpen: boolean;
  onClose: () => void;
  madrassaId: string;
  userId: string;
  hijriOffset: number;
  defaultDate: string; // YYYY-MM-DD
  editingEvent: CalendarEvent | null;
  onSaved: () => void;
}

export function EventFormDialog({
  isOpen,
  onClose,
  madrassaId,
  userId,
  hijriOffset,
  defaultDate,
  editingEvent,
  onSaved,
}: EventFormDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CalendarEventCategory>("MADRASSA_EVENT");
  const [startDate, setStartDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [isRange, setIsRange] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingEvent) {
      setTitle(editingEvent.title);
      setDescription(editingEvent.description || "");
      setCategory(editingEvent.category);
      setStartDate(editingEvent.startDate);
      setEndDate(editingEvent.endDate);
      setIsRange(editingEvent.endDate > editingEvent.startDate);
    } else {
      setTitle("");
      setDescription("");
      setCategory("MADRASSA_EVENT");
      setStartDate(defaultDate);
      setEndDate(defaultDate);
      setIsRange(false);
    }
  }, [isOpen, editingEvent, defaultDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter an event title.");
      return;
    }
    if (!startDate) {
      toast.error("Please select a start date.");
      return;
    }
    const finalEndDate = isRange ? endDate || startDate : startDate;
    if (finalEndDate < startDate) {
      toast.error("End date cannot be earlier than start date.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        madrassaId,
        title: title.trim(),
        description: description.trim(),
        category,
        startDate,
        endDate: finalEndDate,
      };

      if (editingEvent?.id) {
        await calendarService.updateEvent(editingEvent.id, payload, userId);
        toast.success("Calendar event updated");
      } else {
        await calendarService.createEvent(payload, userId);
        toast.success("Calendar event added");
      }
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save calendar event");
    } finally {
      setSaving(false);
    }
  };

  const startHijri = startDate
    ? getHijriDate(parseDateKey(startDate), hijriOffset).formatted
    : "";
  const endHijri =
    isRange && endDate
      ? getHijriDate(parseDateKey(endDate), hijriOffset).formatted
      : "";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-[480px] rounded-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingEvent ? "Edit Calendar Event" : "Add Calendar Event"}
          </DialogTitle>
          <DialogDescription>
            Schedule an event, holiday, examination, or Islamic occasion for your madrassa.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="event-title">Event Title *</Label>
            <Input
              id="event-title"
              placeholder="e.g. Annual Milad Conference / Term Holiday"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Event Category *</Label>
            <Select
              value={category}
              onValueChange={(val) => setCategory(val as CalendarEventCategory)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {CALENDAR_CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    <div className="flex items-center gap-2">
                      <span className={cn("w-2.5 h-2.5 rounded-full shrink-0", cat.dotClass)} />
                      <span>{cat.label}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
            <div>
              <Label htmlFor="range-toggle" className="text-xs font-semibold cursor-pointer">
                Multi-day Date Range
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Enable for holidays, exams, or multi-day programmes
              </p>
            </div>
            <Switch
              id="range-toggle"
              checked={isRange}
              onCheckedChange={(checked) => {
                setIsRange(checked);
                if (!checked) setEndDate(startDate);
              }}
            />
          </div>

          <div className={cn("grid gap-3", isRange ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1")}>
            <div className="space-y-1.5">
              <Label htmlFor="event-start">{isRange ? "Start Date *" : "Event Date *"}</Label>
              <Input
                id="event-start"
                type="date"
                value={startDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setStartDate(val);
                  if (!isRange || endDate < val) setEndDate(val);
                }}
                required
              />
              {startHijri && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1">
                  <MoonStar className="h-3 w-3 shrink-0" />
                  {startHijri}
                </p>
              )}
            </div>

            {isRange && (
              <div className="space-y-1.5">
                <Label htmlFor="event-end">End Date *</Label>
                <Input
                  id="event-end"
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
                {endHijri && (
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-1">
                    <MoonStar className="h-3 w-3 shrink-0" />
                    {endHijri}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="event-desc">Description (Optional)</Label>
            <Textarea
              id="event-desc"
              placeholder="Timings, venue, or instructions for teachers and parents..."
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={2000}
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-[#ABC270] hover:bg-[#ABC270]/90 text-[#473C33] font-bold"
            >
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editingEvent ? "Save Changes" : "Add Event"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
