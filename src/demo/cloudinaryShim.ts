function readBlobAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "/logo.png");
    reader.onerror = () => reject(new Error("Failed to read local file in demo mode"));
    reader.readAsDataURL(file);
  });
}

export const uploadToCloudinary = async (file: Blob | File): Promise<string> => {
  if (typeof FileReader === "undefined") {
    return "/logo.png";
  }
  return await readBlobAsDataUrl(file);
};

export const uploadAttachmentToCloudinary = async (
  file: File
): Promise<{
  fileName: string;
  fileUrl: string;
  fileType: string;
  fileSize: number;
}> => {
  const fileUrl = await uploadToCloudinary(file);
  return {
    fileName: file.name,
    fileUrl,
    fileType: file.type || "application/octet-stream",
    fileSize: file.size,
  };
};
