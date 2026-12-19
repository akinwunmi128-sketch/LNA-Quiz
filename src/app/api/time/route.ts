import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json({ serverTs: Date.now(), serverIso: new Date().toISOString() });
}
