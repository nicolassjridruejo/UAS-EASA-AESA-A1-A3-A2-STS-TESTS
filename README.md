# Aula UAS — Android APK

Aplicación Android de Aula UAS (A1/A3, A2, STS y Radiofonista UAS).

## Descargar la aplicación

[**Descargar Aula UAS para Android (.apk)**](https://github.com/nicolassjridruejo/UAS-EASA-AESA-A1-A3-A2-STS-TESTS/raw/refs/heads/ChatGPT-Connector/Aula-UAS.apk)

**Código 8.1 · Dragonfly v0.2 Lite.** El enlace apunta al último APK publicado con la firma de distribución. Si la firma no está configurada, conserva la versión previa.

## Estudio con fuentes

En **Temario** puedes buscar una frase, código o artículo en 16 documentos locales (1.203 páginas). Algunos cuadros y gráficos solo se ven en el PDF. La compilación de EASA está en inglés. Los enlaces al sitio del organismo sí necesitan conexión.

En **Practicar → Casos con fuente** y **Preguntas → Casos con fuente** se accede a 36 casos originales. La app incluye 733 preguntas en total. Los 36 casos y otras 24 preguntas tienen un pasaje seleccionado por página y frase. Las demás conservan la referencia de la versión anterior o una coincidencia orientativa. Los casos con fuente se adaptan al perfil STS sin cambiar la ruta del simulacro.

El portal de AESA anuncia A1/A3 Ed.12, pero la copia revisada indica Ed.09 (julio de 2024). Para comprobar cambios normativos consulta el BOE y EUR-Lex. El material es de estudio y los casos no proceden del examen oficial.

## Mantenimiento y verificación

- Las fuentes y sus huellas están en `study/sources.json`. Si cambia una edición se interrumpe la compilación para revisar las páginas afectadas. En local se puede usar `AULA_PDF_DIR` con las carpetas AESA, EASA y Normativa de la colección de estudio.
- Las preguntas de `study/cases.psv` y las referencias de `study/anchors.psv` se validan en cada compilación. Se mantienen los ID anteriores y la clave local de progreso.
- Con Python 3, pypdf 6.10.0 y Node 20+, ejecutar `python3 scripts/prepare_html.py` y después `node scripts/test-study.cjs`. Las pruebas cubren rutas, recuperación de sesiones y mínimos de aprobado.


Descarga el archivo en tu teléfono, ábrelo e instala la aplicación. Android puede pedir permiso para instalar aplicaciones desde el navegador o el gestor de archivos usado.

## Generar el APK desde GitHub

1. Comprueba que `index.source.xz.b64` está en la raíz del repositorio.
2. Abre **Actions**.
3. Selecciona **Build Aula UAS APK**.
4. Pulsa **Run workflow**.
5. Cuando termine, abre la ejecución y descarga el artefacto **Aula-UAS-APK**.
6. Dentro encontrarás `Aula-UAS-debug.apk`.

El workflow reconstruye `index.html`, incorpora los tres renders desde `app/src/main/assets/renders`, descarga los manuales oficiales de AESA y los incrusta antes de compilar para que el APK pueda funcionar sin conexión.

## Actualizaciones y progreso

La aplicación conserva el mismo identificador Android y la misma clave de progreso local. Antes de cambiar desde una APK antigua, entra en **Progreso → Exportar copia**. Si Android no permite instalar la nueva APK encima de la antigua, conserva ese JSON, desinstala la versión anterior, instala la nueva e importa la copia. Es una migración necesaria una sola vez cuando la versión antigua fue firmada con una clave temporal.

Las nuevas publicaciones deben firmarse siempre con la misma clave de distribución. El workflow solo reemplaza `Aula-UAS.apk` cuando están configurados los cuatro secretos `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`. Si faltan, compila y verifica una APK de prueba como artefacto, pero conserva intacta la descarga pública anterior.
