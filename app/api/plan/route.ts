import { NextResponse } from 'next/server';
import { loadPlan } from '@/lib/plan-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (process.env.NODE_ENV === 'production') return NextResponse.json(null);
  return NextResponse.json(await loadPlan());
}
