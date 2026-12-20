import { toSafeCloudinaryFilename, validatePdfMagicHeader } from "./fileUtils";

export const uploadToCloudinary = async (file: Blob | File): Promise<string> => {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;

  if (!cloudName || !uploadPreset) {
    throw new Error("Cloudinary configuration missing in environment variables.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("upload_preset", uploadPreset);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error?.message || "Failed to upload image to Cloudinary");
  }

  const data = await response.json();
  return data.secure_url;
};

export const uploadAttachmentToCloudinary = async (
  file: File
): Promise<{
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
}> => {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  if (!cloudName) throw new Error("Cloudinary not configured");

  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  if (isPdf) {
    const validPdf = await validatePdfMagicHeader(file);
    if (!validPdf) {
      throw new Error("The selected file does not appear to be a valid PDF document.");
    }
  }

  const formData = new FormData();
  const safeName = toSafeCloudinaryFilename(file.name);
  const uploadFilename = isPdf && !safeName.toLowerCase().endsWith(".pdf") ? `${safeName}.pdf` : safeName;
  formData.append("file", file, uploadFilename);
  formData.append("upload_preset", process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || "");

  const resourceEndpoint = isPdf ? "raw" : "auto";

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceEndpoint}/upload`, {
    method: "POST",
    body: formData,
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || "Upload failed");
  }

  const finalUrl: string = data.secure_url;

  return {
    fileName: file.name,
    fileUrl: finalUrl,
    fileType: file.type || (isPdf ? "application/pdf" : "application/octet-stream"),
    fileSize: file.size,
  };
};
