"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { 
  Upload, 
  X, 
  Eye, 
  Crop as CropIcon, 
  RefreshCw, 
  Trash2, 
  ZoomIn, 
  ZoomOut, 
  RotateCw, 
  RotateCcw, 
  Loader2, 
  Check 
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";

interface CloudinaryUploadProps {
  onUpload: (url: string) => void;
  defaultImage?: string | undefined;
  className?: string | undefined;
}

export function CloudinaryUpload({ onUpload, defaultImage, className }: CloudinaryUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [preview, setPreview] = useState(defaultImage || "");
  const [error, setError] = useState("");

  // Modals state
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isCropOpen, setIsCropOpen] = useState(false);

  // File reference & raw file
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedRawFile, setSelectedRawFile] = useState<File | null>(null);
  const [cropImageSrc, setCropImageSrc] = useState<string>("");

  // Crop transformations state
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageObjRef = useRef<HTMLImageElement | null>(null);

  // Sync defaultImage if it changes externally
  useEffect(() => {
    if (defaultImage !== undefined) {
      setPreview(defaultImage || "");
    }
  }, [defaultImage]);

  // Direct upload to Cloudinary (blob or file)
  const uploadToCloudinary = async (fileOrBlob: Blob | File): Promise<string | null> => {
    const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    const preset = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET;
    if (!cloudName || !preset) {
      throw new Error("Cloudinary configuration missing");
    }

    const formData = new FormData();
    formData.append("file", fileOrBlob);
    formData.append("upload_preset", preset);

    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: "POST",
      body: formData,
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || "Upload failed");
    }

    return data.secure_url;
  };

  // Handle file selection from local device
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input value so reselecting the exact same file fires onChange again
    e.target.value = "";

    const validTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!validTypes.includes(file.type)) {
      setError("Please select a JPG, PNG, or WEBP image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5MB.");
      return;
    }

    setError("");
    setSelectedRawFile(file);

    // Read as Data URL and open Crop modal immediately
    const reader = new FileReader();
    reader.onload = (event) => {
      const src = event.target?.result as string;
      if (src) {
        setCropImageSrc(src);
        setZoom(1);
        setRotation(0);
        setPan({ x: 0, y: 0 });
        setIsCropOpen(true);
      }
    };
    reader.readAsDataURL(file);
  };

  // Open cropper for an existing uploaded image
  const handleOpenCropExisting = () => {
    if (!preview) return;
    setCropImageSrc(preview);
    setSelectedRawFile(null);
    setZoom(1);
    setRotation(0);
    setPan({ x: 0, y: 0 });
    setIsCropOpen(true);
  };

  // Load image object whenever cropImageSrc changes
  useEffect(() => {
    if (!cropImageSrc || !isCropOpen) {
      imageObjRef.current = null;
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      imageObjRef.current = img;
      renderCropCanvas();
    };
    img.onerror = () => {
      setError("Unable to load image for cropping.");
    };
    img.src = cropImageSrc;
  }, [cropImageSrc, isCropOpen]);

  // Re-render canvas whenever transformations change
  const renderCropCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = imageObjRef.current;
    if (!canvas || !img) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);

    // Background checkerboard / neutral pattern
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, size, size);

    ctx.save();
    // Center transformations
    ctx.translate(size / 2, size / 2);
    ctx.translate(pan.x, pan.y);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(zoom, zoom);

    // Maintain aspect ratio while covering the frame
    const imgAspect = img.width / img.height;
    let drawW = size;
    let drawH = size;
    if (imgAspect > 1) {
      drawW = size * imgAspect;
      drawH = size;
    } else {
      drawW = size;
      drawH = size / imgAspect;
    }

    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }, [pan, rotation, zoom]);

  useEffect(() => {
    if (isCropOpen) {
      renderCropCanvas();
    }
  }, [pan, rotation, zoom, isCropOpen, renderCropCanvas]);

  // Pointer drag events for Pan
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    panStartRef.current = { ...pan };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: panStartRef.current.x + dx,
      y: panStartRef.current.y + dy,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch drag events for mobile devices
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const touch = e.touches[0];
    if (touch && e.touches.length === 1) {
      setIsDragging(true);
      dragStartRef.current = { x: touch.clientX, y: touch.clientY };
      panStartRef.current = { ...pan };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    const touch = e.touches[0];
    if (!isDragging || !touch || e.touches.length !== 1) return;
    const dx = touch.clientX - dragStartRef.current.x;
    const dy = touch.clientY - dragStartRef.current.y;
    setPan({
      x: panStartRef.current.x + dx,
      y: panStartRef.current.y + dy,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // Confirm Crop and Upload
  const handleApplyCropAndUpload = async () => {
    const img = imageObjRef.current;
    const canvas = canvasRef.current;
    if (!img || !canvas) return;

    setIsUploading(true);
    setError("");

    try {
      // Export high-resolution 600x600 square canvas
      const exportCanvas = document.createElement("canvas");
      const exportSize = 600;
      exportCanvas.width = exportSize;
      exportCanvas.height = exportSize;
      const ctx = exportCanvas.getContext("2d");
      if (!ctx) throw new Error("Failed to create export canvas");

      const scaleRatio = exportSize / canvas.width;
      ctx.save();
      ctx.translate(exportSize / 2, exportSize / 2);
      ctx.translate(pan.x * scaleRatio, pan.y * scaleRatio);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(zoom * scaleRatio, zoom * scaleRatio);

      const imgAspect = img.width / img.height;
      let drawW = canvas.width;
      let drawH = canvas.width;
      if (imgAspect > 1) {
        drawW = canvas.width * imgAspect;
        drawH = canvas.width;
      } else {
        drawW = canvas.width;
        drawH = canvas.width / imgAspect;
      }

      ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
      ctx.restore();

      const blob = await new Promise<Blob | null>((resolve) => {
        exportCanvas.toBlob((b) => resolve(b), "image/jpeg", 0.92);
      });

      if (!blob) throw new Error("Canvas export failed");

      const uploadedUrl = await uploadToCloudinary(blob);
      if (uploadedUrl) {
        setPreview(uploadedUrl);
        onUpload(uploadedUrl);
        setIsCropOpen(false);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to crop and upload photo.");
    } finally {
      setIsUploading(false);
    }
  };

  // Upload original raw file directly without cropping
  const handleUploadOriginal = async () => {
    if (!selectedRawFile) return;
    setIsUploading(true);
    setError("");
    try {
      const uploadedUrl = await uploadToCloudinary(selectedRawFile);
      if (uploadedUrl) {
        setPreview(uploadedUrl);
        onUpload(uploadedUrl);
        setIsCropOpen(false);
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || "Failed to upload photo.");
    } finally {
      setIsUploading(false);
    }
  };

  // Delete photo
  const handleDeletePhoto = () => {
    setPreview("");
    setError("");
    onUpload("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <div className={`flex flex-col items-center gap-3 ${className || ""}`}>
      {/* Hidden file input for file selection */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelect}
        disabled={isUploading}
      />

      {preview ? (
        <div className="flex flex-col items-center gap-3">
          {/* Avatar Thumbnail */}
          <div className="relative group h-32 w-32 rounded-full overflow-hidden border-2 border-emerald-500/40 shadow-md bg-muted transition-all hover:ring-4 hover:ring-emerald-500/20">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img 
              src={preview} 
              alt="Student Photo" 
              className="h-full w-full object-cover" 
            />
            {/* Quick hover overlay with view shortcut */}
            <button
              type="button"
              onClick={() => setIsViewOpen(true)}
              className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white"
              title="Click to view full photo"
            >
              <Eye className="h-6 w-6" />
            </button>
          </div>

          {/* Action Toolbar for Uploaded Photo */}
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-1 shadow-sm">
            {/* 1. See / View Photo */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsViewOpen(true)}
              className="h-8 px-2.5 text-xs gap-1.5 text-slate-700 dark:text-slate-300 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
              title="View full photo"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>View</span>
            </Button>

            {/* 2. Crop Photo */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleOpenCropExisting}
              disabled={isUploading}
              className="h-8 px-2.5 text-xs gap-1.5 text-slate-700 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
              title="Crop or adjust framing"
            >
              <CropIcon className="h-3.5 w-3.5" />
              <span>Crop</span>
            </Button>

            {/* 3. Reselect Photo */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="h-8 px-2.5 text-xs gap-1.5 text-slate-700 dark:text-slate-300 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/30"
              title="Select a different photo"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Change</span>
            </Button>

            {/* 4. Delete Photo */}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleDeletePhoto}
              disabled={isUploading}
              className="h-8 px-2.5 text-xs gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
              title="Delete photo"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          </div>
        </div>
      ) : (
        /* Empty State: Upload Button */
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          className="flex h-32 w-32 cursor-pointer flex-col items-center justify-center rounded-full border-2 border-dashed border-muted-foreground/30 bg-muted/40 transition-all hover:bg-muted/80 hover:border-emerald-500 hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        >
          {isUploading ? (
            <div className="flex flex-col items-center">
              <Loader2 className="h-7 w-7 text-emerald-600 animate-spin mb-1" />
              <span className="text-[11px] text-muted-foreground">Uploading...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <Upload className="h-7 w-7 text-muted-foreground mb-1 group-hover:text-emerald-600" />
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Upload Photo</span>
              <span className="text-[10px] text-muted-foreground mt-0.5">JPG, PNG, WEBP</span>
            </div>
          )}
        </button>
      )}

      {isUploading && (
        <div className="flex items-center gap-1.5 text-xs text-emerald-600 font-medium">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Processing photo...</span>
        </div>
      )}

      {error && <p className="text-xs text-destructive text-center max-w-xs">{error}</p>}

      {/* ---------------- VIEW FULL PHOTO DIALOG ---------------- */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Student Photo</DialogTitle>
            <DialogDescription>Full resolution view of the uploaded photo</DialogDescription>
          </DialogHeader>

          <div className="flex justify-center p-2 bg-slate-900/5 rounded-lg border">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview}
              alt="Student Full Photo"
              className="max-h-[60vh] max-w-full rounded-md object-contain shadow-sm"
            />
          </div>

          <DialogFooter className="flex sm:justify-between items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setIsViewOpen(false);
                handleOpenCropExisting();
              }}
              className="gap-1.5"
            >
              <CropIcon className="h-3.5 w-3.5" />
              <span>Crop this Photo</span>
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => setIsViewOpen(false)}
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ---------------- CROP PHOTO DIALOG ---------------- */}
      <Dialog open={isCropOpen} onOpenChange={(open) => {
        if (!isUploading) setIsCropOpen(open);
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CropIcon className="h-4 w-4 text-emerald-600" />
              <span>Crop Student Photo</span>
            </DialogTitle>
            <DialogDescription>
              Drag to reposition, adjust zoom or rotate to fit passport framing.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col items-center gap-4 py-2">
            {/* Canvas Area with Passport Circular Guide */}
            <div className="relative w-[280px] h-[280px] rounded-xl overflow-hidden shadow-inner border border-slate-700 bg-slate-950 select-none">
              <canvas
                ref={canvasRef}
                width={280}
                height={280}
                className="w-full h-full cursor-grab active:cursor-grabbing touch-none"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
              />

              {/* Circular Passport Overlay Mask */}
              <div 
                className="absolute inset-0 pointer-events-none rounded-full border-2 border-white/80 shadow-[0_0_0_9999px_rgba(15,23,42,0.65)] m-3"
              />
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-30">
                <div className="w-full h-[1px] bg-white border-t border-dashed border-white/50" />
                <div className="h-full w-[1px] bg-white border-l border-dashed border-white/50 absolute" />
              </div>
            </div>

            {/* Crop Controls: Zoom Slider, Rotate, Reset */}
            <div className="w-full space-y-3 px-2">
              {/* Zoom Slider */}
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground shrink-0"
                  onClick={() => setZoom((z) => Math.max(1, Number((z - 0.2).toFixed(2))))}
                  title="Zoom Out"
                >
                  <ZoomOut className="h-4 w-4" />
                </Button>
                <Slider
                  value={[zoom]}
                  min={1}
                  max={3}
                  step={0.05}
                  onValueChange={(val) => setZoom(val[0] ?? 1)}
                  className="flex-1"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-muted-foreground shrink-0"
                  onClick={() => setZoom((z) => Math.min(3, Number((z + 0.2).toFixed(2))))}
                  title="Zoom In"
                >
                  <ZoomIn className="h-4 w-4" />
                </Button>
                <span className="text-xs font-mono text-muted-foreground w-10 text-right">
                  {Math.round(zoom * 100)}%
                </span>
              </div>

              {/* Rotate & Reset Buttons */}
              <div className="flex items-center justify-between pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="h-8 text-xs gap-1.5"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Rotate 90°</span>
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setZoom(1);
                    setRotation(0);
                    setPan({ x: 0, y: 0 });
                  }}
                  className="h-8 text-xs gap-1 text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsCropOpen(false)}
              disabled={isUploading}
            >
              Cancel
            </Button>
            {selectedRawFile && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleUploadOriginal}
                disabled={isUploading}
                className="text-xs text-muted-foreground"
              >
                Upload Without Cropping
              </Button>
            )}
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={handleApplyCropAndUpload}
              disabled={isUploading}
              className="gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Uploading...</span>
                </>
              ) : (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Crop & Save</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
