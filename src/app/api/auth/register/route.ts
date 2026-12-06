import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error: 'Pendaftaran akun tenant dikelola langsung oleh Panitia Agnia Care melalui Telegram Admin.',
    },
    { status: 403 }
  );
}
