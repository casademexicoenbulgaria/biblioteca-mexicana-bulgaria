export function prepareCertificate(input: {
  name: string;
  folio: string;
  date: Date;
  environment: "test" | "live";
}): Promise<{
  bytes: Buffer;
  sha256: string;
  size: number;
  filename: string;
}>;
