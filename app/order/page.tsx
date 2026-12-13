import { Suspense } from 'react';
import OrderChat from './OrderChat';

export const metadata = { title: 'Order on LINE · TruckTrack' };

export default function Page() {
  return (
    <Suspense>
      <OrderChat />
    </Suspense>
  );
}
