'use client';
import { useState, type ReactNode } from 'react';
import { today } from '@/lib/data';
import type { NewOrder } from '@/lib/store';
import { SIZES, SLOTS, type Size, type Slot } from '@/lib/types';
import { Input, Select } from './Field';

/** Fields follow a standard Japanese shipping slip (送り状): sender, recipient, size, contents, pickup and delivery windows. */

export const SIZE_HINT: Record<Size, string> = {
  '60': '60 size · up to 2 kg',
  '80': '80 size · up to 5 kg',
  '100': '100 size · up to 10 kg',
  '120': '120 size · up to 15 kg',
  '140': '140 size · up to 20 kg',
  '160': '160 size · up to 25 kg',
};

export type Draft = {
  senderName: string; senderAddress: string; senderPhone: string;
  recipientName: string; recipientAddress: string; recipientPhone: string;
  size: Size | ''; pieces: string; contents: string;
  pickupDate: string; pickupSlot: Slot | ''; deliverDate: string; deliverSlot: Slot | '';
};

export const emptyDraft = (): Draft => ({
  senderName: '', senderAddress: '', senderPhone: '',
  recipientName: '', recipientAddress: '', recipientPhone: '',
  size: '', pieces: '1', contents: '',
  pickupDate: today(), pickupSlot: '', deliverDate: today(1), deliverSlot: '',
});

export function draftFromOrder(o: Omit<NewOrder, 'channel'>): Draft {
  return {
    senderName: o.sender.name, senderAddress: o.sender.address, senderPhone: o.sender.phone,
    recipientName: o.recipient.name, recipientAddress: o.recipient.address, recipientPhone: o.recipient.phone,
    size: o.size, pieces: String(o.pieces), contents: o.contents,
    pickupDate: o.pickupDate, pickupSlot: o.pickupSlot, deliverDate: o.deliverDate, deliverSlot: o.deliverSlot,
  };
}

export function draftToOrder(d: Draft): Omit<NewOrder, 'channel'> {
  return {
    sender: { name: d.senderName.trim(), address: d.senderAddress.trim(), phone: d.senderPhone.trim() },
    recipient: { name: d.recipientName.trim(), address: d.recipientAddress.trim(), phone: d.recipientPhone.trim() },
    size: d.size as Size,
    pieces: Number(d.pieces) || 1,
    contents: d.contents.trim(),
    pickupDate: d.pickupDate,
    pickupSlot: d.pickupSlot as Slot,
    deliverDate: d.deliverDate,
    deliverSlot: d.deliverSlot as Slot,
  };
}

export const phoneOk = (v: string) => v.replace(/[^0-9]/g, '').length >= 10;

export function validate(d: Draft): Partial<Record<keyof Draft, string>> {
  const e: Partial<Record<keyof Draft, string>> = {};
  if (!d.senderName.trim()) e.senderName = 'Add the sender name.';
  if (d.senderAddress.trim().length < 6) e.senderAddress = 'Add the full pickup address.';
  if (!phoneOk(d.senderPhone)) e.senderPhone = 'Use a 10 or 11 digit phone number.';
  if (!d.recipientName.trim()) e.recipientName = 'Add the recipient name.';
  if (d.recipientAddress.trim().length < 6) e.recipientAddress = 'Add the full delivery address.';
  if (!phoneOk(d.recipientPhone)) e.recipientPhone = 'Use a 10 or 11 digit phone number.';
  if (!d.size) e.size = 'Choose a size.';
  if (!(Number(d.pieces) >= 1)) e.pieces = 'At least 1.';
  if (!d.contents.trim()) e.contents = "Say what's inside.";
  if (!d.pickupDate) e.pickupDate = 'Choose a day.';
  if (!d.pickupSlot) e.pickupSlot = 'Choose a time.';
  if (!d.deliverDate) e.deliverDate = 'Choose a day.';
  else if (d.deliverDate < d.pickupDate) e.deliverDate = 'Must be on or after the pickup day.';
  if (!d.deliverSlot) e.deliverSlot = 'Choose a time.';
  return e;
}

export function OrderForm({
  value,
  onChange,
  errors,
  extra,
}: {
  value: Draft;
  onChange: (d: Draft) => void;
  errors: Partial<Record<keyof Draft, string>>;
  extra?: ReactNode;
}) {
  const f = (k: keyof Draft) => ({
    value: value[k],
    error: errors[k],
    onChange: (e: { target: { value: string } }) => onChange({ ...value, [k]: e.target.value }),
  });
  return (
    <div className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-label uppercase text-muted">Pickup (sender)</legend>
        <Input label="Name or shop" autoComplete="organization" {...f('senderName')} />
        <Input label="Pickup address" autoComplete="street-address" placeholder="2-4-1 Ichibancho, Aoba-ku, Sendai" {...f('senderAddress')} />
        <Input label="Phone" type="tel" inputMode="tel" placeholder="090-1234-5678" {...f('senderPhone')} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Pickup day" type="date" min={today()} {...f('pickupDate')} />
          <Select label="Pickup time" {...f('pickupSlot')}>
            <option value="">Choose…</option>
            {SLOTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-label uppercase text-muted">Deliver to (recipient)</legend>
        <Input label="Name" autoComplete="name" {...f('recipientName')} />
        <Input label="Delivery address" placeholder="5-12-3 Nagamachi, Taihaku-ku, Sendai" {...f('recipientAddress')} />
        <Input label="Phone" type="tel" inputMode="tel" placeholder="090-1234-5678" {...f('recipientPhone')} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Deliver by (day)" type="date" min={value.pickupDate || today()} {...f('deliverDate')} />
          <Select label="Delivery time" {...f('deliverSlot')}>
            <option value="">Choose…</option>
            {SLOTS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-label uppercase text-muted">Package</legend>
        <div className="grid grid-cols-[2fr_1fr] gap-3">
          <Select label="Size" {...f('size')}>
            <option value="">Choose…</option>
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {SIZE_HINT[s]}
              </option>
            ))}
          </Select>
          <Input label="Boxes" type="number" min={1} max={99} {...f('pieces')} />
        </div>
        <Input label="Contents" placeholder="e.g. Dry goods, fragile" {...f('contents')} />
      </fieldset>
      {extra}
    </div>
  );
}
