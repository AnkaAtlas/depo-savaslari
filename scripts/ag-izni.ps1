# Güvenlik duvarı izni: yalnız oyunun TCP portu, yalnız aynı yerel ağ (LocalSubnet). Yönetici olarak çalışır.
param([ValidateSet('ver', 'kaldir')][string]$Islem = 'ver')
$ErrorActionPreference = 'Stop'
$ad = 'Depo Savaslari (yerel ag)'
try {
  Get-NetFirewallRule -DisplayName $ad -ErrorAction SilentlyContinue | Remove-NetFirewallRule
  if ($Islem -eq 'kaldir') { Write-Host 'Ağ izni kaldırıldı.'; exit 0 }
  $port = 3000
  $ayar = Join-Path $PSScriptRoot '..\data\config.json'
  if (Test-Path -LiteralPath $ayar) { $p = (Get-Content -LiteralPath $ayar -Raw -Encoding UTF8 | ConvertFrom-Json).port; if ($p -ge 1 -and $p -le 65535) { $port = [int]$p } }
  New-NetFirewallRule -DisplayName $ad -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port -RemoteAddress LocalSubnet -Profile Any | Out-Null
  Write-Host "Tamam: aynı ağdaki bilgisayarlar $port numaralı porttan oyuna bağlanabilir."
  $engel = Get-NetFirewallApplicationFilter -ErrorAction SilentlyContinue | Where-Object { $_.Program -like '*\node.exe' } | Get-NetFirewallRule | Where-Object { $_.Direction -eq 'Inbound' -and $_.Action -eq 'Block' -and $_.Enabled -eq 'True' }
  if ($engel) { Write-Host "UYARI: Node.js için engelleme kuralı da var ve izinden önce gelir. Windows Güvenlik Duvarı > Gelen Kuralları'nda şunları devre dışı bırak:"; $engel | ForEach-Object { Write-Host "  - $($_.DisplayName)" } }
} catch { Write-Host "Olmadı: $($_.Exception.Message)"; exit 1 }
