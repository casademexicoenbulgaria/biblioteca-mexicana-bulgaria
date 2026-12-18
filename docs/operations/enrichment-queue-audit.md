# Diagnóstico local de instantáneas de enriquecimiento

Borrador técnico CMB-INT-006. No es un consumidor de cola, una migración ni una política de reintentos. No contiene conectores, credenciales, llamadas externas ni modificaciones de registros. Mantiene separado el diagnóstico de los permisos de publicación, precios y derechos.

## Uso y pruebas
`node --test scripts/enrichment-queue-audit.test.mjs`

Importar `auditQueue(rows, asOf)` desde `scripts/enrichment-queue-audit.mjs`. Recibe un array de objetos con las columnas existentes de `library.enrichment_queue`: isbn13, status, attempts, next_attempt_at, lease, lease_expires_at; updated_at opcional. Fechas ISO con T y zona explícita; máximo 100.000 filas por instantánea. No introducir campos adicionales. En esta ronda solo se probaron datos sintéticos.

Resultado: contadores agregados que concilian con el total, sin devolver ISBN, tokens de lease ni datos individuales. `due` significa únicamente pendiente, sin lease, fecha <= asOf, registro válido y no duplicado; **no** significa permiso de ejecución, disponibilidad de cuota, precio validado ni autorización de reintento. Los leases vencidos se contabilizan aparte; nunca se recuperan automáticamente. Los estados no reconocidos, fechas incorrectas y duplicados se aíslan en el informe. Si existen dos filas del mismo ISBN, las válidas se clasifican como duplicadas y las inválidas como inválidas.

La auditoría se ejecuta una vez sobre una instantánea coherente, no sobre páginas solapadas. No combinar resultados parciales para deduplicar toda una cola. La cifra de filas due depende de asOf; no representa trabajos concluidos.

## Pendiente antes de integrar
- Validar el contrato temporal del exportador y los estados permitidos, contrastar contadores con una consulta SQL de solo lectura y acordar reglas de lease/attempts con el consumidor existente.
- Revisar políticas del proveedor, presupuesto global y permisos; este módulo no consulta ni consume cuota, ni modifica intentos, colas, libros o producción.
- No programar su ejecución ni activar despachos sin autorización.
