/**
 * Shared client-side utilities for validating, previewing, and safely downloading
 * uploaded attachments (especially PDFs stored on Cloudinary).
 */

export function isPdfFileMeta(
  fileName?: string | null,
  fileType?: string | null,
  fileUrl?: string | null
): boolean {
  const name = (fileName || "").toLowerCase();
  const type = (fileType || "").toLowerCase();
  const baseWithoutQuery = (fileUrl || "").split("?")[0] ?? "";
  const urlPath = (baseWithoutQuery.split("#")[0] ?? "").toLowerCase();

  return (
    type === "application/pdf" ||
    name.endsWith(".pdf") ||
    urlPath.endsWith(".pdf")
  );
}

/**
 * Normalizes a file URL for inline preview:
 * - Older Cloudinary PDF uploads injected `/fl_attachment/` into `/image/upload/`,
 *   which forces `Content-Disposition: attachment` and breaks iframe previews.
 * - Legacy `.heic`/`.heif` image uploads on Cloudinary cannot render directly in
 *   Chrome/Android/Windows browsers; adding `f_jpg,q_auto` serves a standard JPEG.
 */
export function getPreviewableFileUrl(fileUrl: string): string {
  if (!fileUrl) return "";
  let normalized = fileUrl;
  if (
    normalized.includes("res.cloudinary.com") &&
    normalized.includes("/image/upload/fl_attachment/")
  ) {
    normalized = normalized.replace("/image/upload/fl_attachment/", "/image/upload/");
  }
  const basePath = (normalized.split("?")[0] ?? "").toLowerCase();
  if (
    normalized.includes("res.cloudinary.com") &&
    normalized.includes("/image/upload/") &&
    /\.(heic|heif)$/i.test(basePath) &&
    !normalized.includes("/image/upload/f_jpg")
  ) {
    normalized = normalized.replace("/image/upload/", "/image/upload/f_jpg,q_auto/");
  }
  return normalized;
}

/**
 * Builds a Google Docs embedded viewer URL for public HTTP(S) PDF URLs.
 * Useful on Android/iOS browsers and installed PWAs where `<iframe src="*.pdf">` is unsupported.
 */
export function getGoogleDocsViewerUrl(fileUrl: string): string {
  const cleanUrl = getPreviewableFileUrl(fileUrl);
  return `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(cleanUrl)}`;
}

/**
 * Checks whether the first 1 KB of a local File contains the `%PDF-` signature.
 */
export async function validatePdfMagicHeader(file: File): Promise<boolean> {
  try {
    const headerSlice = file.slice(0, 1024);
    const text = await headerSlice.text();
    return text.includes("%PDF-");
  } catch {
    return false;
  }
}

/**
 * Produces a clean ASCII filename for Cloudinary `/raw/upload` URLs so mobile
 * browsers and PDF viewers never choke on spaces or non-ASCII URL segments.
 */
export function toSafeCloudinaryFilename(originalName: string): string {
  const trimmed = (originalName || "document").trim();
  const lastDot = trimmed.lastIndexOf(".");
  const ext = lastDot > 0 ? trimmed.slice(lastDot).toLowerCase().replace(/[^.a-z0-9]/g, "") : "";
  const rawStem = lastDot > 0 ? trimmed.slice(0, lastDot) : trimmed;
  const cleanStem = rawStem
    .normalize("NFKD")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 60);

  const stem = cleanStem || `file_${Date.now()}`;
  return `${stem}${ext || ""}`;
}

export function sanitizeDownloadFilename(fileName: string, isPdf = false): string {
  const cleaned = (fileName || "document")
    .replace(/[\\/:*?"<>|]/g, "_")
    .trim() || "document";

  if (isPdf && !cleaned.toLowerCase().endsWith(".pdf")) {
    return `${cleaned}.pdf`;
  }
  return cleaned;
}

export async function downloadFileSafely(options: {
  fileUrl: string;
  fileName: string;
  fileType?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const rawUrl = options.fileUrl?.trim();
  if (!rawUrl) {
    return { ok: false, error: "No file link available." };
  }

  if (rawUrl.includes("console.firebase.google.com")) {
    return {
      ok: false,
      error: "Invalid link: A Firebase Console link was saved instead of the actual file.",
    };
  }

  const isPdf = isPdfFileMeta(options.fileName, options.fileType, rawUrl);
  const cleanName = sanitizeDownloadFilename(options.fileName, isPdf);

  // Direct data URLs (e.g., demo mode)
  if (rawUrl.startsWith("data:") || rawUrl.startsWith("blob:")) {
    const a = document.createElement("a");
    a.href = rawUrl;
    a.download = cleanName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return { ok: true };
  }

  const fetchUrl = getPreviewableFileUrl(rawUrl);

  try {
    const res = await fetch(fetchUrl);
    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        return {
          ok: false,
          error:
            "File access was denied by Cloudinary. Please ensure 'Allow delivery of PDF and ZIP files' is enabled in Cloudinary Security settings.",
        };
      }
      return {
        ok: false,
        error: `Failed to download file (HTTP ${res.status}).`,
      };
    }

    const blob = await res.blob();
    if (blob.size === 0) {
      return { ok: false, error: "Downloaded file is empty (0 bytes)." };
    }

    if (isPdf) {
      if (blob.type.toLowerCase().includes("text/html")) {
        return {
          ok: false,
          error: "The link returned a web page instead of a PDF file.",
        };
      }
      const head = await blob.slice(0, 16).text();
      if (/^\s*(<!doctype|<html)/i.test(head)) {
        return {
          ok: false,
          error: "The link returned HTML instead of a valid PDF document.",
        };
      }
    }

    const typedBlob = isPdf
      ? new Blob([blob], { type: "application/pdf" })
      : blob;

    const blobUrl = window.URL.createObjectURL(typedBlob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = cleanName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 1500);
    return { ok: true };
  } catch {
    // CORS-restricted third-party links (e.g. external board URLs) fall back to opening in browser tab
    window.open(rawUrl, "_blank", "noopener,noreferrer");
    return { ok: true };
  }
}
