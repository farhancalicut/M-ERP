"use client";

import { useEffect, useState } from "react";
import { Subject, TimetableDayKey, TimetableSlot, User } from "@/types/schema";
import { TIMETABLE_DAYS } from "@/features/timetable/services/timetableService";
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
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Coffee, BookOpen } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface TimetableSlotDialogProps {
  isOpen: boolean;
  onClose: () => void;
  targetDay: TimetableDayKey;
  editingSlot: TimetableSlot | null;
  existingDaySlots: TimetableSlot[];
  subjects: Subject[];
  teachers: User[];
  weekendDays: number[];
  defaultTeacherName?: string;
  onSave: (slot: TimetableSlot, applyToDays: TimetableDayKey[]) => Promise<void>;
}

function addMinutesToHHMM(hhmm: string, mins: number): string {
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return "10:00";
  const total = Math.min(23 * 60 + 59, (h || 0) * 60 + (m || 0) + mins);
  const nh = Math.floor(total / 60);
  const nm = total % 60;
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`;
}

export function TimetableSlotDialog({
  isOpen,
  onClose,
  targetDay,
  editingSlot,
  existingDaySlots,
  subjects,
  teachers,
  weekendDays,
  defaultTeacherName,
  onSave,
}: TimetableSlotDialogProps) {
  const [isBreak, setIsBreak] = useState(false);
  const [subjectId, setSubjectId] = useState<string>("CUSTOM");
  const [subjectName, setSubjectName] = useState("");
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("09:45");
  const [teacherId, setTeacherId] = useState<string>("CUSTOM");
  const [teacherName, setTeacherName] = useState("");
  const [room, setRoom] = useState("");
  const [selectedDays, setSelectedDays] = useState<TimetableDayKey[]>([targetDay]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (editingSlot) {
      setIsBreak(!!editingSlot.isBreak);
      setSubjectId(editingSlot.subjectId || "CUSTOM");
      setSubjectName(editingSlot.subjectName);
      setStartTime(editingSlot.startTime);
      setEndTime(editingSlot.endTime);
      setTeacherId(editingSlot.teacherId || "CUSTOM");
      setTeacherName(editingSlot.teacherName || "");
      setRoom(editingSlot.room || "");
      setSelectedDays([targetDay]);
    } else {
      const sorted = [...existingDaySlots].sort((a, b) =>
        a.endTime.localeCompare(b.endTime)
      );
      const lastEnd = sorted.length > 0 ? sorted[sorted.length - 1]!.endTime : "09:00";
      setIsBreak(false);
      setSubjectId(subjects.length > 0 ? (subjects[0]!.id || "CUSTOM") : "CUSTOM");
      setSubjectName(subjects.length > 0 ? subjects[0]!.name : "");
      setStartTime(lastEnd);
      setEndTime(addMinutesToHHMM(lastEnd, 45));
      setTeacherId("CUSTOM");
      setTeacherName(defaultTeacherName || "");
      setRoom("");
      setSelectedDays([targetDay]);
    }
  }, [isOpen, editingSlot, targetDay, existingDaySlots, subjects, defaultTeacherName]);

  const weekendSet = new Set(weekendDays);

  const toggleDay = (dayKey: TimetableDayKey) => {
    setSelectedDays((prev) =>
      prev.includes(dayKey)
        ? prev.length > 1
          ? prev.filter((d) => d !== dayKey)
          : prev
        : [...prev, dayKey]
    );
  };

  const selectAllWorkingDays = () => {
    const working = TIMETABLE_DAYS.filter((d) => !weekendSet.has(d.jsDay)).map(
      (d) => d.key
    );
    setSelectedDays(working.length > 0 ? working : [targetDay]);
  };

  const handleSubjectSelect = (val: string) => {
    setSubjectId(val);
    if (val !== "CUSTOM") {
      const found = subjects.find((s) => s.id === val);
      if (found) setSubjectName(found.name);
    }
  };

  const handleTeacherSelect = (val: string) => {
    setTeacherId(val);
    if (val === "NONE") {
      setTeacherName("");
    } else if (val !== "CUSTOM") {
      const found = teachers.find((t) => (t.uid || t.id) === val);
      if (found) setTeacherName(found.displayName || "");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalSubject = subjectName.trim() || (isBreak ? "Break" : "");
    if (!finalSubject) {
      toast.error("Please enter a subject or activity name.");
      return;
    }
    if (!startTime || !endTime || endTime <= startTime) {
      toast.error("End time must be after start time.");
      return;
    }

    setSaving(true);
    try {
      const slot: TimetableSlot = {
        id:
          editingSlot?.id ||
          `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        startTime,
        endTime,
        subjectName: finalSubject,
        ...(isBreak ? { isBreak: true } : {}),
        ...(!isBreak && subjectId !== "CUSTOM" ? { subjectId } : {}),
        ...(!isBreak && teacherName.trim()
          ? { teacherName: teacherName.trim() }
          : {}),
        ...(!isBreak && teacherId !== "CUSTOM" && teacherId !== "NONE"
          ? { teacherId }
          : {}),
        ...(room.trim() ? { room: room.trim() } : {}),
      };

      await onSave(slot, editingSlot ? [targetDay] : selectedDays);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Failed to save period");
    } finally {
      setSaving(false);
    }
  };

  const targetDayLabel =
    TIMETABLE_DAYS.find((d) => d.key === targetDay)?.label || targetDay;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-[500px] rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isBreak ? (
              <Coffee className="h-5 w-5 text-[#D4971C]" />
            ) : (
              <BookOpen className="h-5 w-5 text-[#5A7224] dark:text-[#ABC270]" />
            )}
            {editingSlot ? `Edit Period (${targetDayLabel})` : `Add Period (${targetDayLabel})`}
          </DialogTitle>
          <DialogDescription>
            Configure subject, timing, and teacher for this class period.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Break Toggle */}
          <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-3.5 py-2.5">
            <div>
              <Label htmlFor="break-toggle" className="text-xs font-semibold cursor-pointer">
                Break / Assembly / Prayer Slot
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Highlight this slot as a break or non-teaching interval
              </p>
            </div>
            <Switch
              id="break-toggle"
              checked={isBreak}
              onCheckedChange={(checked) => {
                setIsBreak(checked);
                if (checked && (!subjectName || subjects.some((s) => s.name === subjectName))) {
                  setSubjectName("Break");
                }
              }}
            />
          </div>

          {/* Subject Selection / Input */}
          {!isBreak && subjects.length > 0 && (
            <div className="space-y-1.5">
              <Label>Subject</Label>
              <Select value={subjectId} onValueChange={handleSubjectSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose subject" />
                </SelectTrigger>
                <SelectContent>
                  {subjects.map((sub) => (
                    <SelectItem key={sub.id} value={sub.id!}>
                      {sub.name}
                    </SelectItem>
                  ))}
                  <SelectItem value="CUSTOM">Custom Subject / Activity</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          {(isBreak || subjectId === "CUSTOM" || subjects.length === 0) && (
            <div className="space-y-1.5">
              <Label htmlFor="slot-subject">
                {isBreak ? "Interval Label *" : "Subject / Activity Name *"}
              </Label>
              <Input
                id="slot-subject"
                placeholder={isBreak ? "e.g. Lunch Break / Prayer" : "e.g. Quran Hifz"}
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                required
              />
            </div>
          )}

          {/* Start & End Time */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="slot-start">Start Time *</Label>
              <Input
                id="slot-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="slot-end">End Time *</Label>
              <Input
                id="slot-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Teacher & Room */}
          {!isBreak && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Teacher (Optional)</Label>
                {teachers.length > 0 ? (
                  <Select value={teacherId} onValueChange={handleTeacherSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select teacher" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="NONE">Unassigned</SelectItem>
                      {teachers.map((t) => (
                        <SelectItem key={t.uid || t.id} value={(t.uid || t.id)!}>
                          {t.displayName}
                        </SelectItem>
                      ))}
                      <SelectItem value="CUSTOM">Enter Manually</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    placeholder="Teacher name"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                  />
                )}
                {teachers.length > 0 && teacherId === "CUSTOM" && (
                  <Input
                    placeholder="Enter teacher name"
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    className="mt-1.5"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="slot-room">Room / Note (Optional)</Label>
                <Input
                  id="slot-room"
                  placeholder="e.g. Room 2 / Hall"
                  value={room}
                  onChange={(e) => setRoom(e.target.value)}
                />
              </div>
            </div>
          )}

          {/* Apply to Multiple Days (only on create) */}
          {!editingSlot && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Apply to Days</Label>
                <button
                  type="button"
                  onClick={selectAllWorkingDays}
                  className="text-[11px] font-semibold text-[#5A7224] dark:text-[#ABC270] hover:underline cursor-pointer"
                >
                  All Working Days
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TIMETABLE_DAYS.map((d) => {
                  const active = selectedDays.includes(d.key);
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => toggleDay(d.key)}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer",
                        active
                          ? "bg-[#ABC270] text-[#473C33] border-[#ABC270]"
                          : "bg-background text-muted-foreground border-border hover:bg-muted"
                      )}
                    >
                      {d.short}
                    </button>
                  );
                })}
              </div>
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
              {editingSlot ? "Save Changes" : "Add Period"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
