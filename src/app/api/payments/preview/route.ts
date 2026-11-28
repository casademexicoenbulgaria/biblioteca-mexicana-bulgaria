import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };

  const secret = process.env.BMB_PAYMENT_PREVIEW_SECRET;

  if (
    process.env.VERCEL_ENV !== "production" ||
    process.env.NEXT_PUBLIC_BMB_DONATIONS_ENABLED === "true" ||
    !secret ||
    !/^[a-f0-9]{64}$/.test(secret) ||
    request.headers.get("origin") !==
      "https://bibliotecamexicana.org"
  ) {
    return NextResponse.json(
      { error: "NOT_AVAILABLE" },
      { status: 403, headers }
    );
  }

  const supplied =
    request.headers.get("authorization") ?? "";

  const expected = `Bearer ${secret}`;

  if (
    Buffer.byteLength(supplied) !==
      Buffer.byteLength(expected) ||
    !timingSafeEqual(
      Buffer.from(supplied),
      Buffer.from(expected)
    )
  ) {
    return NextResponse.json(
      { error: "UNAUTHORIZED" },
      { status: 403, headers }
    );
  }

  const response = NextResponse.json(
    { authorized: true },
    { headers }
  );

  response.cookies.set("bmb_payment_preview", secret, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/api/payments/intent",
    maxAge: 1800,
  });

  return response;
}
