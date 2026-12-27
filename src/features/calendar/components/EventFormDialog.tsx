"use client";

import { useEffect, useState } from "react";
import {
  CalendarEvent,
  CalendarEventCategory,
  Class,
  HalfDaySession,
  HolidayDuration,
  HolidayScope,
} from "@/types/schema";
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
import { Check, Loader2, MoonStar } from "lucide-react";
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
  classes: Class[];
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
  classes,
  onSaved,
}: EventFormDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<CalendarEventCategory>("MADRASSA_EVENT");
  const [startDate, setStartDate] = useState(defaultDate);
  const [endDate, setEndDate] = useState(defaultDate);
  const [isRange, setIsRange] = useState(false);
  const [holidayScope, setHolidayScope] = useState<HolidayScope>("CAMPUS");
  const [targetClasses, setTargetClasses] = useState<string[]>([]);
  const [holidayDuration, setHolidayDuration] = useState<HolidayDuration>("FULL_DAY");
  const [halfDaySession, setHalfDaySession] = useState<HalfDaySession>("AFTERNOON");
  const [isHoliday, setIsHoliday] = useState(false);
  const [notifyUsers, setNotifyUsers] = useState(false);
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
      setHolidayScope(editingEvent.holidayScope || "CAMPUS");
      setTargetClasses(editingEvent.targetClasses || []);
      setHolidayDuration(editingEvent.holidayDuration || "FULL_DAY");
      setHalfDaySession(editingEvent.halfDaySession || "AFTERNOON");
      setIsHoliday(Boolean(editingEvent.isHoliday));
      setNotifyUsers(false);
    } else {
      setTitle("");
      setDescription("");
      setCategory("MADRASSA_EVENT");
      setStartDate(defaultDate);
      setEndDate(defaultDate);
      setIsRange(false);
      setHolidayScope("CAMPUS");
      setTargetClasses([]);
      setHolidayDuration("FULL_DAY");
      setHalfDaySession("AFTERNOON");
      setIsHoliday(false);
      setNotifyUsers(false);
    }
  }, [isOpen, editingEvent, defaultDate]);

  const isHolidayCategory =
    category === "HOLIDAY" ||
    category === "SPECIAL_HOLIDAY" ||
    ((category === "ISLAMIC_DAY" || category === "MADRASSA_EVENT") && isHoliday);
  const isWorkingOverride = category === "WORKING_DAY";
  const supportsHolidayOptions = isHolidayCategory || isWorkingOverride;

  const toggleClassId = (classId: string) => {
    setTargetClasses((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const handleCategoryChange = (val: CalendarEventCategory) => {
    setCategory(val);
    if (val === "HOLIDAY" || val === "SPECIAL_HOLIDAY") {
      setIsHoliday(true);
      if (!editingEvent && val === "SPECIAL_HOLIDAY") {
        setNotifyUsers(true);
      }
    } else if (val === "WORKING_DAY") {
      setIsHoliday(false);
      if (!editingEvent) setNotifyUsers(true);
    } else {
      setIsHoliday(false);
    }
  };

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
    if (supportsHolidayOptions && holidayScope === "CLASS" && targetClasses.length === 0) {
      toast.error("Please select at least one class for a class-specific holiday.");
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
        ...(supportsHolidayOptions
          ? {
              holidayScope,
              targetClasses: holidayScope === "CLASS" ? targetClasses : [],
            }
          : {}),
        ...(isHolidayCategory
          ? {
              isHoliday: true,
              holidayDuration,
              ...(holidayDuration === "HALF_DAY" ? { halfDaySession } : {}),
            }
          : isWorkingOverride
            ? { isHoliday: false }
            : {}),
        notifyUsers: !editingEvent && notifyUsers && supportsHolidayOptions,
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
      <DialogContent className="sm:max-w-[520px] max-h-[92vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>
            {editingEvent ? "Edit Calendar Event" : "Add Calendar Event"}
          </DialogTitle>
          <DialogDescription>
            Schedule an event, campus/class holiday, half-day, or special working day.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="event-title">Event Title *</Label>
            <Input
              id="event-title"
              placeholder="e.g. Eid Holiday / Heavy Rain Holiday / Extra Class Day"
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
              onValueChange={(val) => handleCategoryChange(val as CalendarEventCategory)}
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

          {(category === "ISLAMIC_DAY" || category === "MADRASSA_EVENT") && (
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
              <div>
                <Label htmlFor="islamic-holiday-toggle" className="text-xs font-semibold cursor-pointer">
                  Declare as Holiday (No Classes)
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Turn on if campus/selected classes are closed on this day
                </p>
              </div>
              <Switch
                id="islamic-holiday-toggle"
                checked={isHoliday}
                onCheckedChange={setIsHoliday}
              />
            </div>
          )}

          {supportsHolidayOptions && (
            <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-3.5">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Applies To</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setHolidayScope("CAMPUS")}
                    className={cn(
                      "px-3 py-2 rounded-xl border text-xs font-bold transition-colors",
                      holidayScope === "CAMPUS"
                        ? "bg-[#ABC270]/25 border-[#ABC270] text-[#473C33] dark:text-[#ABC270]"
                        : "bg-background border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Whole Campus
                  </button>
                  <button
                    type="button"
                    onClick={() => setHolidayScope("CLASS")}
                    className={cn(
                      "px-3 py-2 rounded-xl border text-xs font-bold transition-colors",
                      holidayScope === "CLASS"
                        ? "bg-[#ABC270]/25 border-[#ABC270] text-[#473C33] dark:text-[#ABC270]"
                        : "bg-background border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    Specific Class(es)
                  </button>
                </div>
              </div>

              {holidayScope === "CLASS" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-semibold">
                      Select Classes ({targetClasses.length} selected) *
                    </Label>
                    {classes.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setTargetClasses((prev) =>
                            prev.length === classes.length
                              ? []
                              : classes.map((c) => c.id!).filter(Boolean)
                          )
                        }
                        className="text-[11px] font-semibold text-primary hover:underline"
                      >
                        {targetClasses.length === classes.length ? "Clear All" : "Select All"}
                      </button>
                    )}
                  </div>
                  {classes.length === 0 ? (
                    <p className="text-xs text-muted-foreground">No active classes found.</p>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-2 rounded-lg border bg-background">
                      {classes.map((cls) => {
                        const cid = cls.id || "";
                        const checked = targetClasses.includes(cid);
                        return (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => toggleClassId(cid)}
                            className={cn(
                              "flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-left border transition-colors",
                              checked
                                ? "bg-primary/10 border-primary text-foreground"
                                : "border-transparent hover:bg-muted"
                            )}
                          >
                            <span
                              className={cn(
                                "w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0",
                                checked
                                  ? "bg-primary border-primary text-primary-foreground"
                                  : "border-muted-foreground/40"
                              )}
                            >
                              {checked && <Check className="w-2.5 h-2.5" />}
                            </span>
                            <span className="truncate">{cls.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {isHolidayCategory && (
                <div className="space-y-2 pt-1 border-t border-border/60">
                  <Label className="text-xs font-semibold">Holiday Duration</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setHolidayDuration("FULL_DAY")}
                      className={cn(
                        "px-3 py-2 rounded-xl border text-xs font-bold transition-colors",
                        holidayDuration === "FULL_DAY"
                          ? "bg-rose-100 border-rose-400 text-rose-900 dark:bg-rose-950/60 dark:border-rose-700 dark:text-rose-200"
                          : "bg-background border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Full Day (No Attendance)
                    </button>
                    <button
                      type="button"
                      onClick={() => setHolidayDuration("HALF_DAY")}
                      className={cn(
                        "px-3 py-2 rounded-xl border text-xs font-bold transition-colors",
                        holidayDuration === "HALF_DAY"
                          ? "bg-amber-100 border-amber-400 text-amber-900 dark:bg-amber-950/60 dark:border-amber-700 dark:text-amber-200"
                          : "bg-background border-border text-muted-foreground hover:text-foreground"
                      )}
                    >
                      Half-Day Holiday
                    </button>
                  </div>

                  {holidayDuration === "HALF_DAY" && (
                    <div className="space-y-1.5 pt-1">
                      <Label className="text-xs font-semibold">Which Half is Off?</Label>
                      <Select
                        value={halfDaySession}
                        onValueChange={(v) => setHalfDaySession(v as HalfDaySession)}
                      >
                        <SelectTrigger className="h-9 text-xs bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="AFTERNOON">Afternoon Off (Morning Classes Run)</SelectItem>
                          <SelectItem value="MORNING">Morning Off (Afternoon Classes Run)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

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

          {!editingEvent && supportsHolidayOptions && (
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
              <div>
                <Label htmlFor="notify-holiday-toggle" className="text-xs font-semibold cursor-pointer">
                  Notify Teachers &amp; Parents
                </Label>
                <p className="text-[11px] text-muted-foreground">
                  Send an in-app notification to affected classes or campus
                </p>
              </div>
              <Switch
                id="notify-holiday-toggle"
                checked={notifyUsers}
                onCheckedChange={setNotifyUsers}
              />
            </div>
          )}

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
