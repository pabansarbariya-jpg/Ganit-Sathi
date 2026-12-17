import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Flashlight,
  ImagePlus,
  RefreshCw,
  SwitchCamera,
  X,
} from "lucide-react";
import {
  captureVideoFrame,
  ProcessedCapture,
  processImageFile,
} from "../utils/imageProcessing";

interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (capture: ProcessedCapture) => void;
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onCapture,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [cameraStatus, setCameraStatus] = useState<
    "initializing" | "ready" | "unavailable"
  >("initializing");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const startCamera = useCallback(
    async (preferredFacing: "environment" | "user") => {
      stopCameraStream();
      setCameraStatus("initializing");
      setStatusMessage("");

      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        setCameraStatus("unavailable");
        setStatusMessage(
          "Live camera preview is not supported in this browser. Use the button below to open your phone camera or upload a photo."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack && typeof videoTrack.getCapabilities === "function") {
          const caps = videoTrack.getCapabilities() as MediaTrackCapabilities & {
            torch?: boolean;
          };
          setTorchSupported(Boolean(caps?.torch));
        }

        setCameraStatus("ready");
      } catch (err) {
        const errName = err instanceof Error ? err.name : "";
        setCameraStatus("unavailable");
        if (errName === "NotAllowedError" || errName === "PermissionDeniedError") {
          setStatusMessage(
            "Camera permission was denied. Allow camera access in your browser, or use the button below to capture or pick a photo directly."
          );
        } else if (errName === "NotFoundError" || errName === "DevicesNotFoundError") {
          setStatusMessage(
            "No live camera was detected on this device. You can take a photo or choose an image of your math question below."
          );
        } else {
          setStatusMessage(
            "Could not open live camera preview. Tap below to use your device camera or choose a photo."
          );
        }
      }
    },
    [stopCameraStream]
  );

  useEffect(() => {
    if (isOpen) {
      startCamera(facingMode);
    } else {
      stopCameraStream();
    }
    return () => {
      stopCameraStream();
    };
  }, [isOpen, facingMode, startCamera, stopCameraStream]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleToggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    try {
      const next = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const handleSwitchCamera = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleCaptureClick = () => {
    if (!videoRef.current || cameraStatus !== "ready" || isCapturing) return;
    setIsCapturing(true);
    try {
      const capture = captureVideoFrame(videoRef.current);
      stopCameraStream();
      onCapture(capture);
    } catch {
      setStatusMessage("Failed to capture photo. Please try again.");
    } finally {
      setIsCapturing(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setIsCapturing(true);
    try {
      const capture = await processImageFile(file);
      stopCameraStream();
      onCapture(capture);
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Could not process selected photo."
      );
    } finally {
      setIsCapturing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950 flex flex-col"
      role="dialog"
      aria-modal="true"
      aria-label="Math Question Camera Scanner"
    >
      {/* Hidden native mobile camera / gallery input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Top scanner bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-950/90 border-b border-slate-800 text-white shrink-0">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-200 hover:bg-slate-800 transition-colors focus-visible:outline-2 focus-visible:outline-white"
          aria-label="Close camera scanner"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="text-center px-2">
          <p className="font-display text-base font-semibold tracking-tight text-white">
            Scan Math Question
          </p>
          <p className="text-xs text-slate-400">
            Point at printed or handwritten problem
          </p>
        </div>

        <div className="flex items-center gap-1">
          {torchSupported && cameraStatus === "ready" ? (
            <button
              type="button"
              onClick={handleToggleTorch}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors ${
                torchOn
                  ? "bg-amber-500 text-slate-950"
                  : "text-slate-200 hover:bg-slate-800"
              }`}
              aria-label={torchOn ? "Turn off flash" : "Turn on flash"}
            >
              <Flashlight className="w-5 h-5" />
            </button>
          ) : (
            <div className="w-[44px]" />
          )}
        </div>
      </div>

      {/* Camera viewfinder stage */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-slate-900">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover ${
            cameraStatus === "ready" ? "opacity-100" : "opacity-0"
          }`}
        />

        {/* Framing reticle overlay when camera is active */}
        {cameraStatus === "ready" && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6">
            <div className="relative w-full max-w-md aspect-[4/3] rounded-2xl">
              {/* Four crisp framing corners */}
              <span className="absolute top-0 left-0 w-9 h-9 border-t-4 border-l-4 border-white rounded-tl-xl" />
              <span className="absolute top-0 right-0 w-9 h-9 border-t-4 border-r-4 border-white rounded-tr-xl" />
              <span className="absolute bottom-0 left-0 w-9 h-9 border-b-4 border-l-4 border-white rounded-bl-xl" />
              <span className="absolute bottom-0 right-0 w-9 h-9 border-b-4 border-r-4 border-white rounded-br-xl" />
            </div>
            <p className="mt-4 px-3.5 py-1.5 rounded-lg bg-slate-950/75 text-xs font-medium text-slate-100 backdrop-blur-sm">
              Keep equation, numbers, or diagram clear inside frame
            </p>
          </div>
        )}

        {/* Initializing spinner */}
        {cameraStatus === "initializing" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-12 h-12 rounded-full border-4 border-slate-700 border-t-blue-500 animate-spin mb-4" />
            <p className="font-display text-lg font-semibold">
              Opening Camera...
            </p>
            <p className="text-sm text-slate-400 mt-1 max-w-xs">
              Please allow camera access if prompted by your browser.
            </p>
          </div>
        )}

        {/* Unavailable fallback stage */}
        {cameraStatus === "unavailable" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white">
            <div className="w-full max-w-md bg-slate-900 border border-slate-700 rounded-2xl p-6">
              <div className="w-12 h-12 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center mx-auto mb-4">
                <Camera className="w-6 h-6" />
              </div>
              <h3 className="font-display text-lg font-semibold text-white">
                Use Camera or Photo Upload
              </h3>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                {statusMessage}
              </p>

              <div className="mt-5 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <Camera className="w-5 h-5" />
                  <span>Open Phone Camera / Upload Photo</span>
                </button>

                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-sm flex items-center justify-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Retry Live Camera</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom thumb-zone capture bar */}
      <div className="px-6 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] bg-slate-950 border-t border-slate-800 flex items-center justify-between max-w-xl w-full mx-auto shrink-0">
        {/* Upload / gallery shortcut */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isCapturing}
          className="min-h-[48px] min-w-[68px] flex flex-col items-center justify-center gap-1 rounded-xl text-slate-200 hover:bg-slate-800 px-3 py-1.5 transition-colors"
        >
          <ImagePlus className="w-5 h-5" />
          <span className="text-[11px] font-medium whitespace-nowrap">
            Photo
          </span>
        </button>

        {/* Primary Capture Shutter */}
        <button
          type="button"
          onClick={handleCaptureClick}
          disabled={cameraStatus !== "ready" || isCapturing}
          aria-label="Capture math question"
          className={`w-[72px] h-[72px] rounded-full p-1 border-4 transition-transform active:scale-95 flex items-center justify-center ${
            cameraStatus === "ready"
              ? "border-white bg-white/15 hover:bg-white/25"
              : "border-slate-700 bg-slate-800 opacity-50 cursor-not-allowed"
          }`}
        >
          <span className="w-full h-full rounded-full bg-white block" />
        </button>

        {/* Switch front / back camera */}
        <button
          type="button"
          onClick={handleSwitchCamera}
          disabled={isCapturing}
          className="min-h-[48px] min-w-[68px] flex flex-col items-center justify-center gap-1 rounded-xl text-slate-200 hover:bg-slate-800 px-3 py-1.5 transition-colors"
        >
          <SwitchCamera className="w-5 h-5" />
          <span className="text-[11px] font-medium whitespace-nowrap">
            Flip
          </span>
        </button>
      </div>
    </div>
  );
};
