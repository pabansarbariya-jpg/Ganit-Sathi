export interface ProcessedCapture {
  dataUrl: string;
  base64: string;
  mimeType: string;
}

const MAX_DIMENSION = 1440;
const JPEG_QUALITY = 0.88;

function resizeCanvasAndExport(
  sourceCanvas: HTMLCanvasElement
): ProcessedCapture {
  const { width, height } = sourceCanvas;
  const scale = Math.min(1, MAX_DIMENSION / Math.max(width, height));
  const targetW = Math.max(1, Math.round(width * scale));
  const targetH = Math.max(1, Math.round(height * scale));

  const outCanvas = document.createElement("canvas");
  outCanvas.width = targetW;
  outCanvas.height = targetH;
  const ctx = outCanvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to initialize image canvas.");
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(sourceCanvas, 0, 0, targetW, targetH);

  const mimeType = "image/jpeg";
  const dataUrl = outCanvas.toDataURL(mimeType, JPEG_QUALITY);
  const base64 = dataUrl.split(",")[1] || "";

  return { dataUrl, base64, mimeType };
}

export function captureVideoFrame(video: HTMLVideoElement): ProcessedCapture {
  const vw = video.videoWidth || 1280;
  const vh = video.videoHeight || 720;

  const canvas = document.createElement("canvas");
  canvas.width = vw;
  canvas.height = vh;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not capture camera frame.");
  }
  ctx.drawImage(video, 0, 0, vw, vh);
  return resizeCanvasAndExport(canvas);
}

export function processImageFile(file: File): Promise<ProcessedCapture> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected image."));
    reader.onload = () => {
      const result = String(reader.result || "");
      const img = new Image();
      img.onerror = () =>
        reject(new Error("Unsupported or corrupted image file."));
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Unable to process image."));
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve(resizeCanvasAndExport(canvas));
        } catch (err) {
          reject(err);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
