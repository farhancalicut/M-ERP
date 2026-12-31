"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { NonTeachingStaff } from "@/types/schema";
import {
  NON_TEACHING_DESIGNATIONS,
  nonTeachingStaffService,
} from "@/features/staff/services/nonTeachingStaffService";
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
import { FormField } from "@/components/forms/FormField";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface EditNonTeachingStaffDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  staff: NonTeachingStaff | null;
  actorUid: string;
  onSaved: () => void;
}

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export function EditNonTeachingStaffDialog({
  open,
  onOpenChange,
  staff,
  actorUid,
  onSaved,
}: EditNonTeachingStaffDialogProps) {
  const [displayName, setDisplayName] = useState("");
  const [designationChoice, setDesignationChoice] = useState<string>("Clerk");
  const [customDesignation, setCustomDesignation] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [email, setEmail] = useState("");
  const [joiningDateStr, setJoiningDateStr] = useState("");
  const [address, setAddress] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [identityMarks, setIdentityMarks] = useState("");
  const [status, setStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!staff || !open) return;
    setDisplayName(staff.displayName || "");
    const rawDesignation = staff.designation || "Other";
    const isPreset = (NON_TEACHING_DESIGNATIONS as readonly string[]).includes(rawDesignation);
    if (isPreset) {
      setDesignationChoice(rawDesignation);
      setCustomDesignation("");
    } else {
      setDesignationChoice("Other");
      setCustomDesignation(rawDesignation);
    }
    setContactNumber(staff.contactNumber || "");
    setEmail(staff.email || "");
    if (staff.joiningDate && typeof staff.joiningDate.toDate === "function") {
      setJoiningDateStr(staff.joiningDate.toDate().toISOString().split("T")[0] || "");
    } else {
      setJoiningDateStr("");
    }
    setAddress(staff.address || "");
    setBloodGroup(staff.bloodGroup || "");
    setIdentityMarks(staff.identityMarks || "");
    setStatus(staff.status === "INACTIVE" ? "INACTIVE" : "ACTIVE");
  }, [staff, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staff?.id) return;

    const finalDesignation =
      designationChoice === "Other"
        ? customDesignation.trim() || "Other"
        : designationChoice;

    if (!displayName.trim()) {
      toast.error("Please enter the staff member's name.");
      return;
    }
    if (!contactNumber.trim()) {
      toast.error("Please enter a contact number.");
      return;
    }

    setSaving(true);
    try {
      await nonTeachingStaffService.update(
        staff.id,
        {
          displayName,
          designation: finalDesignation,
          contactNumber,
          email,
          joiningDate: joiningDateStr ? new Date(joiningDateStr) : null,
          address,
          bloodGroup,
          identityMarks,
          status,
        },
        actorUid
      );
      toast.success("Non-teaching staff details updated");
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update staff member");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl">
        <DialogHeader>
          <DialogTitle>Edit Non-Teaching Staff</DialogTitle>
          <DialogDescription>
            Record-only profile (no login account). Used for directory and payroll.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Full Name" required>
              <Input
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Enter full name"
              />
            </FormField>
            <FormField label="Contact Number" required>
              <Input
                required
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="Phone number"
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Designation / Job Title" required>
              <Select value={designationChoice} onValueChange={setDesignationChoice}>
                <SelectTrigger>
                  <SelectValue placeholder="Select designation" />
                </SelectTrigger>
                <SelectContent>
                  {NON_TEACHING_DESIGNATIONS.map((d) => (
                    <SelectItem key={d} value={d}>
                      {d}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>

            <FormField label="Status" required>
              <Select
                value={status}
                onValueChange={(v) => setStatus(v as "ACTIVE" | "INACTIVE")}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
          </div>

          {designationChoice === "Other" && (
            <FormField label="Specify Designation">
              <Input
                value={customDesignation}
                onChange={(e) => setCustomDesignation(e.target.value)}
                placeholder="e.g. Caretaker, Electrician"
              />
            </FormField>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Email (Optional)">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Optional contact email"
              />
            </FormField>
            <FormField label="Joining Date">
              <Input
                type="date"
                value={joiningDateStr}
                onChange={(e) => setJoiningDateStr(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Address">
            <Input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Full address"
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Blood Group">
              <Select
                value={bloodGroup || "NONE"}
                onValueChange={(v) => setBloodGroup(v === "NONE" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select Blood Group" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">Not Specified</SelectItem>
                  {BLOOD_GROUPS.map((bg) => (
                    <SelectItem key={bg} value={bg}>
                      {bg}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label="Identity Marks">
              <Input
                value={identityMarks}
                onChange={(e) => setIdentityMarks(e.target.value)}
                placeholder="Any visible identification mark"
              />
            </FormField>
          </div>

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
