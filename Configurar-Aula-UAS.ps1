# Windows PowerShell 5.1 (.NET 4.8) or PowerShell 7
$ErrorActionPreference = 'Stop'
$repo = 'nicolassjridruejo/UAS-EASA-AESA-A1-A3-A2-STS-TESTS'
$branch = 'flight-deck-v9'
function Check([string]$message) {
    if ($LASTEXITCODE -ne 0) { throw $message }
}
function Setup {
    if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
        throw 'Instala GitHub CLI (winget install --id GitHub.cli), abre otra terminal y repite.'
    }
    gh auth status --hostname github.com
    if ($LASTEXITCODE -ne 0) {
        gh auth login --hostname github.com --web --git-protocol https
        Check 'No se pudo iniciar sesion.'
    }
    $admin = gh api "repos/$repo" --jq '.permissions.admin'
    Check 'No hay acceso al repositorio.'
    if ($admin -ne 'true') { throw 'Usa la cuenta administradora del repositorio.' }
    $names = @(gh api "repos/$repo/actions/secrets?per_page=100" --paginate --jq '.secrets[].name')
    Check 'No se pueden consultar los nombres de secretos.'
    $variables = gh api "repos/$repo/actions/variables?per_page=100" --paginate --jq '.variables[] | @base64'
    Check 'No se pudo consultar la huella registrada.'
    $pins = @(($variables | ForEach-Object { if ($_) { [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($_)) | ConvertFrom-Json } }) | Where-Object { $_.name -eq 'AULA_CERT_SHA256' } | ForEach-Object { $_.value })
    $dir = Join-Path $env:USERPROFILE 'Aula-UAS-Firma'
    $file = Join-Path $dir 'Aula-UAS.p12'
    if ($names -match '^ANDROID_KEY') { throw 'Ya existe una configuracion Android. No se sobrescribira.' }
    if (!(Test-Path $file) -and ($pins.Count -or ($names -match '^AULA_SIGN_'))) {
        throw 'Ya hay firma configurada. Recupera la copia original, no generes otra.'
    }
    $pass = Read-Host 'Contrasena de la copia (minimo 16 caracteres ASCII sin espacios). Guardala en tu gestor de contrasenas' -AsSecureString
    $plain = [System.Net.NetworkCredential]::new('', $pass).Password
    if ($plain -cnotmatch '^[!-~]{16,128}$') { throw 'Usa entre 16 y 128 caracteres ASCII sin espacios.' }
    if (!(Test-Path $file)) {
        $again = Read-Host 'Repite la contrasena' -AsSecureString
        if ([System.Net.NetworkCredential]::new('', $again).Password -cne $plain) { throw 'No coinciden.' }
        $rsa = [System.Security.Cryptography.RSA]::Create()
        $rsa.KeySize = 3072
        $req = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=Aula UAS Release', $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256, [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
        $cert = $req.CreateSelfSigned([DateTimeOffset]::UtcNow.AddDays(-1), [DateTimeOffset]::UtcNow.AddYears(40))
        $bytes = $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, $plain)
        [void][IO.Directory]::CreateDirectory($dir)
        $stream = [IO.File]::Open($file,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
        try { $stream.Write($bytes,0,$bytes.Length) } finally { $stream.Dispose(); $rsa.Dispose(); $cert.Dispose() }
    }
    $bytes = [IO.File]::ReadAllBytes($file)
    $cert = [System.Security.Cryptography.X509Certificates.X509Certificate2]::new($bytes,$plain,[System.Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
    if (!$cert.HasPrivateKey) { throw 'La copia no tiene clave privada.' }
    $pin = [BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($cert.RawData)).Replace('-','').ToLowerInvariant()
    if ($pins.Count -and $pins[0] -cne $pin) { throw 'La huella registrada es diferente. No se ha tocado GitHub.' }
    if (!$pins.Count -and ($names -match '^AULA_SIGN_')) { throw 'Secretos sin huella. Revisa antes de reemplazarlos.' }
    Write-Host "Copia cifrada: $file"
    Write-Host "Huella publica: $pin"
    Write-Host "Guarda una segunda copia segura antes de seguir. Destino: $repo"
    if ((Read-Host 'Escribe FIRMAR para configurar GitHub Actions y crear una APK de prueba firmada') -cne 'FIRMAR') { return }
    if (!$pins.Count) {
        gh variable set AULA_CERT_SHA256 -R $repo --body $pin
        Check 'Error guardando la huella.'
    }
    [Convert]::ToBase64String($bytes) | gh secret set AULA_SIGN_P12 -R $repo
    Check 'Error guardando la copia en Secrets. Repite con el mismo archivo.'
    [Convert]::ToBase64String([Text.Encoding]::ASCII.GetBytes($plain)) | gh secret set AULA_SIGN_PASSWORD -R $repo
    Check 'Error guardando la contrasena. Repite con el mismo archivo.'
    gh workflow run build-apk.yml --repo $repo --ref $branch -f signing=migrate
    Check 'No se pudo lanzar el flujo. Conserva tu copia y revisa Actions.'
    Write-Host "Comprueba el resultado en https://github.com/$repo/actions"
}
try { Setup } catch { Write-Host "No se ha completado: $($_.Exception.Message)"; exit 1 }

