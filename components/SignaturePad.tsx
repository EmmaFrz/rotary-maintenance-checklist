"use client";

import { useEffect, useRef } from "react";
import SignaturePadLib from "signature_pad";

interface SignaturePadProps {
  /** Accessible name and visible title of the box. */
  label: string;
  /** Current signature as a PNG data URL, or null when empty. */
  value: string | null;
  onChange: (value: string | null) => void;
}

/**
 * Finger, pen and mouse signature box (SPEC 8). The canvas is scaled to devicePixelRatio
 * and keeps the drawing when the tablet rotates or the window resizes.
 */
export function SignaturePad({ label, value, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<SignaturePadLib | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const canvas = canvasRef.current!;
    const pad = new SignaturePadLib(canvas, { penColor: "#000" }); // transparent background
    padRef.current = pad;
    pad.addEventListener("endStroke", () => onChangeRef.current(pad.toDataURL("image/png")));

    const resize = () => {
      const ratio = Math.max(window.devicePixelRatio || 1, 1);
      const width = canvas.offsetWidth;
      const height = canvas.offsetHeight;
      if (canvas.width === width * ratio && canvas.height === height * ratio) return;
      const strokes = pad.toData();
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      canvas.getContext("2d")!.scale(ratio, ratio);
      pad.clear();
      if (strokes.length > 0) pad.fromData(strokes);
      else if (valueRef.current) void pad.fromDataURL(valueRef.current, { width, height });
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return () => {
      observer.disconnect();
      pad.off();
      padRef.current = null;
    };
  }, []);

  // Clearing from outside (e.g. "Edit report") empties the canvas too.
  useEffect(() => {
    if (value === null && padRef.current && !padRef.current.isEmpty()) padRef.current.clear();
  }, [value]);

  function clear() {
    padRef.current?.clear();
    onChange(null);
  }

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-slate-800">{label}</span>
        <button type="button" onClick={clear} disabled={!value} className="btn-secondary">
          Clear
        </button>
      </div>
      <canvas
        ref={canvasRef}
        aria-label={label}
        data-empty={value ? "false" : "true"}
        className="block h-44 w-full touch-none rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 data-[empty=false]:border-blue-300 data-[empty=false]:bg-white"
      />
    </div>
  );
}
