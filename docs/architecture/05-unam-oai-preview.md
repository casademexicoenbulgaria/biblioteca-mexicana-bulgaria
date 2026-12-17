# CMB-INT-003 — UNAM Libros OA: previsualización OAI-PMH

## Alcance
Adaptador de solo lectura para el endpoint institucional https://librosoa.unam.mx/oai/request con el formato oai_dc. No descarga archivos, imágenes ni textos completos; no accede a Supabase, no crea ofertas, no publica y no asume que un libro es elegible por nacionalidad ni que su licencia permite reutilización. No requiere dependencias externas.

## Ejecución en Codespaces o entorno Python 3.9+
Desde la raíz del repositorio:

```sh
python3 -m unittest discover -s tests -v
python3 scripts/unam_oai_preview.py --pages 1 > /tmp/unam-preview.json
```

El límite es de 1 a 5 páginas por ejecución. Se guarda un único JSON al completar el lote. Para continuar, usar el token opaco exacto del campo next_resumption_token (no combinar con --from):

```sh
python3 scripts/unam_oai_preview.py --pages 1 --resume-token 'TOKEN' > /tmp/unam-preview-next.json
```

Para una actualización incremental, tras completar la cosecha inicial y confirmar la granularidad de fechas del repositorio, usar --from YYYY-MM-DD. Una fecha OAI-PMH es una fecha de actualización de metadatos, no de publicación de la obra. No confundir las dos. Si el servidor rechaza un token o devuelve HTTP 503, detener el lote y revisar el error; no insistir automáticamente.

## Revisión
- Identidad persistente de origen (source, external_id). No confundir el identificador OAI con ISBN.
- ISBN-10 válido se convierte a ISBN-13; candidatos múltiples y colisiones entre registros se marcan. No se fusionan autores, obras ni ediciones automáticamente.
- Las fechas, nombres y campos de Dublin Core son candidatos originales. Las descripciones se excluyen y los derechos declarados no equivalen a permiso comprobado.
- Una baja OAI es una notificación; nunca elimina ni archiva un registro local.
- El archivo es una previsualización privada. No añadir archivos obtenidos a Git, ni usar como catálogo público.
- Los ejemplos de las pruebas son ficticios.

## Siguiente hito
1. Ejecutar una página real y comprobar recuentos, formato y licencias; inspeccionar registros ambiguos.
2. Diseñar staging privado y persistente con clave única (source, external_id), huella y fecha de recuperación. Comparar contra library.edition_source_records y library.editions antes de introducir datos.
3. Preparar una transacción de promoción aprobada, con normalización de ISBN, correspondencias autor/obra/edición, elegibilidad, derechos y revisión de conflictos.
4. Solo después de validar el flujo, programar lotes acotados con checkpoint persistente y presupuesto. No activar ofertas comerciales a partir de metadatos OA.

Protocolo de referencia: https://www.openarchives.org/OAI/openarchivesprotocol.html
