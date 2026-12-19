Add-Type -AssemblyName System.IO.Compression.FileSystem
$pkgPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\package.json"))
$pkg = Get-Content -Raw -Path $pkgPath | ConvertFrom-Json
$version = if ($pkg.version) { $pkg.version } else { "2.0.0" }

$zipPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\examguard-v$version-cpanel.zip"))
$distPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot "..\dist"))

if (-not (Test-Path (Join-Path $distPath "index.html"))) {
    Write-Error "Folder dist/ belum siap. Jalankan 'npm run build' terlebih dahulu."
    exit 1
}

if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

$zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')

Get-ChildItem -Path $distPath -Recurse -Force | ForEach-Object {
    if (-not $_.PSIsContainer) {
        $rel = $_.FullName.Substring($distPath.Length + 1).Replace('\', '/')
        if (-not ($rel -like '*.db*' -or $rel -like '*.sqlite*' -or $rel -like '*.sqlite3*')) {
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel)
        }
    }
}
$zip.Dispose()

$check = [System.IO.Compression.ZipFile]::OpenRead($zipPath)
Write-Output ("ExamGuard v" + $version + " cPanel ZIP ready — Total entries: " + $check.Entries.Count)
$check.Dispose()
Write-Output ("Zip created at: " + $zipPath)
