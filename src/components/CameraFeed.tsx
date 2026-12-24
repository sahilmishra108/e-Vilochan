import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Card } from '@/components/ui/card';
import { Camera, Square, Loader2, AlertTriangle, RefreshCw } from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useToast } from '@/hooks/use-toast';
import { connectSocket } from '@/lib/socket';
import { extractVitalsWithOCR, OCRProgress } from '@/lib/ocr';
import { monitorROIs, VitalsData, ROI } from '@/types/vitals';
import { useAuth } from '@/contexts/AuthContext';
import { API_BASE_URL } from '@/config';
import VitalCard from './VitalCard';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Settings2, Save, X } from 'lucide-react';

interface CameraFeedProps {
  patientId?: string | null;
}

const CameraFeed = ({ patientId }: CameraFeedProps) => {
  const [isCapturing, setIsCapturing] = useState(false);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [extractionInterval, setExtractionInterval] = useState(3000); // Default 3s
  const [ocrProgress, setOcrProgress] = useState<OCRProgress | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [latestVitals, setLatestVitals] = useState<VitalsData | null>(null);
  const [vitalsHistory, setVitalsHistory] = useState<any[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();
  const { authFetch, token, user, logout } = useAuth();
  const socketRef = useRef<any>(null);

  // ROI Selection States
  const [isROIMode, setIsROIMode] = useState(false);
  const [customROIs, setCustomROIs] = useState<ROI[]>(monitorROIs);
  const [drawingROI, setDrawingROI] = useState<Partial<ROI> | null>(null);
  const [selectedROILabel, setSelectedROILabel] = useState<string>('HR');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initialize global socket
    socketRef.current = connectSocket(token, logout);

    return () => {
      socketRef.current?.disconnect();
    };
  }, [token]);

  useEffect(() => {
    // Get available cameras
    const getCameras = async () => {
      try {
        // Request permission primarily to get labels, then stop immediately to release lock
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ video: true });
          stream.getTracks().forEach(track => track.stop());
        } catch (err) {
          console.warn("Could not get initial camera permission or stream:", err);
        }

        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter(device => device.kind === 'videoinput');
        setDevices(videoDevices);

        if (videoDevices.length > 0 && !selectedDeviceId) {
          setSelectedDeviceId(videoDevices[0].deviceId);
        }
      } catch (err) {
        console.error("Error enumerating devices:", err);
      }
    };

    getCameras();

    return () => {
      stopCapture();
    };
  }, [patientId]);

  useEffect(() => {
    if (isCapturing) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        captureAndProcess();
      }, extractionInterval);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [extractionInterval, isCapturing]);

  const startCapture = async () => {
    // Clear previous errors
    setCameraError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Camera not supported in this browser. Use Chrome/Edge/Firefox on a secure context (localhost/HTTPS).');
      return;
    }

    try {
      let stream;

      // 1. First Attempt: 720p (HD)
      try {
        const hdConstraints: MediaStreamConstraints = {
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
            : { width: { ideal: 1280 }, height: { ideal: 720 } }
        };
        stream = await navigator.mediaDevices.getUserMedia(hdConstraints);
      } catch (err: any) {
        console.warn("HD capture failed, trying fallbacks...", err.name);

        // 2. Fallback Attempt: 480p (VGA)
        try {
          const vgaConstraints: MediaStreamConstraints = {
            video: selectedDeviceId
              ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
              : { width: { ideal: 640 }, height: { ideal: 480 } }
          };
          stream = await navigator.mediaDevices.getUserMedia(vgaConstraints);
          toast({ title: "Low Res Mode", description: "Switched to VGA resolution.", variant: "default" });
        } catch (vgaErr) {
          // 3. Ultimate Fallback: No resolution constraints (Let browser decide)
          console.warn("VGA failed, trying minimal constraints...");
          try {
            const minimalConstraints: MediaStreamConstraints = {
              video: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true
            };
            stream = await navigator.mediaDevices.getUserMedia(minimalConstraints);
            toast({ title: "Minimal Mode", description: "Opened camera with default settings.", variant: "default" });
          } catch (finalErr) {
            throw finalErr; // All attempts failed
          }
        }
      }

      if (videoRef.current && stream) {
        videoRef.current.srcObject = stream;
        try { await videoRef.current.play(); } catch (e) { /* ignore */ }
        setIsCapturing(true);

        // Initial capture and process will start via the useEffect above

        // Notify doctors that monitoring has started
        socketRef.current?.emit('monitoring-started', {
          hospital_id: user?.hospital_id,
          icu_id: user?.icu_id,
          patient_id: patientId,
          staff_name: user?.name || 'Staff'
        });

        toast({
          title: "Camera started",
          description: `Capturing frames every ${extractionInterval / 1000} seconds`,
        });
      }
    } catch (error) {
      // Provide more explicit error messages
      const e = error as Error & { name?: string; constraint?: string };
      console.error('Camera error', e);
      let msg = 'Failed to access camera.';

      if (e) {
        if (e.name === 'NotAllowedError' || e.name === 'SecurityError' || e.name === 'PermissionDeniedError') {
          msg = 'Camera permission denied. Please allow access.';
        } else if (e.name === 'NotFoundError') {
          msg = 'Camera device not found.';
        } else if (e.name === 'NotReadableError') {
          msg = 'Camera is in use or USB bandwidth is full.';
        } else if (e.name === 'OverconstrainedError') {
          msg = `Resolution not supported${e.constraint ? ` (${e.constraint})` : ''}.`;
        } else {
          msg = `Error: ${e.name} - ${e.message}`;
        }
      } else {
        msg = 'Unknown error occurred.';
      }

      setCameraError(msg);
      toast({
        title: 'Camera Error',
        description: msg,
        variant: 'destructive',
      });
    }
  };

  const stopCapture = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }

    // Notify doctors that monitoring has stopped
    socketRef.current?.emit('monitoring-stopped', {
      patient_id: patientId,
      hospital_id: user?.hospital_id,
      icu_id: user?.icu_id
    });

    setLatestVitals(null);
    setVitalsHistory([]);
    setIsCapturing(false);
  };

  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    // Initialize Web Worker
    workerRef.current = new Worker(new URL('../workers/ocr.worker.ts', import.meta.url), { type: 'module' });

    workerRef.current.onmessage = (e) => {
      const { status, progress, message, result } = e.data;

      if (status === 'initializing' || status === 'processing' || status === 'recognizing') {
        setOcrProgress({ status, progress, message });
      } else if (status === 'completed' && result) {
        setOcrProgress(null);
        setIsProcessing(false);

        // Handle successful result
        if (result.vitals && Object.values(result.vitals).some((v: any) => v !== null)) {
          handleVitalsUpdate(result.vitals);
        }
      } else if (status === 'error') {
        setOcrProgress(null);
        setIsProcessing(false);
        // console.error("Worker error:", message);
      }
    };

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  const handleVitalsUpdate = async (vitals: any) => {
    setLatestVitals(vitals);
    setVitalsHistory(prev => {
      const newHistory = [...prev, {
        time: new Date().toLocaleTimeString('en-GB'),
        HR: vitals?.HR,
        SpO2: vitals?.SpO2
      }];
      return newHistory.slice(-20);
    });

    // Save to backend
    try {
      await authFetch(`${API_BASE_URL}/api/vitals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patient_id: patientId,
          hr: vitals.HR,
          pulse: vitals.Pulse,
          spo2: vitals.SpO2,
          abp: vitals.ABP,
          pap: vitals.PAP,
          etco2: vitals.EtCO2,
          awrr: vitals.awRR,
          additional_data: vitals.additional_data,
          source: 'camera'
        })
      });
    } catch (error) {
      console.error('Failed to save vitals:', error);
    }

    // Broadcast to doctors via socket
    socketRef.current?.emit('vital-update', {
      ...vitals,
      patient_id: patientId,
      hospital_id: user?.hospital_id,
      icu_id: user?.icu_id,
      timestamp: new Date().toISOString()
    });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!isROIMode || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;

    setDrawingROI({
      label: selectedROILabel,
      x,
      y,
      width: 0,
      height: 0
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isROIMode || !drawingROI || !containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const currentX = (e.clientX - rect.left) / rect.width;
    const currentY = (e.clientY - rect.top) / rect.height;

    setDrawingROI(prev => ({
      ...prev,
      width: currentX - (prev?.x || 0),
      height: currentY - (prev?.y || 0)
    }));
  };

  const handleMouseUp = () => {
    if (!isROIMode || !drawingROI) return;

    // Normalize if drawn backwards
    const finalROI: ROI = {
      label: drawingROI.label || selectedROILabel,
      x: drawingROI.width! < 0 ? drawingROI.x! + drawingROI.width! : drawingROI.x!,
      y: drawingROI.height! < 0 ? drawingROI.y! + drawingROI.height! : drawingROI.y!,
      width: Math.abs(drawingROI.width!),
      height: Math.abs(drawingROI.height!),
    };

    // A click without a drag keeps the zone that was already there.
    if (finalROI.width < 0.01 || finalROI.height < 0.01) {
      setDrawingROI(null);
      return;
    }

    // Update customROIs
    setCustomROIs(prev => {
      const filtered = prev.filter(r => r.label !== finalROI.label);
      return [...filtered, finalROI];
    });

    setDrawingROI(null);
    toast({
      title: `${finalROI.label} Zone Set`,
      description: "Remember to save your layout after finishing.",
    });
  };

  const saveROIs = async () => {
    try {
      // For now, we'll store in local storage or could add a backend endpoint
      localStorage.setItem(`rois_${patientId}`, JSON.stringify(customROIs));
      setIsROIMode(false);
      toast({
        title: "Layout Saved",
        description: "Custom analysis zones updated successfully.",
      });
    } catch (err) {
      console.error("Failed to save ROIs", err);
    }
  };

  const captureAndProcess = () => {
    if (!videoRef.current || !canvasRef.current || !workerRef.current) return;

    const video = videoRef.current;

    // Check if video is ready
    if (video.readyState !== 4) return;

    if (isProcessing) return; // Added this line

    setIsProcessing(true);

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx) return;

    // Set canvas size to match video
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw current frame
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    // Get image as base64
    const imageBase64 = canvas.toDataURL('image/jpeg', 0.6); // Lower quality for streaming speed
    setPreviewUrl(imageBase64);

    // Offload to Worker
    workerRef.current.postMessage({
      imageBase64,
      rois: customROIs, // Use customROIs instead of monitorROIs
      token: token // Pass token to worker
    });
  };

  // Re-fetch function exposed to UI
  const refreshDevices = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter(device => device.kind === 'videoinput');
      setDevices(videoDevices);

      // If no device acts as selected but we have devices, select the first one
      if (videoDevices.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoDevices[0].deviceId);
      }

      toast({ title: "Devices Refreshed", description: `Found ${videoDevices.length} camera(s)` });
    } catch (err) {
      console.error("Error refreshing devices:", err);
      toast({ title: "Refresh Failed", description: "Could not enumerate devices", variant: "destructive" });
    }
  };

  return (
    <Card className="camera-panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Bedside camera</h2>

        <div className="flex flex-wrap items-center gap-2">
          {!isCapturing && (
            <Button variant="ghost" size="icon" className="h-9 w-9" onClick={refreshDevices} aria-label="Refresh camera list">
              <RefreshCw className="h-4 w-4" />
            </Button>
          )}

          {!isCapturing && devices.length > 0 && (
            <Select value={selectedDeviceId} onValueChange={setSelectedDeviceId}>
              <SelectTrigger className="h-9 w-[180px]">
                <SelectValue placeholder="Select camera" />
              </SelectTrigger>
              <SelectContent>
                {devices.map((device) => (
                  <SelectItem key={device.deviceId} value={device.deviceId}>
                    {device.label || `Camera ${devices.indexOf(device) + 1}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="flex items-center gap-2 px-1">
            <Slider
              value={[extractionInterval / 1000]}
              onValueChange={(vals) => setExtractionInterval(vals[0] * 1000)}
              min={3}
              max={30}
              step={1}
              className="w-24"
              aria-label="Seconds between readings"
            />
            <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">every {extractionInterval / 1000} s</span>
          </div>

          {isCapturing && (
            <Button variant="outline" size="sm" onClick={() => setIsROIMode(!isROIMode)}>
              {isROIMode ? <X className="mr-2 h-4 w-4" /> : <Settings2 className="mr-2 h-4 w-4" />}
              {isROIMode ? 'Cancel' : 'Adjust zones'}
            </Button>
          )}

          {isROIMode && (
            <Button variant="outline" size="sm" onClick={saveROIs}>
              <Save className="mr-2 h-4 w-4" />
              Save zones
            </Button>
          )}

          {!isCapturing ? (
            <Button size="sm" onClick={() => { setCameraError(null); startCapture(); }}>
              <Camera className="mr-2 h-4 w-4" />
              Start analysis
            </Button>
          ) : (
            <Button size="sm" variant="destructive" onClick={stopCapture}>
              <Square className="mr-2 h-4 w-4" />
              Stop
            </Button>
          )}
        </div>
      </div>

      {/* Kept outside the drawing surface: a click there would redraw the selected zone. */}
      {isROIMode && (
        <div className="flex flex-wrap items-center gap-1.5 border-b px-4 py-2">
          <span className="mr-1 text-xs font-medium">Zone to draw</span>
          {['HR', 'Pulse', 'SpO2', 'ABP', 'PAP', 'EtCO2', 'awRR'].map((label) => (
            <Button
              key={label}
              variant={selectedROILabel === label ? 'default' : 'outline'}
              size="sm"
              aria-pressed={selectedROILabel === label}
              onClick={() => setSelectedROILabel(label)}
              className="h-7 px-2.5 text-xs"
            >
              {label}
            </Button>
          ))}
          <span className="ml-auto text-xs text-muted-foreground">Drag on the picture to draw it</span>
        </div>
      )}

      {/* Only the video may sit in the normal flow here: the zone editor is sized to it. */}
      {/* Height is capped by narrowing the box, so it stays 16:9 and the zones still line up. */}
      <div className="bg-slate-950">
        <div className="relative mx-auto w-full max-w-[calc(52vh*16/9)] overflow-hidden">
          {isCapturing && (
            <div className="absolute left-3 top-3 z-20 flex items-center gap-2 rounded bg-black/70 px-2 py-1 text-xs font-medium text-white">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              Camera live
              {isProcessing && (
                <span className="flex items-center gap-1 text-slate-300">
                  · <Loader2 className="h-3 w-3 animate-spin" />
                  {ocrProgress ? `${ocrProgress.message} ${ocrProgress.progress}%` : 'Reading'}
                </span>
              )}
            </div>
          )}

          {isCapturing && latestVitals && (
            <dl className="absolute bottom-3 right-3 z-20 flex gap-4 rounded bg-black/70 px-3 py-2 text-white">
              {[
                { label: 'HR', value: latestVitals.HR || '—' },
                { label: 'SpO₂', value: latestVitals.SpO2 ? `${latestVitals.SpO2}%` : '—' },
                { label: 'ABP', value: latestVitals.ABP || '—' },
              ].map((item) => (
                <div key={item.label} className="text-center">
                  <dt className="text-[11px] text-slate-300">{item.label}</dt>
                  <dd className="text-lg font-semibold tabular-nums">{item.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {/* Zone editor */}
          {isROIMode && (
            <div
              className="absolute inset-0 z-50 cursor-crosshair"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
            >
              {customROIs.map((roi) => (
                <div
                  key={roi.label}
                  className="absolute flex items-center justify-center border-2 border-primary bg-primary/20"
                  style={{
                    left: `${roi.x * 100}%`,
                    top: `${roi.y * 100}%`,
                    width: `${roi.width * 100}%`,
                    height: `${roi.height * 100}%`,
                  }}
                >
                  <span className="rounded bg-primary px-1 text-[10px] font-semibold text-primary-foreground">{roi.label}</span>
                </div>
              ))}

              {drawingROI && (
                <div
                  className="absolute border-2 border-white bg-white/20"
                  style={{
                    left: `${Math.min(drawingROI.x!, drawingROI.x! + drawingROI.width!) * 100}%`,
                    top: `${Math.min(drawingROI.y!, drawingROI.y! + drawingROI.height!) * 100}%`,
                    width: `${Math.abs(drawingROI.width!) * 100}%`,
                    height: `${Math.abs(drawingROI.height!) * 100}%`,
                  }}
                />
              )}

            </div>
          )}

          <div ref={containerRef} className="relative">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="aspect-video h-auto w-full object-cover"
            />
            <canvas ref={canvasRef} className="hidden" />
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4">
        {cameraError && (
          <p role="alert" className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            {cameraError}
          </p>
        )}

        <div>
          <h3 className="mb-2 text-sm font-semibold">Readings from this camera</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <VitalCard label="HR" value={latestVitals?.HR ?? null} />
            <VitalCard label="SpO2" value={latestVitals?.SpO2 ?? null} />
            <VitalCard label="ABP" value={latestVitals?.ABP ?? null} />
            <VitalCard label="awRR" value={latestVitals?.awRR ?? null} />
            <VitalCard label="EtCO2" value={latestVitals?.EtCO2 ?? null} />
            <VitalCard label="Pulse" value={latestVitals?.Pulse ?? null} />
            <VitalCard label="PAP" value={latestVitals?.PAP ?? null} />
          </div>
        </div>

        <div>
          <h3 className="mb-2 text-sm font-semibold">Trend this session</h3>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={vitalsHistory} margin={{ top: 4, right: 8, bottom: 0, left: -20 }}>
                <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="time" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} minTickGap={40} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} />
                <Tooltip contentStyle={{ background: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 6, fontSize: 12 }} />
                <Legend iconType="plainline" wrapperStyle={{ fontSize: 12 }} />
                <Line type="linear" dataKey="HR" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} isAnimationActive={false} />
                <Line type="linear" dataKey="SpO2" name="SpO₂" stroke="hsl(var(--muted-foreground))" strokeWidth={2} strokeDasharray="4 3" dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </Card>
  );
};

export default CameraFeed;