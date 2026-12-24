/** Serves MapLibre's map worker from the installed package (MapLibre 6 loads it as a separate file). */
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export async function GET() {
  const file = await readFile(path.join(process.cwd(), 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs'));
  return new Response(file, { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=86400' } });
}
