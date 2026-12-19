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
    $bmp = New-Object Drawing.Bitmap($size,$size)
    $g = [Drawing.Graphics]::FromImage($bmp)
    $g.Clear([Drawing.Color]::FromArgb(8,19,31))
    $g.SmoothingMode = 'AntiAlias'
    $g.ScaleTransform(($size/100),($size/100))
    $brush = New-Object Drawing.SolidBrush([Drawing.Color]::FromArgb(80,238,206))
    $points = [Drawing.Point[]]@('16,17','31,17','31,30','42,30','42,17','58,17','58,30','69,30','69,17','84,17','84,54','50,88','16,54')
    $g.FillPolygon($brush,$points)
    $brush.Color = $bmp.GetPixel(0,0)
    $g.FillPolygon($brush,[Drawing.Point[]]@('29,44','71,44','71,51','50,72','29,51'))
    $bmp.Save($file,[Drawing.Imaging.ImageFormat]::Png)
    $brush.Dispose()
    $g.Dispose()
    $bmp.Dispose()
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
$png = [IO.File]::ReadAllBytes("$stage\Assets\Tile.png")
$ico = [byte[]]@(0,0,1,0,1,0,150,150,0,0,1,0,32,0) + [BitConverter]::GetBytes($png.Length) + [BitConverter]::GetBytes(22) + $png
[IO.File]::WriteAllBytes("$cache\game.ico",$ico)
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
