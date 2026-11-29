import { NextResponse } from 'next/server';

const GATEWAY_URL = process.env.WA_GATEWAY_URL || 'http://127.0.0.1:3001';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') || 'status';
  const chatId = searchParams.get('chatId');

  try {
    let targetPath = '/status';
    if (action === 'chats') targetPath = '/chats';
    if (action === 'messages' && chatId) targetPath = `/messages?chatId=${encodeURIComponent(chatId)}`;

    const response = await fetch(`${GATEWAY_URL}${targetPath}`, {
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Gateway returned ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json({
      isGatewayRunning: true,
      ...data,
    });
  } catch {
    // Gateway is offline or unreachable
    return NextResponse.json({
      isGatewayRunning: false,
      status: 'GATEWAY_OFFLINE',
      message: "Gateway belum aktif di terminal. Buka terminal baru dan jalankan: 'npm run wa'",
    });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const action = body.action || 'send';

    let targetPath = '/send';
    if (action === 'botConfig') targetPath = '/bot-config';
    if (action === 'disconnect') targetPath = '/disconnect';
    if (action === 'chatLabels') targetPath = '/chat-labels';

    const response = await fetch(`${GATEWAY_URL}${targetPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    const data = await response.json();
    return NextResponse.json({
      isGatewayRunning: true,
      ...data,
    });
  } catch {
    return NextResponse.json(
      {
        isGatewayRunning: false,
        error: "Gateway WhatsApp belum aktif. Jalankan 'npm run wa' di terminal.",
      },
      { status: 503 }
    );
  }
}
