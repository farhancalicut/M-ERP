"use client";

import { useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { uploadAttachmentToCloudinary } from "@/lib/cloudinary";

export interface AttachmentData {
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
}

export const DEFAULT_ALLOWED_ATTACHMENT_ACCEPT =
  ".jpg,.jpeg,.png,.webp,.gif,.pdf,image/jpeg,image/png,image/webp,image/gif,application/pdf";

const HEIC_MIME_TYPES = new Set([
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);

function isHeicFile(file: File): boolean {
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  return HEIC_MIME_TYPES.has(mime) || /\.(heic|heif)$/i.test(name);
}

function isFileAllowedByAccept(file: File, accept: string): boolean {
  if (!accept || accept.trim() === "*/*") return true;
  const tokens = accept
    .split(",")
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  if (tokens.length === 0) return true;

  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();

  return tokens.some((token) => {
    if (token === "*/*") return true;
    if (token.startsWith(".")) {
      if (name.endsWith(token)) return true;
      if ((token === ".jpg" || token === ".jpeg") && mime === "image/jpeg") return true;
      return false;
    }
    if (token.endsWith("/*")) {
      const prefix = token.slice(0, -1);
      return mime.startsWith(prefix);
    }
    if (mime && mime === token) return true;
    if (token === "application/pdf" && name.endsWith(".pdf")) return true;
    if (token === "image/jpeg" && /\.(jpg|jpeg)$/i.test(name)) return true;
    if (token === "image/png" && name.endsWith(".png")) return true;
    if (token === "image/webp" && name.endsWith(".webp")) return true;
    if (token === "image/gif" && name.endsWith(".gif")) return true;
    return false;
  });
}

interface FileUploadProps {
  onUpload: (attachment: AttachmentData) => void;
  maxSizeMB?: number;
  accept?: string;
  label?: string;
  allowedDescription?: string;
}

export function FileUpload({
  onUpload,
  maxSizeMB = 5,
  accept = DEFAULT_ALLOWED_ATTACHMENT_ACCEPT,
  label = "Upload File",
  allowedDescription = "JPG, PNG, WEBP, GIF or PDF",
}: FileUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState("");

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const resetInput = () => {
      e.target.value = "";
    };

    if (isHeicFile(file)) {
      const msg =
        "HEIC/HEIF photos are not supported. Please upload a JPG, PNG, WEBP image or PDF (on iPhone, set Camera > Formats > Most Compatible).";
      setError(msg);
      toast.error("Unsupported Image Format (.heic)", { description: msg });
      resetInput();
      return;
    }

    if (!isFileAllowedByAccept(file, accept)) {
      const msg = `This file format is not allowed. Please upload: ${allowedDescription}.`;
      setError(msg);
      toast.error("File Format Not Allowed", { description: msg });
      resetInput();
      return;
    }

    // Type and size limits
    const isImage =
      file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif)$/i.test(file.name);
    const limitMB = isImage ? 1 : maxSizeMB;

    if (file.size > limitMB * 1024 * 1024) {
      const msg = `File must be less than ${limitMB}MB.`;
      setError(msg);
      toast.error(msg);
      resetInput();
      return;
    }

    setError("");
    setIsUploading(true);

    try {
      const attachment = await uploadAttachmentToCloudinary(file);
      onUpload(attachment);
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : "An error occurred during upload.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsUploading(false);
      resetInput();
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-4">
        <label className="flex h-10 cursor-pointer items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50">
          {isUploading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Upload className="mr-2 h-4 w-4" />
          )}
          {isUploading ? "Uploading..." : label}
          <input
            type="file"
            className="hidden"
            accept={accept}
            onChange={handleUpload}
            disabled={isUploading}
          />
        </label>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
