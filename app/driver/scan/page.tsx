import { Suspense } from 'react';
import Scan from './Scan';

export const metadata = { title: 'Scan parcel · TruckTrack Driver' };

export default function Page() {
  return (
    <Suspense>
      <Scan />
    </Suspense>
  );
}
