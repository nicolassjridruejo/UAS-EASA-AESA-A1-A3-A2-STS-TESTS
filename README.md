# Aula UAS — Android APK

Aplicación Android de Aula UAS (A1/A3, A2, STS y Radiofonista UAS).

## Flight Deck 9.0 · versión de prueba

Esta rama genera dos artefactos independientes: Aula-UAS-HTML (abre Aula-UAS.html en un navegador moderno) y Aula-UAS-APK (APK de depuración). El botón de descarga estable sigue apuntando a la versión pública. Una firma de depuración no garantiza una actualización sobre una instalación anterior. Exporta una copia desde Progreso antes de cambiar de dispositivo, firma o navegador.

El HTML y la APK guardan los datos en espacios independientes: para pasar de uno a otro utiliza exportar/importar. Las tarjetas no computan como test; el dictado necesita voz inglesa local, con alternativa en texto. Las fuentes distinguen revisión individual, búsqueda automática y resumen pendiente de cotejo. Es material de estudio independiente, no un banco oficial.

### Desarrollo

- Edita los bancos en `src/questions`, los cursos en `src/courses.json` y las referencias en `src/evidence.json`. Mantén estables los ID y la respuesta correcta en `ans`. Usa `group` para variantes de un concepto que no deban coincidir.
- El motor está en `src/engine.js`; la aplicación en `src/app.js`, `src/deck.js`, `src/layout.html` y `src/deck.css`. El paquete comprimido v8 es una referencia de migración, no la fuente editable.
- Ejecuta `node tests/engine.cjs`. Con pypdf instalado, ejecuta `python3 scripts/prepare_html.py` y `node tests/assembled.cjs`. La prueba móvil requiere Chrome y playwright-core; consulta el flujo de Actions.
- La rama de pruebas no publica la APK estable. La publicación desde la rama principal requiere firma persistente y certificado coincidente.

## Descargar la aplicación

[**Descargar Aula UAS para Android (.apk)**](https://github.com/nicolassjridruejo/UAS-EASA-AESA-A1-A3-A2-STS-TESTS/raw/refs/heads/ChatGPT-Connector/Aula-UAS.apk)

**Versión pública actual:** Aula UAS 8.0 · Dragonfly v0.2 Lite.

Descarga el archivo en tu teléfono, ábrelo e instala la aplicación. Android puede pedir permiso para instalar aplicaciones desde el navegador o el gestor de archivos usado.

## Generar el APK desde GitHub

1. Comprueba que estás en la rama que deseas compilar.
2. Abre **Actions**.
3. Selecciona **Build Aula UAS APK**.
4. Pulsa **Run workflow**.
5. Cuando termine, abre la ejecución y descarga el artefacto **Aula-UAS-APK**.
6. Dentro encontrarás `Aula-UAS-debug.apk`.

El workflow reconstruye `index.html`, incorpora los tres renders desde `app/src/main/assets/renders`, descarga los manuales oficiales de AESA y los incrusta antes de compilar para que el APK pueda funcionar sin conexión.

## Actualizaciones y progreso

La aplicación conserva el mismo identificador Android y la misma clave de progreso local. Antes de cambiar desde una APK antigua, entra en **Progreso → Exportar copia**. Si Android no permite instalar la nueva APK encima de la antigua, conserva ese JSON, desinstala la versión anterior, instala la nueva e importa la copia. Es una migración necesaria una sola vez cuando la versión antigua fue firmada con una clave temporal.

Las nuevas publicaciones deben firmarse siempre con la misma clave de distribución. El workflow solo reemplaza `Aula-UAS.apk` cuando están configurados los cuatro secretos `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`. Si faltan, compila y verifica una APK de prueba como artefacto, pero conserva intacta la descarga pública anterior.

