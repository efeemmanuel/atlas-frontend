/**
 * Sign with a finger, pen or mouse. Gives a PNG data URL, or '' when cleared.
 * Always dark ink on white, like paper: the picture is stored and later shown in any theme.
 */
'use client';
import { PointerEvent, useEffect, useRef } from 'react';
import { Button } from './button';

const WIDTH = 600;
const HEIGHT = 200;

export function SignaturePad({ label, onChange }: { label: string; onChange: (png: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  const clear = () => {
    const c = ref.current!.getContext('2d')!;
    c.fillStyle = 'white';
    c.fillRect(0, 0, WIDTH, HEIGHT);
  };
  useEffect(clear, []);

  const at = (e: PointerEvent) => {
    const box = ref.current!.getBoundingClientRect();
    return [((e.clientX - box.left) / box.width) * WIDTH, ((e.clientY - box.top) / box.height) * HEIGHT] as const;
  };
  const start = (e: PointerEvent) => {
    ref.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const c = ref.current!.getContext('2d')!;
    Object.assign(c, { strokeStyle: 'black', lineWidth: 3, lineCap: 'round', lineJoin: 'round' });
    c.beginPath();
    c.moveTo(...at(e));
  };
  const move = (e: PointerEvent) => {
    if (!drawing.current) return;
    const c = ref.current!.getContext('2d')!;
    c.lineTo(...at(e));
    c.stroke();
  };
  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(ref.current!.toDataURL('image/png'));
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-fg">{label}</span>
        <Button size="sm" variant="ghost" onClick={() => { clear(); onChange(''); }}>Clear</Button>
      </div>
      <canvas ref={ref} width={WIDTH} height={HEIGHT} role="img" aria-label={label} onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} className="block w-full touch-none rounded-ctl border border-line" />
    </div>
  );
}
