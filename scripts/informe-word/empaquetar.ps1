param([string]$Src,[string]$Out,[string]$Pdf)
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
if(Test-Path $Out){Remove-Item $Out -Force}
$fs=[System.IO.File]::Open($Out,'Create')
$zip=New-Object System.IO.Compression.ZipArchive($fs,[System.IO.Compression.ZipArchiveMode]::Create)
$root=(Resolve-Path $Src).Path
$files=Get-ChildItem $root -Recurse -File | ForEach-Object { $_.FullName.Substring($root.Length+1).Replace('\','/') } | Sort-Object { if($_ -eq '[Content_Types].xml'){0}else{1} },{$_}
foreach($rel in $files){
  $e=$zip.CreateEntry($rel,[System.IO.Compression.CompressionLevel]::Optimal)
  $s=$e.Open();$b=[System.IO.File]::ReadAllBytes((Join-Path $root $rel));$s.Write($b,0,$b.Length);$s.Close()
}
$zip.Dispose();$fs.Close()
Write-Output "paquete: $($files.Count) archivos"
$w=New-Object -ComObject Word.Application
$w.Visible=$false;$w.DisplayAlerts=0
try{
  $d=$w.Documents.Open((Resolve-Path $Out).Path)
  foreach($t in $d.TablesOfContents){$t.Update()}
  $d.Fields.Update()|Out-Null
  foreach($t in $d.TablesOfContents){$t.Update()}
  $d.Repaginate()
  Write-Output "paginas: $($d.ComputeStatistics(2))"
  $d.SaveAs2((Resolve-Path $Out).Path,16)
  $d.ExportAsFixedFormat($Pdf,17)
  $d.Close($false)
}finally{$w.Quit()}
