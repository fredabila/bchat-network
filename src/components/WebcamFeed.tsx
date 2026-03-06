import React, { useEffect, useRef, useState } from 'react';
import { CameraOff } from 'lucide-react';

export default function WebcamFeed() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true })
      .then(stream => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch(err => {
        console.error("Camera error:", err);
        setHasError(true);
      });
  }, []);

  return (
    <div className="fixed bottom-6 right-6 w-48 h-36 bg-zinc-950 border border-emerald-500/30 rounded-xl overflow-hidden shadow-[0_0_20px_rgba(16,185,129,0.15)] z-50">
      {hasError ? (
        <div className="w-full h-full flex flex-col items-center justify-center text-red-500 bg-zinc-950">
          <CameraOff className="w-6 h-6 mb-2" />
          <span className="text-[10px] text-center px-2 uppercase tracking-wider">Camera Required<br/>for Anti-Cheat</span>
        </div>
      ) : (
        <>
          <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover transform scale-x-[-1]" />
          <div className="absolute top-2 left-2 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-2 py-1 rounded text-[10px] text-emerald-400 font-mono tracking-wider">
            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            MONITORING
          </div>
          <div className="absolute inset-0 border border-emerald-500/20 pointer-events-none rounded-xl" />
        </>
      )}
    </div>
  );
}
