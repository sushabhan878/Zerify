# Asks for the database connection string (hidden) and stores it encrypted in SSM Parameter Store.
param([string]$Region = 'ap-southeast-2')
$ErrorActionPreference = 'Stop'
$cli = Join-Path $env:LOCALAPPDATA 'Programs\Amazon\AWSCLIV2\aws.exe'
if (-not (Get-Command aws -ErrorAction SilentlyContinue)) { Set-Alias aws $cli }
$secure = Read-Host 'Paste the Neon connection string, then press Enter (it stays hidden)' -AsSecureString
$value = (New-Object Net.NetworkCredential('', $secure)).Password.Trim()
# Neon's copy button can add: psql '...'
$value = ($value -replace '^psql\s+', '').Trim().Trim("'", '"')
if ($value -notmatch '^postgres(ql)?://[^:]+:[^@*]+@([^/:]+)(:\d+)?/.+') {
  Write-Host 'That is not a complete connection string. It should start with postgresql:// and include the password (click "Show password" in Neon first).' -ForegroundColor Red
  exit 1
}
$server = $Matches[2]
$file = [IO.Path]::GetTempFileName()
try {
  $json = @{ Name = '/zerify/production/DATABASE_URL'; Value = $value; Type = 'SecureString'; Overwrite = $true } | ConvertTo-Json
  [IO.File]::WriteAllText($file, $json)
  aws ssm put-parameter --region $Region --cli-input-json "file://$file" --output off
  if ($LASTEXITCODE -ne 0) { throw 'AWS did not store the value' }
} finally { Remove-Item -LiteralPath $file -Force }
Write-Host "Stored. Database server: $server" -ForegroundColor Green
