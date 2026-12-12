# Aula UAS — Android APK

Aplicación Android de Aula UAS (A1/A3, A2, STS y Radiofonista UAS).

## Flight Deck 9.0 · versión de prueba

Esta rama genera dos artefactos independientes: Aula-UAS-HTML (abre Aula-UAS.html en un navegador moderno) y Aula-UAS-APK (APK de depuración). El botón de descarga estable sigue apuntando a la versión pública. Una firma de depuración no garantiza una actualización sobre una instalación anterior. Exporta una copia desde Progreso antes de cambiar de dispositivo, firma o navegador.

El HTML y la APK guardan los datos en espacios independientes: para pasar de uno a otro utiliza exportar/importar. Las tarjetas no computan como test; el dictado necesita voz inglesa local, con alternativa en texto. Las fuentes distinguen revisión individual, búsqueda automática y resumen pendiente de cotejo. Es material de estudio independiente, no un banco oficial.

### Desarrollo

- Edita los bancos en `src/questions`, los cursos en `src/courses.json` y las referencias en `src/evidence.json`. Mantén estables los ID y la respuesta correcta en `ans`. Usa `group` para variantes de un concepto que no deban coincidir.
- El motor está en `src/engine.js`; la aplicación en `src/app.js`, `src/deck.js`, `src/layout.html` y `src/deck.css`. El paquete comprimido v8 es una referencia de migración, no la fuente editable.
- Ejecuta `node tests/engine.cjs`. Con pypdf instalado, ejecuta `python3 scripts/prepare_html.py` y `node tests/assembled.cjs`. La prueba móvil requiere Chrome y playwright-core; consulta el flujo de Actions.
- La rama de pruebas no publica la APK estable. La distribución se prepara manualmente con firma persistente y huella comprobada.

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
6. Dentro encontrarás `Aula-UAS-debug.apk`, solo para desarrollo. Para instalar una versión permanente sigue las instrucciones de firma.

El workflow reconstruye `index.html`, incorpora los tres renders desde `app/src/main/assets/renders`, descarga los manuales oficiales de AESA y los incrusta antes de compilar para que el APK pueda funcionar sin conexión.

## Firma permanente · instalación inicial desde Windows

La descarga pública de la versión 8 tiene un certificado de depuración distinto. No desinstales nada sin exportar antes el JSON de Progreso y verificar que se ha guardado fuera de la aplicación.

1. Instala GitHub CLI si todavía no lo tienes (`winget install --id GitHub.cli`). Abre una terminal nueva. Usa tu cuenta administradora del repositorio.
2. Descarga y revisa [Configurar-Aula-UAS.ps1](Configurar-Aula-UAS.ps1). Ejecútalo en Windows PowerShell 5.1 con .NET Framework 4.8, o PowerShell 7 en Windows. No pegues tokens ni contraseñas en un chat.
3. Sigue el inicio de sesión de GitHub CLI si hace falta. Elige una contraseña única de 16 a 128 caracteres ASCII sin espacios y guárdala en tu gestor de contraseñas. El archivo cifrado se crea en `%USERPROFILE%\\Aula-UAS-Firma\\Aula-UAS.p12`. Haz una segunda copia privada antes de confirmar con FIRMAR. No subas el archivo al código fuente.
4. El script registra la huella pública en AULA_CERT_SHA256 y guarda AULA_SIGN_P12 y AULA_SIGN_PASSWORD en GitHub Actions Secrets. Ambos valores van en Base64 para evitar problemas de codificación: es Secrets quien protege los valores, no Base64. Limita la escritura del repositorio a personas de confianza. Si se interrumpe, repite con el mismo archivo y contraseña.
5. El script solicita una compilación manual de la rama flight-deck-v9. En Actions espera a que el trabajo sign esté verde y descarga **Aula-UAS-release-APK**. No instales debug ni unsigned. Si falla solo el lanzamiento, repite desde Actions → Build Aula UAS APK → Run workflow → flight-deck-v9 → migrate.
6. La migración solo admite como origen la APK v8 con la huella conocida, y como destino la huella registrada. Comprueba el respaldo JSON, instala la versión permanente tras quitar la de depuración e importa el JSON. El HTML también permite verificar una copia antes de desinstalar.

## Publicación y siguientes actualizaciones

La compilación no sustituye automáticamente la descarga pública. Tras verificar la primera versión firmada, el mantenedor deberá publicar el APK de distribución como Aula-UAS.apk en la rama de distribución y actualizar su suma SHA-256, versión y enlace. Ese archivo es la base de comparación. Para nuevas versiones, aumenta versionCode y actualiza versionName en app/build.gradle y la comprobación correspondiente del workflow. Selecciona update en el flujo manual. No vuelvas a generar la clave.

El control exige com.aulauas.hangar, una versión mayor, firma válida y huella coincidente con la publicada y con el registro del repositorio. El modo migrate no permite cambiar entre dos claves permanentes. Conserva la clave de respaldo y la contraseña por separado: GitHub no permite recuperar el valor de los secretos desde la interfaz.

