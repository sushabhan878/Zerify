# One-time repository settings that cannot live in files.
# Requires: gh auth login (repository admin). Run from the repository root.
param(
  # Keep 0 while you work alone, otherwise you cannot merge your own pull requests.
  [ValidateRange(0, 6)][int]$Approvals = 0
)

gh auth status
if ($LASTEXITCODE -ne 0) { throw 'Run "gh auth login" first.' }
$repo = gh repo view --json nameWithOwner --jq .nameWithOwner
if (-not $repo) { throw 'Could not determine the repository.' }

function Invoke-Step([string]$Name, [scriptblock]$Command) {
  & $Command | Out-Null
  if ($LASTEXITCODE -eq 0) { Write-Host "OK      $Name" }
  else { Write-Warning "FAILED  $Name (your GitHub plan may not include it)" }
}

Invoke-Step 'Merge settings' { gh repo edit $repo --enable-squash-merge --enable-merge-commit=false --enable-rebase-merge=false --delete-branch-on-merge --enable-auto-merge }
Invoke-Step 'Issues and discussions' { gh repo edit $repo --enable-issues --enable-discussions }
Invoke-Step 'Topics' { gh repo edit $repo --add-topic nestjs --add-topic nextjs --add-topic prisma --add-topic turborepo --add-topic influencer-marketing }
Invoke-Step 'Dependabot alerts' { gh api -X PUT "repos/$repo/vulnerability-alerts" }
Invoke-Step 'Dependabot security updates' { gh api -X PUT "repos/$repo/automated-security-fixes" }
Invoke-Step 'Private vulnerability reporting' { gh api -X PUT "repos/$repo/private-vulnerability-reporting" }
Invoke-Step 'Secret scanning and push protection' { gh repo edit $repo --enable-secret-scanning --enable-secret-scanning-push-protection }

$labels = 'backend', 'frontend', 'database', 'payments', 'ci', 'dependencies', 'security', 'stale', 'pinned'
foreach ($label in $labels) { Invoke-Step "Label $label" { gh label create $label --repo $repo --force } }

$ruleset = @{
  name        = 'Protect main'
  target      = 'branch'
  enforcement = 'active'
  conditions  = @{ ref_name = @{ include = @('~DEFAULT_BRANCH'); exclude = @() } }
  rules       = @(
    @{ type = 'deletion' }
    @{ type = 'non_fast_forward' }
    @{ type = 'pull_request'; parameters = @{
        required_approving_review_count   = $Approvals
        dismiss_stale_reviews_on_push     = $true
        require_code_owner_review         = ($Approvals -gt 0)
        require_last_push_approval        = $false
        required_review_thread_resolution = $true
      } }
    @{ type = 'required_status_checks'; parameters = @{
        strict_required_status_checks_policy = $true
        required_status_checks               = @(@{ context = 'Zerify CI Gate' })
      } }
  )
} | ConvertTo-Json -Depth 8

$existing = gh api "repos/$repo/rulesets" | ConvertFrom-Json | Where-Object { $_.name -eq 'Protect main' }
if ($existing) { Write-Host 'OK      Ruleset already exists' }
else { Invoke-Step 'Branch ruleset' { $ruleset | gh api -X POST "repos/$repo/rulesets" --input - } }
