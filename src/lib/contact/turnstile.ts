import "server-only";

export async function verifyTurnstile(
  token: string,
  action: "contact" | "donation" = "contact"
): Promise<boolean> {
  const testing = process.env.NODE_ENV === "development";

  const secret = testing
    ? "1x0000000000000000000000000000000AA"
    : process.env.TURNSTILE_SECRET_KEY;

  if (!secret || !token || token.length > 2048) {
    return false;
  }

  const response = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        secret,
        response: token,
      }),
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    }
  );

  if (!response.ok) return false;

  const result = await response.json();

  if (testing) {
    return result.success === true &&
      result.hostname === "example.com";
  }

  return (
    result.success === true &&
    result.hostname === "bibliotecamexicana.org" &&
    result.action === action
  );
}
