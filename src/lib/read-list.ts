/**
 * Reads a pasted list of deliveries, as people really send them: rows from a spreadsheet, one line each, or a few lines each with a blank line between.
 * It guesses which part is the name, phone, address, goods and money. A person checks every row before anything is saved.
 */
export interface ReadRow { name: string; phone: string; address: string; item: string; collect: string; note: string }

const PHONE = /\+?\d(?:[\s\-().]{0,2}\d){9,13}/;
const MONEY = /(?:₦|NGN|\bN(?=\s?\d))\s?(\d[\d,]*(?:\.\d+)?)\s?(k\b)?|\b(\d[\d,]*(?:\.\d+)?)\s?(k)\b/i;
const PLACE = /\b(street|str|st|road|rd|avenue|ave|close|crescent|cres|estate|way|lane|drive|phase|plaza|junction|bus ?stop|opposite|opp|beside|behind|block|blk|flat|house|shop|suite|floor|layout|gra|market|mall|school|church|mosque|hotel|gate|roundabout|expressway|express)\b/i;
const LABELS: [RegExp, keyof ReadRow][] = [
  [/^(receiver('?s)? ?name|full ?name|name|receiver|customer|buyer)$/i, 'name'], [/^(phone|phone ?(number|no\.?)|tel|telephone|mobile|whatsapp|number|contact)$/i, 'phone'],
  [/^(address|delivery address|location|deliver to|destination|to)$/i, 'address'], [/^(items?|goods|products?|package|parcel|description|what)$/i, 'item'],
  [/^(amount|price|collect|to collect|cash|cod|pay|money|balance|total)$/i, 'collect'], [/^(note|notes|comment|remark|remarks)$/i, 'note'],
];
const labelOf = (s: string) => LABELS.find(([r]) => r.test(s.trim()))?.[1];
const digits = (s: string) => s.replace(/\D/g, '');
/** The first phone number in a text, and what stands before and after it. A number that starts with 0 has 11 digits at most: what follows is a house number. */
function phoneIn(s: string) {
  const m = s.match(PHONE);
  if (!m) return null;
  let phone = m[0];
  if (phone.startsWith('0')) while (digits(phone).length > 11) phone = phone.slice(0, -1);
  phone = phone.trim();
  return { phone, before: s.slice(0, m.index), after: s.slice(m.index! + phone.length) };
}
const amount = (n: string, k?: string) => String(Number(n.replace(/,/g, '')) * (k ? 1000 : 1));
const blank = (): ReadRow => ({ name: '', phone: '', address: '', item: '', collect: '', note: '' });
const add = (r: ReadRow, k: keyof ReadRow, v: string, by = ', ') => { const x = v.trim(); if (x) r[k] = r[k] ? `${r[k]}${by}${x}` : x; };

function put(r: ReadRow, key: keyof ReadRow, value: string) {
  if (key === 'collect') {
    const m = value.match(MONEY), bare = value.match(/\d[\d,]*(?:\.\d+)?/);
    if (m) r.collect = amount(m[1] ?? m[3], m[2] ?? m[4]); else if (bare) r.collect = amount(bare[0]);
  } else if (key === 'phone' && r.phone) add(r, 'note', `Other phone ${value}`);
  else add(r, key, value);
}

/** One delivery out of its pieces, in the order they were written. */
function guess(pieces: string[], oneLine: boolean): ReadRow {
  const r = blank(), rest: { text: string; afterPlace: boolean }[] = [];
  let place = false;
  const todo = [...pieces];
  while (todo.length) {
    let p = todo.shift()!.trim();
    const label = p.match(/^([a-z' ]{2,20}?)\s*[:=]\s*(.+)$/i), key = label && labelOf(label[1]);
    if (key) { put(r, key, label[2]); place = key === 'address'; continue; }
    const found = phoneIn(p);
    if (found) { put(r, 'phone', found.phone); todo.unshift(found.before, found.after); continue; }
    const looksPlace = PLACE.test(p) || /^([Nn]o\.? ?)?\d+\w?,?\s+[A-Z][a-z]{2,}/.test(p) && !/^\d+\s?(x|pcs?|pieces?|pairs?|bags?|boxe?s?|packs?|cartons?|sets?)\b/i.test(p);
    const money = !looksPlace && p.match(MONEY);
    if (money && !r.collect) { r.collect = amount(money[1] ?? money[3], money[2] ?? money[4]); p = p.replace(money[0], ' '); }
    p = p.replace(/\s+/g, ' ').replace(/^[\s,.;:\-–]+|[\s,;:\-–]+$/g, '').replace(/^(collect|pay|cash|cod|call|phone|tel)$/i, '');
    if (!p) continue;
    if (/^\d[\d,]*(\.\d+)?$/.test(p)) { if (!r.collect && Number(p.replace(/,/g, '')) >= 100) r.collect = amount(p); continue; }
    if (looksPlace) { add(r, 'address', p); place = true; continue; }
    if (!r.name && !place) { r.name = p; continue; }
    rest.push({ text: p, afterPlace: place });
  }
  // The town often stands alone behind the street.
  while (rest.length && rest[0].afterPlace && (rest.length > 1 || (oneLine && /^[A-Z][a-zA-Z' ]+$/.test(rest[0].text)))) add(r, 'address', rest.shift()!.text);
  if (!r.address && rest.length > 1) r.address = rest.shift()!.text;
  for (const x of rest) add(r, 'item', x.text);
  return r;
}

const bullet = (s: string) => s.replace(/^\s*(?:\(?\d{1,3}[.)]\s+|[-*•]\s+)/, '');

export function readList(text: string): ReadRow[] {
  const lines = text.replace(/\r/g, '').split('\n').map((l) => l.replace(/\s+$/, ''));
  const full = lines.filter((l) => l.trim());
  if (!full.length) return [];

  if (full.filter((l) => l.includes('\t')).length > full.length / 2) {
    const cells = full.map((l) => l.split('\t').map((c) => c.trim()));
    const head = cells[0].map(labelOf);
    if (head.filter(Boolean).length < 2) return cells.map((c) => guess(c, true));
    return cells.slice(1).map((c) => { const r = blank(); c.forEach((v, i) => v && put(r, head[i] ?? 'note', v)); return r; });
  }

  const numbered = full.filter((l) => /^\s*\(?\d{1,3}[.)]\s/.test(l)).length;
  const withPhone = full.filter((l) => l.replace(PHONE, '') !== l && l.replace(PHONE, '').replace(/[^a-z]/gi, '').length > 5).length;
  let blocks: string[][];
  if (withPhone >= full.length / 2 && withPhone > 0) blocks = full.map((l) => [l]);
  else if (numbered > 1) blocks = full.reduce<string[][]>((all, l) => { if (/^\s*\(?\d{1,3}[.)]\s/.test(l) || !all.length) all.push([l]); else all[all.length - 1].push(l); return all; }, []);
  else blocks = lines.reduce<string[][]>((all, l) => { if (!l.trim()) all.push([]); else all[all.length - 1].push(l); return all; }, [[]]).filter((b) => b.length);

  return blocks.map((b) => {
    const clean = b.map(bullet), one = clean.length === 1;
    return guess(one ? clean[0].split(/\s*[;|]\s*|\s+[-–]\s+|,(?!\d{3}\b)\s*/) : clean, one);
  });
}
