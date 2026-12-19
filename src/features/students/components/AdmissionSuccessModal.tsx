import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import {
  buildLoginCredentialsMessage,
  formatWhatsAppPhone,
  openWhatsAppChat,
} from "@/utils/whatsapp";

interface AdmissionSuccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentName: string;
  parentMobile?: string | undefined;
  madrassaName?: string | undefined;
  credentials?: {
    email?: string;
    password: string;
  } | null;
}

export function AdmissionSuccessModal({
  isOpen,
  onClose,
  studentName,
  parentMobile,
  madrassaName,
  credentials,
}: AdmissionSuccessModalProps) {
  const canSendWhatsApp = Boolean(credentials && formatWhatsAppPhone(parentMobile));

  const handleCopy = async () => {
    if (!credentials) return;
    const text = `Welcome to HikmaERP!
App Link: https://hikmaerp.vercel.app
Login Email: ${credentials.email || "N/A"}
Temporary Password: ${credentials.password}

Open https://hikmaerp.vercel.app and sign in with these details to set your password.`;
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Credentials copied to clipboard");
    } catch {
      toast.error("Failed to copy credentials");
    }
  };

  const handleSendWhatsApp = () => {
    if (!credentials || !parentMobile) return;
    const msg = buildLoginCredentialsMessage({
      ...(madrassaName ? { madrassaName } : {}),
      studentNames: studentName,
      loginId: credentials.email || "N/A",
      tempPassword: credentials.password,
      roleLabel: "Parent",
    });
    if (!openWhatsAppChat(parentMobile, msg)) {
      toast.error("Parent mobile number is invalid for WhatsApp");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>Student Admitted Successfully</DialogTitle>
          <DialogDescription>
            {studentName} has been admitted.
          </DialogDescription>
        </DialogHeader>
        
        {credentials && (
          <div className="space-y-4">
            <div className="p-4 bg-muted rounded-xl space-y-2 text-sm font-mono">
              <p><span className="text-muted-foreground">App Link:</span> https://hikmaerp.vercel.app</p>
              <p><span className="text-muted-foreground">Login Email:</span> {credentials.email}</p>
              <p><span className="text-muted-foreground">Temp Password:</span> <span className="font-bold">{credentials.password}</span></p>
            </div>
            <p className="text-xs text-muted-foreground">
              Share these first-login credentials with the parent. They will set their permanent password on first login without needing to re-enter admission details.
            </p>
          </div>
        )}

        <DialogFooter className="flex flex-wrap gap-2 justify-end">
          {credentials && (
            <>
              {canSendWhatsApp && (
                <Button
                  type="button"
                  onClick={handleSendWhatsApp}
                  className="bg-[#25D366] hover:bg-[#20BD5A] text-white font-semibold"
                >
                  <MessageCircle className="w-4 h-4 mr-1.5" />
                  WhatsApp
                </Button>
              )}
              <Button variant="outline" onClick={handleCopy}>
                Copy
              </Button>
              <Button variant="outline" onClick={handlePrint}>
                Print
              </Button>
            </>
          )}
          <Button onClick={onClose}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
