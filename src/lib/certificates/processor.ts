import "server-only";
import { createHash } from "node:crypto";

import {
  claimCertificateJob,
  completeCertificateJob,
  failCertificateJob,
  archiveCertificate,
  getCertificateDelivery,
  acceptCertificateDelivery,
} from "./database";

import { prepareCertificate } from "./document.mjs";
import { sendCertificate } from "./mailer";

export async function processCertificate(
  donationId: string
) {
  if (
    process.env.NODE_ENV === "production" ||
    process.env.STRIPE_PAYMENT_MODE !== "test"
  ) {
    throw new Error("CERTIFICATE_PROCESSOR_DISABLED");
  }

  let processed = 0;

  for (let i = 0; i < 2; i++) {
    const job = await claimCertificateJob(donationId);

    if (!job) break;

    try {
      if (job.job_type === "generate_and_archive") {
        if (job.certificate_status !== "archived") {
          const document = await prepareCertificate({
            name: job.beneficiary_name,
            folio: job.folio,
            date: new Date(job.donation_paid_at),
            environment: "test",
          });

          await archiveCertificate({
            certificateId: job.certificate_id,
            jobId: job.job_id,
            lockToken: job.lockToken,
            bytes: document.bytes,
            sha256: document.sha256,
            size: document.size,
          });
        }

        await completeCertificateJob(
          job.job_id,
          job.lockToken
        );

      } else if (job.job_type === "send_email") {
        const delivery = await getCertificateDelivery({
          certificateId: job.certificate_id,
          jobId: job.job_id,
          lockToken: job.lockToken,
        });

        const bytes = Buffer.from(
          delivery.document_bytes
        );

        const hash = createHash("sha256")
          .update(bytes)
          .digest("hex");

        if (hash !== delivery.document_sha256) {
          throw new Error(
            "CERTIFICATE_INTEGRITY_FAILURE"
          );
        }

        if (
          ["accepted", "delivered"].includes(
            delivery.delivery_status
          )
        ) {
          await completeCertificateJob(
            job.job_id,
            job.lockToken
          );
        } else {
          const result = await sendCertificate({
            name: delivery.beneficiary_name,
            email: delivery.recipient_email,
            language: delivery.language,
            folio: delivery.folio,
            bytes,
            idempotencyKey: delivery.idempotency_key,
            environment: "test",
          });

          await acceptCertificateDelivery({
            deliveryId: delivery.delivery_id,
            jobId: job.job_id,
            lockToken: job.lockToken,
            providerMessageId:
              result.providerMessageId,
          });
        }

      } else {
        throw new Error("UNKNOWN_CERTIFICATE_JOB");
      }

      processed++;

    } catch (error) {
      await failCertificateJob(
        job.job_id,
        job.lockToken
      );

      throw error;
    }
  }

  return { processed };
}
