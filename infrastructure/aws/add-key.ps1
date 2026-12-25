# Asks for one setting (hidden) and stores it encrypted for the AWS API.
# Usage: add-key.ps1 RESEND_API_KEY
# JWT_SECRET and SOCIAL_ENCRYPTION_SECRET can be set once, for a new deployment. Replacing them would sign everyone
# out or make saved social logins unreadable, so AWS refuses to overwrite them here.
param([Parameter(Mandatory = $true)][ValidatePattern('^[A-Z][A-Z0-9_]*$')][string]$Name, [string]$Region = 'ap-southeast-2')
$ErrorActionPreference = 'Stop'
if ('DATABASE_URL', 'CASHFREE_ENVIRONMENT' -contains $Name) {
  Write-Host "$Name is protected and cannot be changed here. Use set-database.ps1 for the database." -ForegroundColor Red
  exit 1
}
$setOnce = 'JWT_SECRET', 'SOCIAL_ENCRYPTION_SECRET' -contains $Name
$cli = Join-Path $env:LOCALAPPDATA 'Programs\Amazon\AWSCLIV2\aws.exe'
if (-not (Get-Command aws -ErrorAction SilentlyContinue)) { Set-Alias aws $cli }
$secure = Read-Host "Paste the value for $Name, then press Enter (it stays hidden)" -AsSecureString
$value = (New-Object Net.NetworkCredential('', $secure)).Password.Trim().Trim("'", '"')
if (-not $value) { Write-Host 'Nothing was entered, so nothing was stored.' -ForegroundColor Red; exit 1 }
$file = [IO.Path]::GetTempFileName()
try {
  $json = @{ Name = "/zerify/production/$Name"; Value = $value; Type = 'SecureString'; Overwrite = -not $setOnce } | ConvertTo-Json
  [IO.File]::WriteAllText($file, $json)
  aws ssm put-parameter --region $Region --cli-input-json "file://$file" --output off
  if ($LASTEXITCODE -ne 0) { throw 'AWS did not store the value. JWT_SECRET and SOCIAL_ENCRYPTION_SECRET cannot be replaced once set.' }
} finally { Remove-Item -LiteralPath $file -Force }
Write-Host "Stored $Name. The API uses it after its next restart." -ForegroundColor Green
