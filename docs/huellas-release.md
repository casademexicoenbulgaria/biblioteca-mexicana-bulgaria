# HUELLAS — publicación editorial

La entrada pública de la Biblioteca es `/huellas` (también `/revistas`). El catálogo y el lector son estáticos bajo `public/huellas/`; las dos ediciones anteriores conservan sus rutas originales bajo `/revistas/index.html?issue=…`.

La edición Bienvenido, 2027 es la revisión final 2.6. Dossier SHA-256: `fd3b4394e864f432beaa8165f47280c3e6b78940f5e10686bf61efcb8618db9f`. La imagen WebP de cada página se sirve desde el alojamiento estático público existente de Huellas; no se usan API ni trabajos recurrentes. Mantener el origen de estos activos sin modificar su contenido. `manifest.json` conserva el texto, vínculos y navegación de cada una de las 108 páginas aprobadas.

Para futuras ediciones, verificar todos los segmentos alineados en ES, EN y BG con COMET y LaBSE (ejecución local), registrar hashes de dossier y PDF, comprobar destinos de enlaces y QR, esperar aprobación editorial, preservar los archivos previos y añadir el ejemplar al catálogo, ordenando por fecha descendente. No modificar los motores, base de datos o cuenta de donativos para publicar. No incluir material promocional provisional ni activar servicios de pago.

## Campaña debut · 31 diciembre 2026

Durante la campaña, el catálogo público de HUELLAS contiene únicamente Bienvenido, 2027 (ES/EN/BG). Los dos ejemplares previos quedan sin listar, preservados íntegramente en el historial y en el inventario editorial `docs/huellas-archived-issues.json`. La interfaz del lector anterior redirige a la portada actual. No se eliminan PDFs, imágenes, textos ni documentos. Los enlaces directos a activos previamente públicos pueden seguir siendo accesibles. Para restaurar el archivo, recuperar el índice anterior del historial y añadir ediciones aprobadas al catálogo público.
