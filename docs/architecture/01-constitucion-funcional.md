# Biblioteca Mexicana en Bulgaria

## Identidad institucional

Proyecto de la Fundación Casa de México en Bulgaria.

Denominación: Biblioteca Mexicana en Bulgaria.

Lema: Un monumento vivo de la literatura mexicana.

Objetivo inicial: constituir un acervo físico de al menos
1,500 obras de autores mexicanos.

## Principios

- Excelencia institucional y tecnológica.
- Elegancia visual y editorial.
- Automatización de procesos ordinarios.
- Independencia tecnológica.
- Escalabilidad.
- Seguridad y trazabilidad.
- Protección de datos personales.
- Transparencia financiera y patrimonial.
- Accesibilidad internacional.
- Interfaces en español, búlgaro e inglés.

## Sistemas funcionales

BIB: catálogo y gestión bibliográfica.
DON: donaciones y procesamiento financiero.
CER: certificación y archivo documental.
PAT: adquisiciones e inventario patrimonial.
ADM: administración, permisos y auditoría.
PUB: portal público e identidad institucional.

## Catálogo bibliográfico

Distinguir entre obra, edición y ejemplar físico.

Permitir importaciones mediante API, CSV y otros
formatos estructurados.

Conservar procedencia y fecha de actualización
de los registros importados.

No publicar portadas, sinopsis u otros contenidos
protegidos sin autorización suficiente.

Distinguir el catálogo disponible para donación
del patrimonio físicamente incorporado.

## Modalidades de donación

1. Una o varias obras específicas.
2. Una obra seleccionada aleatoriamente.
3. Una aportación económica de libre elección.

Permitir donaciones sin crear obligatoriamente
una cuenta de usuario.

Permitir dedicatorias y reconocimiento público
mediante consentimiento expreso.

Las cantidades deberán validarse en el servidor.

## Gestión financiera

Procesamiento mediante Stripe.

Confirmación de pagos exclusivamente mediante
eventos autenticados del proveedor.

No considerar la redirección del navegador
como prueba suficiente del pago.

Conservar historial de operaciones, comisiones,
reembolsos y conciliaciones.

Evitar el procesamiento duplicado de eventos.

Registrar importes monetarios en unidades menores
enteras, junto con su moneda.

## Sistema documental obligatorio

Todo pago confirmado que corresponda a una donación
deberá iniciar automáticamente la emisión de su
certificado institucional.

La emisión deberá iniciarse inmediatamente después
de la confirmación autenticada del pago.

El certificado deberá contener:

- Identidad institucional.
- Nombre del benefactor.
- Fecha de aportación.
- Concepto de aportación.
- Folio único.
- Código QR de verificación.
- Identificación de las obras, cuando proceda.

El PDF deberá generarse automáticamente.

El archivo original deberá conservarse en
almacenamiento privado institucional.

Registrar su huella digital SHA-256.

Enviar automáticamente el PDF al correo del donante.

No depender de la sesión del navegador.

Implementar reintentos ante fallos transitorios.

Registrar estados de generación, archivo y envío.

Evitar certificados duplicados ante eventos repetidos.

Permitir recuperación y reenvío administrativo.

Conservar las versiones emitidas y su historial.

Permitir rectificación y revocación documentadas.

La verificación pública deberá preservar la privacidad
del benefactor.

El certificado acredita la aportación, no necesariamente
la recepción física de una obra ni su deducibilidad fiscal.

## Gestión patrimonial

Registrar por separado:

- Obras identificadas.
- Donaciones confirmadas.
- Adquisiciones pendientes.
- Ejemplares adquiridos.
- Ejemplares en tránsito.
- Ejemplares recibidos.
- Ejemplares incorporados al acervo.

Registrar también las donaciones físicas directas.

Conservar los costos reales de adquisición
y gastos logísticos.

Distinguir el precio público de referencia del costo
efectivo de adquisición.

## Ampliaciones posteriores

- Donaciones de mobiliario.
- Donaciones de equipamiento.
- Acondicionamiento de instalaciones.
- Mantenimiento de la biblioteca.
- Servicios bibliotecarios.
- Préstamos y consultas.

La arquitectura deberá permitir estas ampliaciones
sin reconstruir los sistemas fundamentales.
