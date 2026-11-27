# Flujo de certificación automática

## Secuencia obligatoria

1. Recepción del evento autenticado de Stripe.
2. Verificación del estado efectivo del pago.
3. Registro idempotente de la donación.
4. Creación de la obligación de emitir el certificado.
5. Asignación de folio único.
6. Generación del documento PDF.
7. Cálculo de SHA-256.
8. Almacenamiento privado del documento.
9. Registro de la ubicación y huella digital.
10. Envío automático del PDF por correo electrónico.
11. Registro del resultado del envío.

## Resiliencia

La obligación de certificación deberá persistir
aunque se interrumpa el proceso.

El sistema deberá intentar la emisión y envío
sin demora deliberada.

Las operaciones fallidas deberán quedar pendientes
de recuperación automática.

Un fallo de correo no deberá generar otro certificado.

El reenvío deberá utilizar el documento ya archivado.

La aceptación del correo por el proveedor no equivale
necesariamente a su entrega final al destinatario.

Los fallos definitivos deberán ser visibles
en el panel administrativo.

## Estados documentales

- pending
- generating
- archived
- failed
- revoked
- superseded

## Estados de envío

- pending
- sending
- accepted
- delivered
- bounced
- failed

## Regla esencial

Una donación confirmada no deberá desaparecer
del flujo documental por un error de generación,
almacenamiento o envío.
