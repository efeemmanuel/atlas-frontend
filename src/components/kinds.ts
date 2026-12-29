/** The two kinds of business Atlas is for. The choice decides whether there are clients, and whose money is collected at the door. */
import { Bike, Store } from 'lucide-react';

export type Kind = 'others' | 'own';
export const KINDS = [
  { value: 'others' as Kind, icon: Bike, title: 'I deliver for other businesses', short: 'Goods of other businesses', about: 'Dispatch, courier and logistics companies.' },
  { value: 'own' as Kind, icon: Store, title: 'I sell and deliver my own goods', short: 'Our own goods', about: 'Online stores and shops with their own riders.' },
];
