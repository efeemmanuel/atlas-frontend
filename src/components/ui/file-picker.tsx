/** Choose one file: click it, or drop a file on it. */
'use client';
import { FileUp } from 'lucide-react';
import { useId, useState } from 'react';

export function FilePicker({ label, accept, help, file, onChange, required }: { label: string; accept: string; help?: string; file: File | null; onChange: (f: File | null) => void; required?: boolean }) {
  const id = useId();
  const [over, setOver] = useState(false);
  return (
    <div className="space-y-1.5">
      <span id={`${id}-label`} className="block text-sm font-medium text-fg">{label}</span>
      <label
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files[0]) onChange(e.dataTransfer.files[0]); }}
        className={`flex cursor-pointer flex-col items-center gap-2 rounded-ctl border border-dashed px-4 py-6 text-center transition focus-within:border-brand focus-within:ring-2 focus-within:ring-brand-soft hover:bg-surface-2 ${over ? 'border-brand bg-brand-soft' : 'border-muted/50'}`}
      >
        <FileUp className="h-6 w-6 text-muted" aria-hidden />
        <span className="max-w-full break-words text-sm font-medium text-fg">{file ? file.name : 'Choose a file or drop it here'}</span>
        {help && <span id={`${id}-help`} className="text-xs text-muted">{file ? 'Click to choose another' : help}</span>}
        {/* Cleared on click, so choosing the same file again after fixing it still counts. */}
        <input type="file" className="sr-only" accept={accept} required={required && !file} aria-labelledby={`${id}-label`} aria-describedby={help ? `${id}-help` : undefined} onClick={(e) => { e.currentTarget.value = ''; }} onChange={(e) => e.target.files?.[0] && onChange(e.target.files[0])} />
      </label>
    </div>
  );
}
