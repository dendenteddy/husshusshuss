export type Status = 'received' | 'scheduled' | 'on_route' | 'delivered' | 'failed';
export type Channel = 'photo' | 'type' | 'call' | 'form' | 'manual' | 'line';

export const SIZES = ['60', '80', '100', '120', '140', '160'] as const;
export type Size = (typeof SIZES)[number];

export const SLOTS = ['09:00–12:00', '12:00–14:00', '14:00–16:00', '16:00–18:00', '18:00–21:00'] as const;
export type Slot = (typeof SLOTS)[number];

export const FAIL_REASONS = ['Not home', 'Wrong address', 'Refused', 'Damaged', 'No safe place', 'Other'] as const;

export type Party = { name: string; address: string; phone: string };

export type Order = {
  id: string;
  createdAt: string;
  channel: Channel;
  sender: Party;
  recipient: Party;
  size: Size;
  pieces: number;
  contents: string;
  pickupDate: string; // YYYY-MM-DD
  pickupSlot: Slot;
  deliverDate: string; // YYYY-MM-DD
  deliverSlot: Slot;
  status: Status;
  driverId: string | null;
  failReason?: string;
  deliveredAt?: string;
  history: { at: string; text: string }[];
  /** Set when the order came from the real LINE chatbot: its reference on the server (e.g. L-1001). */
  lineRef?: string;
  /** Small proof photo the driver took (JPEG data URL). */
  proofPhoto?: string;
  /** Real drop-off coordinates, when known. */
  lat?: number;
  lng?: number;
  /** Position on the demo map, 0–100. Replace with real lat/lng from geocoding. */
  x: number;
  y: number;
};

export type Driver = {
  id: string; // also the login ID, e.g. D-101
  pin: string;
  name: string;
  phone: string;
  vehicle: string;
  plate: string;
  route: 1 | 2 | 3 | 4; // colour on maps
  maxHours: number;
  clockedInAt: string | null;
  shiftLog: { in: string; out: string | null }[];
  delayMin: number;
  /** Length of today's planned route in minutes, from the model. */
  plannedMin?: number;
  /** Where the truck starts, when known. */
  lat?: number;
  lng?: number;
  routeSentAt: string | null;
};

export type Message = { id: string; orderId: string; channel: 'LINE' | 'SMS' | 'Driver'; to: string; text: string; at: string };

export type State = {
  orders: Order[];
  drivers: Driver[];
  /** Ordered stop list per driver id. */
  routes: Record<string, string[]>;
  messages: Message[];
  session: { hq: string | null; driver: string | null };
  /** Which version of the data file is loaded, and the day it plans. */
  planVersion?: string;
  planDate?: string;
  /** Next order number. */
  seq: number;
};

export const STATUS_LABEL: Record<Status, string> = {
  received: 'Received',
  scheduled: 'Scheduled',
  on_route: 'On route',
  delivered: 'Delivered',
  failed: "Couldn't deliver",
};
