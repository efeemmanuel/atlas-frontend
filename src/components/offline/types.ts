/** Work done without a connection that Atlas refused once it arrived, as GET /sync/attention/office returns it. */
export interface OfflineUpdate {
  key: string;
  type: string;
  sentBy: 'me' | 'driver' | 'receiver';
  happenedAt: string;
  receivedAt: string;
  reason: string;
  record: { id: string; number: string } | null;
  location: string | null;
  receiverName: string | null;
  note: string | null;
  lines: { product: string | null; unit: string | null; quantity: number | null; reason: string | null }[];
}

export const SENT_BY = { me: 'You', driver: 'Driver, by delivery link', receiver: 'Receiver, by delivery link' };

const TITLES: Record<string, string> = {
  'goods_receipt.create': 'New goods receipt',
  'goods_receipt.post': 'Post goods receipt',
  'stock_adjustment.create': 'Stock adjustment',
  'transfer.dispatch': 'Dispatch transfer',
  'transfer.receive': 'Receive transfer',
  'shipment.ready': 'Mark shipment ready',
  'shipment.in_transit': 'Mark shipment on the road',
  'shipment.deliver': 'Deliver shipment',
  'shipment.fail': 'Failed delivery',
  'delivery_link.receive': 'Delivery',
  'delivery_link.confirm_loading': 'Loading confirmed',
};
export const titleOf = (u: OfflineUpdate) => [TITLES[u.type] ?? 'Update', u.record?.number].filter(Boolean).join(' ');
