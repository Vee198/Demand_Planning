# push-vee198.ps1 — ส่งโค้ดล่าสุดของ repo นี้ขึ้น https://github.com/Vee198/Demand_Planning (14 ธ.ค. 2569)
# ทำไมต้องมีสคริปต์: ประวัติ git ของ repo นี้มีไฟล์ใหญ่เกิน 100 MB (GitHub ปฏิเสธ "GH001 Large files detected")
# วิธี: สร้าง commit "สำเนาปัจจุบัน" จาก HEAD โดยตัดไฟล์ที่เกิน 95 MB ออก แล้ว push เฉพาะ commit นั้น (ต่อจากของเดิมบน Vee198)
# ไม่แตะไฟล์ในเครื่อง · ไม่เปลี่ยน branch · ไม่แก้ประวัติของ main ในเครื่อง · ไม่ใช้ --force
# ใช้: commit ตามปกติก่อน แล้ว  powershell -ExecutionPolicy Bypass -File .\push-vee198.ps1
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot
$remote = "vee198"; $url = "https://github.com/Vee198/Demand_Planning.git"; $limit = 95MB
if (-not ((git remote) -contains $remote)) { git remote add $remote $url }
git fetch $remote 2>&1 | Out-Null
$parent = (git rev-parse --verify --quiet "refs/remotes/$remote/main") 2>$null
$tmp = Join-Path $env:TEMP "vee198-index"
if (Test-Path $tmp) { Remove-Item $tmp -Force }
$env:GIT_INDEX_FILE = $tmp
try {
  git read-tree HEAD
  $big = @()
  git -c core.quotePath=false ls-tree -r -l HEAD | ForEach-Object {
    if ($_ -match '^\S+\s+blob\s+\S+\s+(\d+)\t(.+)$') { if ([int64]$Matches[1] -gt $limit) { $big += $Matches[2] } }
  }
  foreach ($f in $big) { git rm --cached --quiet -- "$f" | Out-Null; Write-Host ("  ตัดออก (เกิน 95 MB): " + $f) -ForegroundColor Yellow }
  $tree = (git write-tree).Trim()
} finally {
  Remove-Item Env:GIT_INDEX_FILE -ErrorAction SilentlyContinue
  Remove-Item $tmp -Force -ErrorAction SilentlyContinue
}
if (-not $tree) { Write-Host "สร้างสำเนาไม่สำเร็จ" -ForegroundColor Red; exit 1 }
if ($parent) {
  $old = (git rev-parse "$parent^{tree}").Trim()
  if ($old -eq $tree) { Write-Host "บน Vee198 เป็นรุ่นล่าสุดอยู่แล้ว ไม่มีอะไรต้องส่ง" -ForegroundColor Green; exit 0 }
}
$msgFile = Join-Path $env:TEMP "vee198-msg.txt"
git log -1 --format=%B HEAD | Out-File -FilePath $msgFile -Encoding utf8
$cargs = @("commit-tree", $tree, "-F", $msgFile)
if ($parent) { $cargs += @("-p", $parent.Trim()) }
$commit = (git @cargs).Trim()
Remove-Item $msgFile -ErrorAction SilentlyContinue
if (-not $commit) { Write-Host "สร้าง commit ไม่สำเร็จ" -ForegroundColor Red; exit 1 }
git push $remote "$($commit):refs/heads/main"
if ($LASTEXITCODE -eq 0) { Write-Host "ส่งขึ้น $url สำเร็จ ($($commit.Substring(0,7)))" -ForegroundColor Green }
else { Write-Host "push ไม่สำเร็จ — ส่งภาพข้อความนี้ให้ Claude ดู" -ForegroundColor Red; exit 1 }
