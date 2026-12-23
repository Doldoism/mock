param([string]$Message = "")

$ErrorActionPreference = "Continue"
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch {}
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

function Finish([int]$Code) {
  Write-Host ""
  Read-Host "按回车键关闭窗口" | Out-Null
  exit $Code
}

$branch = (git rev-parse --abbrev-ref HEAD 2>$null | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or -not $branch -or $branch -eq "HEAD") {
  Write-Host "当前目录不是有效的 Git 仓库，或不在任何分支上。" -ForegroundColor Red
  Finish 1
}

$changes = git status --porcelain
$hasChanges = [bool]($changes | Where-Object { $_.Trim() })
$remoteRef = "origin/$branch"
$aheadLines = git log --oneline "$remoteRef..HEAD" 2>$null
$hasAhead = [bool]($aheadLines | Where-Object { $_.Trim() })

if (-not $hasChanges -and -not $hasAhead) {
  Write-Host "没有新的改动，也没有待推送的提交。" -ForegroundColor Yellow
  Finish 0
}

if ($hasChanges) {
  Write-Host "即将提交的改动：" -ForegroundColor Cyan
  git status --short
  Write-Host ""
  if (-not $Message) {
    $Message = Read-Host "请输入本次更新说明（直接回车使用默认说明）"
  }
  $Message = ($Message | Out-String).Trim()
  $stamp = Get-Date -Format "yyyy-MM-dd HH:mm"
  if ($Message) { $full = "update: $Message ($stamp)" } else { $full = "update: $stamp" }
  Write-Host "提交说明：$full" -ForegroundColor DarkGray
  git add -A
  git commit -m $full
  if ($LASTEXITCODE -ne 0) {
    Write-Host "提交失败。" -ForegroundColor Red
    Finish 1
  }
} else {
  Write-Host "工作区干净，将直接推送本地尚未推送的提交：" -ForegroundColor Cyan
  git log --oneline "$remoteRef..HEAD"
  Write-Host ""
  if (-not $Message) {
    $Message = Read-Host "可补充一句本次更新说明（仅本次窗口显示，直接回车跳过）"
  }
  $Message = ($Message | Out-String).Trim()
  if ($Message) { Write-Host "本次说明：$Message" -ForegroundColor DarkGray }
}

Write-Host "正在推送到 origin/$branch ..." -ForegroundColor Cyan
git push origin $branch --tags
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "推送失败：请检查网络或 GitHub 登录状态，解决后再运行一次本脚本。" -ForegroundColor Red
  Finish 1
}

Write-Host ""
Write-Host "已完成：代码已推送到 GitHub，Cloudflare 会自动开始构建部署。" -ForegroundColor Green
Write-Host "稍等 1~2 分钟，可在 Cloudflare Workers & Pages -> mock -> Deployments 查看新记录。"
Finish 0
