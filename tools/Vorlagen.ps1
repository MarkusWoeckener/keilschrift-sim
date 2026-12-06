# Local installation of the CDLI photographs using Windows PowerShell and GDI+.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$sources = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'vorlagen.json') -Raw | ConvertFrom-Json
foreach ($source in $sources.PSObject.Properties) {
    $missing = @($source.Value.crops.PSObject.Properties | Where-Object {
        -not (Test-Path -LiteralPath (Join-Path $root $_.Name) -PathType Leaf)
    })
    if ($missing.Count -eq 0) { continue }

    Write-Output "Lade Tafel $($source.Name) von CDLI ..."
    $download = [System.IO.Path]::GetTempFileName()
    try {
        Invoke-WebRequest -UseBasicParsing -Uri "https://cdli.earth/dl/photo/$($source.Name).jpg" -OutFile $download -TimeoutSec 90
        $image = [System.Drawing.Bitmap]::FromFile($download)
        try {
            if ($image.Width -ne $source.Value.size[0] -or $image.Height -ne $source.Value.size[1]) {
                throw "Das Bildformat von $($source.Name) hat sich geaendert. Bitte die Quelle pruefen."
            }
            foreach ($crop in $missing) {
                $left, $top, $right, $bottom = $crop.Value
                $rect = [System.Drawing.Rectangle]::new($left, $top, $right - $left, $bottom - $top)
                $tile = $image.Clone($rect, [System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
                $dest = Join-Path $root $crop.Name
                $temp = "$dest.$([guid]::NewGuid()).tmp"
                try {
                    [void][System.IO.Directory]::CreateDirectory([System.IO.Path]::GetDirectoryName($dest))
                    $tile.Save($temp, [System.Drawing.Imaging.ImageFormat]::Png)
                    if (-not [System.IO.File]::Exists($dest)) { [System.IO.File]::Move($temp, $dest) }
                } finally {
                    $tile.Dispose()
                    [System.IO.File]::Delete($temp)
                }
            }
        } finally { $image.Dispose() }
    } finally { [System.IO.File]::Delete($download) }
}
Write-Output 'Die Fotoausschnitte sind bereit. Keilschrift.html kann jetzt offline geoeffnet werden.'
