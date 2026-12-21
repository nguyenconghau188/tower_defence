$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$root = (Get-Location).Path
$cache = "$root\.store-tools"
$out = "$root\artifacts\windows"
$compiler = "$env:windir\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
New-Item -Type Directory -Force -Path $cache,$out | Out-Null
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing

function Get-BuildPackage($name,$version,$hash) {
    $zip = "$cache\$name.$version.zip"
    if (!(Test-Path $zip)) {
        $url = "https://api.nuget.org/v3-flatcontainer/$name/$version/$name.$version.nupkg"
        Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile "$zip.download"
        Move-Item -LiteralPath "$zip.download" -Destination $zip -Force
    }
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $hash) { throw "Invalid checksum for $zip" }
    $dir = "$cache\$name.$version"
    if (!(Test-Path $dir)) {
        $temp = "$dir-$([guid]::NewGuid())"
        [IO.Compression.ZipFile]::ExtractToDirectory($zip,$temp)
        Move-Item -LiteralPath $temp -Destination $dir
    }
    return $dir
}

function New-GameLogo($size,$file) {
    $source = [Drawing.Image]::FromFile("$root\public\gatling-3.png")
    $bmp = New-Object Drawing.Bitmap($size,$size)
    $g = [Drawing.Graphics]::FromImage($bmp)
    try {
        $g.InterpolationMode = 'HighQualityBicubic'
        $g.PixelOffsetMode = 'HighQuality'
        $g.DrawImage($source,0,0,$size,$size)
        $bmp.Save($file,[Drawing.Imaging.ImageFormat]::Png)
    } finally {
        $g.Dispose()
        $bmp.Dispose()
        $source.Dispose()
    }
}

$label = 'preview'
if (Test-Path windows\store.local.json) { $label = 'store' }
$config = if ($label -eq 'store') { 'windows\store.local.json' } else { 'windows\store.example.json' }
$id = Get-Content $config -Raw -Encoding UTF8 | ConvertFrom-Json
if ($id.Version -notmatch '^\d+\.\d+\.\d+\.0$') { throw 'Expected version X.Y.Z.0' }
if ($label -eq 'store' -and ($id.Name -eq 'TowerDefence.LocalPreview' -or $id.Publisher -eq 'CN=TowerDefencePreview')) {
    throw 'Enter your Partner Center identity in windows/store.local.json'
}
if (!(Test-Path node_modules)) {
    npm.cmd ci
    if ($LASTEXITCODE) { throw 'npm ci failed' }
}
npm.cmd run typecheck
if ($LASTEXITCODE) { throw 'Typecheck failed' }
npm.cmd run build:store
if ($LASTEXITCODE) { throw 'Store build failed' }
$wv = Get-BuildPackage microsoft.web.webview2 1.0.4402.50 CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B
$sdk = Get-BuildPackage microsoft.windows.sdk.buildtools 10.0.28000.3231 8A4264AE5B6294FBE74718F954FE276A5EE88C0DF2B2483A6E5F53CE2BE963D0
$stage = "$out\$label-$(Get-Date -Format yyyyMMdd-HHmmss)"
New-Item -ItemType Directory -Path "$stage\Assets","$stage\Licenses" | Out-Null
Copy-Item dist-store "$stage\game" -Recurse
Copy-Item "$wv\lib\net462\Microsoft.Web.WebView2.Core.dll","$wv\lib\net462\Microsoft.Web.WebView2.WinForms.dll","$wv\build\native\x64\WebView2Loader.dll" $stage
Copy-Item "$wv\LICENSE.txt","$wv\NOTICE.txt" "$stage\Licenses"
foreach ($module in 'core','loaders') {
    Copy-Item "node_modules\@babylonjs\$module\license.md" "$stage\Licenses\babylon-$module.md"
}
New-GameLogo 44 "$stage\Assets\Icon.png"
New-GameLogo 50 "$stage\Assets\StoreLogo.png"
New-GameLogo 150 "$stage\Assets\Tile.png"
# PNG-backed ICO entries for Explorer, taskbar and high-DPI displays.
$sizes = @(16,24,32,48,64,128,256)
$offset = 6 + 16 * $sizes.Count
$header = [byte[]]@(0,0,1,0,$sizes.Count,0)
$images = [byte[]]@()
foreach ($size in $sizes) {
    $path = "$cache\gatling-$size.png"
    New-GameLogo $size $path
    $png = [IO.File]::ReadAllBytes($path)
    $side = $size % 256
    $header += [byte[]]@($side,$side,0,0,1,0,32,0) + [BitConverter]::GetBytes($png.Length) + [BitConverter]::GetBytes([int]$offset)
    $images += $png
    $offset += $png.Length
}
[IO.File]::WriteAllBytes("$cache\game.ico",($header + $images))
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/out:$stage\TowerDefence.exe" /win32manifest:windows\app.manifest "/win32icon:$cache\game.ico" "/reference:$stage\Microsoft.Web.WebView2.Core.dll" "/reference:$stage\Microsoft.Web.WebView2.WinForms.dll" windows\Game.cs
if ($LASTEXITCODE) { throw 'Windows host compilation failed' }

[xml]$manifest = Get-Content windows\AppxManifest.xml -Raw -Encoding UTF8
$manifest.Package.Identity.SetAttribute('Name',[string]$id.Name)
$manifest.Package.Identity.Publisher = $id.Publisher
$manifest.Package.Identity.Version = $id.Version
$manifest.Package.Properties.DisplayName = $id.DisplayName
$manifest.Package.Properties.PublisherDisplayName = $id.PublisherDisplayName
$manifest.Package.Applications.Application.VisualElements.DisplayName = $id.DisplayName
$manifest.Save("$stage\AppxManifest.xml")
$package = "$out\TowerDefence-$label-x64.msix"
& "$sdk\bin\10.0.28000.0\x64\makeappx.exe" pack /d $stage /p $package /o | Select-Object -Last 8
if ($LASTEXITCODE) { throw 'MSIX packaging failed' }
Write-Host "Run: $stage\TowerDefence.exe"
Write-Host "Unsigned MSIX: $package"
