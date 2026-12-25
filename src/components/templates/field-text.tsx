/** A text box with a "Put in" menu: the fields Atlas fills in when the message goes out ({{customer}}). */
'use client';
import { Braces } from 'lucide-react';
import { useRef } from 'react';
import { Input, Menu, MenuItem, Textarea } from '@/components/ui';
import type { Field } from './types';

export function FieldText({ label, value, onChange, fields, rows, mono, help, maxLength }: { label: string; value: string; onChange: (v: string) => void; fields: Field[]; /** Without: one line. */ rows?: number; mono?: boolean; help?: string; maxLength?: number }) {
  const box = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const put = (key: string) => {
    const [from, to] = [box.current?.selectionStart ?? value.length, box.current?.selectionEnd ?? value.length];
    const text = `{{${key}}}`;
    onChange(value.slice(0, from) + text + value.slice(to));
    requestAnimationFrame(() => {
      box.current?.focus();
      box.current?.setSelectionRange(from + text.length, from + text.length);
    });
  };
  const same = { ref: box, value, maxLength, help, 'aria-label': label, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-fg">{label}</span>
        <Menu trigger={() => <button type="button" className="inline-flex items-center gap-1.5 rounded-ctl px-2 py-1 text-xs font-medium text-brand hover:bg-brand-soft"><Braces className="h-3.5 w-3.5" aria-hidden />Put in</button>}>
          <div className="thin-scroll max-h-72 w-64 overflow-y-auto">
            {fields.map((f) => <MenuItem key={f.key} onClick={() => put(f.key)}><span className="min-w-0"><span className="block truncate">{f.label}{f.must && ' (needed)'}</span><span className="block text-xs text-muted">{`{{${f.key}}}`}</span></span></MenuItem>)}
          </div>
        </Menu>
      </div>
      {rows ? <Textarea {...same} rows={rows} spellCheck={!mono} className={mono ? 'font-mono text-xs leading-relaxed' : ''} /> : <Input {...same} />}
    </div>
  );
}
