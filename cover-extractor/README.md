# CMB Cover Extractor V1 — piloto aislado
No toca producción, main, proveedores de pago, Supabase ni el catálogo público.
Diseñado para integrarse más adelante con library.external_cover_candidates y
library.cover_publication_authority_v1; esos datos son la autoridad, no este archivo.

## Qué hace
* Genera consultas por ISBN-13 para 15 fuentes comerciales registradas (la cobertura
  y dominios de cada fuente deben verificarse antes de habilitarlos).
* Acepta fichas de producto previamente localizadas; no ejecuta todavía el buscador.
* Cola SQLite persistente, una tarea por fuente por ciclo, límite 1–15 por ciclo,
  exclusión mutua, reintentos limitados y pausa de fuente por 403/robots/backoff.
* Descarga solamente fuentes autorizadas en un archivo de configuración privado,
  desde HTTPS, respetando robots y sin seguir redirecciones ni eludir bloqueos.
* Exige ISBN-13 exacto en JSON-LD Book/Product y una sola imagen; si falta evidencia,
  detiene esa tarea. Valida bytes, formato y dimensiones, deduplica por SHA-256.
* Conserva recibo y evidencia; el resultado es staging privado, nunca publicación.
  La posición frontal/ausencia de placeholder requiere revisión visual adicional.
* Amazon se conserva para descubrimiento de fichas; no descarga imágenes de Amazon.
  Su integración requiere revisar licencia y mecanismo autorizado separado.

## Uso Linux
```sh
python -m pip install -r requirements.txt
python -m unittest -v
python extractor.py plan ISBN13_VALIDO
python extractor.py enqueue ISBN13_VALIDO porrua https://porrua.mx/FICHA_REAL
python extractor.py run --approval approval.example.json --budget 5
python extractor.py status
```
El ejemplo de autorizaciones vacío impide todas las descargas. El operador puede
proveer una configuración privada por fuente con allow_download=true,
rights_evidence (alcance verificable) e image_hosts (lista de CDN expresamente
permitidos). No inferir autorización a partir de disponibilidad pública.
No reactivar automáticamente registros en hold. Revisarlos primero.
El prototipo no hace búsqueda web, no habilita cron y no está desplegado.

## Puente productivo pendiente
1. Leer candidatos e ISBN faltantes del catálogo por lotes; descubrir fichas mediante
   el buscador existente bajo su cuota; registrar rutas y fuentes independientes.
2. Verificar autorización y términos de acceso por fuente; para Porrúa usar el
   registro de autorización existente y resolver el HTTP 403 mediante feed o acceso
   autorizado, no insistir contra una barrera de acceso.
3. Probar cada adaptador real: algunos comercios no tienen JSON-LD Book/Product
   con ISBN y necesitan un feed o parser específico. Verificar CDN y dimensiones.
4. Subir solo archivos validados a almacenamiento autorizado, validar visualmente
   la portada, registrar procedencia y coordinar publicación con el catálogo.
5. Conectar al scheduler existente, aislando cola, presupuesto y recibos, con
   métricas de bytes descargados, portadas únicas/hora, errores por fuente y costes.
   Meta 15 portadas válidas/hora; no confundir candidatos o URLs con archivos.
