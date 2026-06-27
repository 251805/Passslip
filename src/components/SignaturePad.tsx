/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from "react";
import { Trash2, Check, PenTool } from "lucide-react";

interface SignaturePadProps {
  id: string;
  onSave: (dataUrl: string) => void;
  onClear: () => void;
  savedSignature?: string;
  placeholder?: string;
  strokeColor?: string;
}

export default function SignaturePad({
  id,
  onSave,
  onClear,
  savedSignature,
  placeholder = "Sign here",
  strokeColor = "#1e3a8a" // dark blue signature ink
}: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Handle high DPI screens
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    // Context style
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // Set background color to transparent/white
    ctx.fillStyle = "rgba(0, 0, 0, 0)";
    ctx.fillRect(0, 0, rect.width, rect.height);
  }, [strokeColor, savedSignature]);

  // Handle window resizing
  useEffect(() => {
    const handleResize = () => {
      const canvas = canvasRef.current;
      if (!canvas || hasDrawn || savedSignature) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2.5;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [hasDrawn, savedSignature, strokeColor]);

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    
    // Check if touch event or mouse event
    if ("touches" in e) {
      if (e.touches.length === 0) return null;
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    e.preventDefault();

    const coords = getCoordinates(e);
    if (!coords) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (!isDrawing) return;
    setIsDrawing(false);

    const canvas = canvasRef.current;
    if (canvas) {
      // Save signature as base64 string
      const dataUrl = canvas.toDataURL("image/png");
      onSave(dataUrl);
    }
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    setHasDrawn(false);
    onClear();
  };

  return (
    <div id={`signature-container-${id}`} ref={containerRef} className="relative w-full">
      {savedSignature ? (
        <div className="relative border border-slate-200 rounded bg-slate-50 flex flex-col items-center justify-center h-28 overflow-hidden">
          <img
            src={savedSignature}
            alt="Saved signature"
            className="max-h-24 max-w-full object-contain pointer-events-none"
            referrerPolicy="no-referrer"
          />
          <div className="absolute bottom-1 left-2 text-[10px] text-emerald-600 font-bold uppercase tracking-wider flex items-center gap-1 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100">
            <Check size={10} /> Digitally Signed
          </div>
          <div className="absolute bottom-1 right-2 flex items-center gap-2">
            <button
              type="button"
              onClick={handleClear}
              className="text-red-500 hover:text-red-700 hover:underline flex items-center gap-1 font-medium cursor-pointer bg-white px-2 py-1 rounded text-[10px]"
              title="Remove Signature"
            >
              <Trash2 size={12} /> Clear
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col border border-dashed border-slate-300 rounded bg-white overflow-hidden">
          <div className="relative h-28 w-full bg-slate-50 cursor-crosshair">
            <canvas
              ref={canvasRef}
              onMouseDown={startDrawing}
              onMouseMove={draw}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={draw}
              onTouchEnd={stopDrawing}
              className="absolute inset-0 w-full h-full touch-none"
            />
            {!hasDrawn && (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 pointer-events-none text-xs gap-1">
                <PenTool size={16} />
                <span>{placeholder}</span>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
            <span>Use mouse or touch screen</span>
            <div className="flex items-center gap-3 h-5">
              <button
                type="button"
                onClick={handleClear}
                disabled={!hasDrawn}
                className={`flex items-center gap-1 font-medium cursor-pointer ${
                  hasDrawn
                    ? "text-red-500 hover:text-red-700 hover:underline"
                    : "text-red-300 cursor-not-allowed"
                }`}
              >
                <Trash2 size={12} /> Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
