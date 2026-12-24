# Checks the whole project on this PC: packages, tests, builds and a Docker run.
# Uses a separate Docker project with its own data, so your real data is not touched.
# Run from anywhere:  powershell -ExecutionPolicy Bypass -File scripts\check.ps1
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$log = Join-Path $root 'taskforge-check.log'
$composeArgs = @('compose', '-p', 'taskforge-check', '-f', (Join-Path $root 'docker-compose.yml'))
$api = 'http://localhost:3000/api/v1'
$script:failed = 0
"TaskForge check $(Get-Date -Format s)  PowerShell $($PSVersionTable.PSVersion)" | Out-File $log -Encoding utf8

function Report($ok, $name, $detail) {
    if ($ok) { $tag = 'PASS'; $color = 'Green' } else { $tag = 'FAIL'; $color = 'Red'; $script:failed++ }
    Write-Host "[$tag] $name" -ForegroundColor $color
    "[$tag] $name" | Out-File $log -Append -Encoding utf8
    if (-not $ok -and $detail) { $detail | Out-File $log -Append -Encoding utf8 }
}

function Run($name, $dir, $exe, $arguments) {
    Write-Host "...... $name"
    Push-Location $dir
    $out = & $exe @arguments 2>&1 | ForEach-Object { "$_" }
    $ok = ($LASTEXITCODE -eq 0)
    Pop-Location
    Report $ok $name ($out | Select-Object -Last 40)
    return $ok
}

function Has($name) { return [bool](Get-Command $name -ErrorAction SilentlyContinue) }

function PortBusy($port) {
    $client = New-Object System.Net.Sockets.TcpClient
    try { $client.Connect('127.0.0.1', $port); return $true } catch { return $false } finally { $client.Close() }
}

function Api($method, $path, $body, $token) {
    $headers = @{}
    if ($token) { $headers['Authorization'] = "Bearer $token" }
    $request = @{ Method = $method; Uri = "$api$path"; Headers = $headers; ContentType = 'application/json'; TimeoutSec = 15 }
    if ($body) { $request['Body'] = ($body | ConvertTo-Json) }
    return Invoke-RestMethod @request
}

$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
if ($env:OS -eq 'Windows_NT') { $npm = 'npm.cmd' } else { $npm = 'npm' }

# --- Before we start
$css = Get-Content (Join-Path $frontend 'postcss.config.mjs') -Raw -ErrorAction SilentlyContinue
$clean = $css -and $css.Length -lt 500 -and $css -notmatch 'global'
Report $clean 'postcss.config.mjs is the clean version'
if (-not $clean) { Write-Host 'Stopped: do not run this project until that file is fixed.'; exit 1 }

if (-not (Has 'node')) { Report $false 'Node.js is installed' 'Install Node.js 20 or newer from nodejs.org'; exit 1 }
$nodeVersion = "$(node -v)"
Report ([int]($nodeVersion.TrimStart('v').Split('.')[0]) -ge 20) "Node.js 20 or newer ($nodeVersion)"

$busy = @(3000, 3001, 5432, 6379 | Where-Object { PortBusy $_ })
Report ($busy.Count -eq 0) 'Ports 3000, 3001, 5432 and 6379 are free' "In use: $($busy -join ', '). Stop the app and run: docker compose down"
if ($busy.Count -gt 0) { Write-Host "Ports in use: $($busy -join ', '). Close the app, run 'docker compose down', then try again."; exit 1 }

# --- Code
if (Run 'Backend: install packages' $backend $npm @('ci')) {
    [void](Run 'Backend: tests' $backend $npm @('test'))
    [void](Run 'Backend: build' $backend $npm @('run', 'build'))
}
$frontBuilt = $false
if (Run 'Frontend: install packages' $frontend $npm @('ci')) {
    [void](Run 'Frontend: type check' $frontend $npm @('run', 'type-check'))
    $frontBuilt = Run 'Frontend: production build' $frontend $npm @('run', 'build')
}

if ($frontBuilt) {
    $next = Join-Path $frontend 'node_modules/next/dist/bin/next'
    $web = Start-Process node -ArgumentList "`"$next`" start --port 3001" -WorkingDirectory $frontend -PassThru
    $ok = $false
    for ($i = 0; $i -lt 20 -and -not $ok; $i++) {
        Start-Sleep 1
        try { $ok = (Invoke-WebRequest 'http://localhost:3001/login' -UseBasicParsing -TimeoutSec 10).StatusCode -eq 200 } catch { }
    }
    Report $ok 'Frontend: login page opens'
    if (-not $web.HasExited) { Stop-Process -Id $web.Id -Force }
}

# --- Docker
$dockerOk = $false
if (Has 'docker') { docker info 2>&1 | Out-Null; $dockerOk = ($LASTEXITCODE -eq 0) }
Report $dockerOk 'Docker Desktop is running' 'Install or open Docker Desktop, wait until it says it is running, then try again.'
if ($dockerOk) {
    if (Run 'Docker: build and start everything (can take several minutes)' $root 'docker' ($composeArgs + @('up', '-d', '--build'))) {
        $ok = $false
        for ($i = 0; $i -lt 40 -and -not $ok; $i++) {
            Start-Sleep 2
            try { $ok = (Api 'Get' '/health').data.status -eq 'ok' } catch { }
        }
        Report $ok 'Docker: API, database and Redis are healthy'
        if ($ok) {
            try {
                $login = @{ email = 'check@example.com'; password = "Chk-$([guid]::NewGuid().ToString('N'))" }
                [void](Api 'Post' '/auth/register' ($login + @{ firstName = 'Check'; lastName = 'User' }))
                docker @composeArgs exec -T postgres psql -U postgres -d taskforge -c 'UPDATE users SET email_verified_at = now()' 2>&1 | Out-Null
                $token = (Api 'Post' '/auth/login' $login).data.accessToken
                [void](Api 'Post' '/organizations' @{ name = 'Check' } $token)
                $project = (Api 'Post' '/projects' @{ name = 'Check' } $token).data
                [void](Api 'Post' "/projects/$($project.id)/tasks" @{ title = 'Check' } $token)
                Report $true 'Docker: sign-up, login, project and task work'
            } catch { Report $false 'Docker: sign-up, login, project and task work' "$_" }
        }
        $running = @(docker @composeArgs ps --services --status running 2>$null)
        Report ($running -contains 'worker') 'Docker: worker is running'
    }
    if ($script:failed -gt 0) { docker @composeArgs logs --tail 40 2>&1 | ForEach-Object { "$_" } | Out-File $log -Append -Encoding utf8 }
    # -v removes only this check's own temporary data
    docker @composeArgs down -v 2>&1 | Out-Null
}

if ($script:failed -eq 0) { $summary = 'RESULT: everything passed' } else { $summary = "RESULT: $($script:failed) check(s) failed" }
$summary | Out-File $log -Append -Encoding utf8
Write-Host "`n$summary`nReport: $log"
if ($script:failed -gt 0) { exit 1 }
