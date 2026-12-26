/** Opens the import page of a list. Shows nothing to people who may not import. */
'use client';
import { FileUp } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui';
import { ImportKind, IMPORTS, useCanImport } from './kinds';

export function ImportButton({ kind }: { kind: ImportKind }) {
  const router = useRouter();
  if (!useCanImport(kind)) return null;
  return <Button variant="secondary" className="max-sm:!hidden" icon={<FileUp className="h-4 w-4" />} onClick={() => router.push(`${IMPORTS[kind].list}/import`)}>Import</Button>;
}
