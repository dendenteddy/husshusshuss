import { NextResponse } from 'next/server';
import { loadPlan } from '@/lib/plan-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(await loadPlan());
}
