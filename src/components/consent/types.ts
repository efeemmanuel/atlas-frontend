/** What people can be asked to agree to, as the Atlas team sees it. */
export interface ConsentKind {
  kind: string; name: string; when: string;
  /** Words to begin with while nobody has written any. */
  start: { title: string; body: string };
  /** The one in use comes first. None = nobody is asked. Version 0 came with Atlas. */
  versions: { version: number; title: string; body: string; note: string; at: string | null; by: string | null; agreed: number }[];
}
