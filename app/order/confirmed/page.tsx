import { Suspense } from 'react';
import Tracking from './Tracking';

export const metadata = { title: 'Your order · TruckTrack' };

export default function Page() {
  return (
    <Suspense>
      <Tracking />
    </Suspense>
  );
}
