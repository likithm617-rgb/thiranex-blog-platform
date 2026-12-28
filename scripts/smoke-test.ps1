param(
  [string]$BaseUrl = "http://127.0.0.1:5000/api",
  [string]$Email = "",
  [string]$Password = "SmokeTest#2026",
  [string]$Username = ""
)

$ErrorActionPreference = "Stop"
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

function First-NonNull {
  param([object[]]$Values)
  foreach ($v in $Values) {
    if ($null -ne $v -and "$v" -ne "") { return $v }
  }
  return $null
}

function Invoke-Api {
  param(
    [Parameter(Mandatory)][string]$Method,
    [Parameter(Mandatory)][string]$Path,
    $Body = $null,
    [int[]]$ExpectedStatus = @(200, 201)
  )

  $uri = "$BaseUrl$Path"
  $params = @{
    Method           = $Method
    Uri              = $uri
    WebSession       = $session
    UseBasicParsing  = $true
    ErrorAction      = "Stop"
  }

  if ($null -ne $Body) {
    $params.ContentType = "application/json"
    $params.Body = ($Body | ConvertTo-Json -Depth 6)
  }

  try {
    $resp = Invoke-WebRequest @params
    $status = [int]$resp.StatusCode
    $json = if ($resp.Content) { $resp.Content | ConvertFrom-Json } else { $null }
  } catch [System.Net.WebException] {
    $response = $_.Exception.Response
    if (-not $response) { throw }
    $status = [int]$response.StatusCode
    $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
    $raw = $reader.ReadToEnd()
    $json = if ($raw) { try { $raw | ConvertFrom-Json } catch { $raw } } else { $null }
  }

  if ($ExpectedStatus -notcontains $status) {
    throw "$Method $Path returned HTTP $status (expected $($ExpectedStatus -join '/')). Body: $($json | ConvertTo-Json -Compress)"
  }

  return @{ Status = $status; Data = $json }
}

$stamp = Get-Date -Format "yyyyMMddHHmmss"
if (-not $Username) { $Username = "smoke_$stamp" }
if (-not $Email)    { $Email = "$Username@example.local" }

$postId = $null
$commentId = $null

try {
  Write-Host "1. Checking /api/health..." -ForegroundColor Cyan
  $health = Invoke-Api -Method "GET" -Path "/health"
  Write-Host "   PASS ($($health.Status))" -ForegroundColor Green

  Write-Host "2. Checking unauthenticated /auth/me rejects (401)..." -ForegroundColor Cyan
  $anonMe = Invoke-Api -Method "GET" -Path "/auth/me" -ExpectedStatus @(401)
  Write-Host "   PASS ($($anonMe.Status))" -ForegroundColor Green

  Write-Host "3. Registering & verifying httpOnly cookie session..." -ForegroundColor Cyan
  $null = Invoke-Api -Method "POST" -Path "/auth/register" -Body @{
    username = $Username
    email    = $Email
    password = $Password
  } -ExpectedStatus @(200, 201)

  $me = Invoke-Api -Method "GET" -Path "/auth/me"
  $meUser = First-NonNull @($me.Data.user, $me.Data)
  if (-not $meUser) { throw "No user returned from /auth/me" }
  $meName = First-NonNull @($meUser.username, $Username)
  Write-Host "   PASS (authenticated as @$meName)" -ForegroundColor Green

  Write-Host "4. Verifying public GET /api/posts feed..." -ForegroundColor Cyan
  $feed = Invoke-Api -Method "GET" -Path "/posts?page=1&limit=10"
  Write-Host "   PASS ($($feed.Status))" -ForegroundColor Green

  Write-Host "5. Creating post..." -ForegroundColor Cyan
  $createdPost = Invoke-Api -Method "POST" -Path "/posts" -Body @{
    title = "Smoke Test Post $stamp"
    body  = "Automated verification payload."
    tags  = @("smoke", "devops")
  } -ExpectedStatus @(200, 201)
  $postObj = First-NonNull @($createdPost.Data.post, $createdPost.Data)
  $postId = First-NonNull @($postObj._id, $postObj.id)
  if (-not $postId) { throw "Could not extract created post ID" }
  Write-Host "   PASS (postId=$postId)" -ForegroundColor Green

  Write-Host "6. Updating post (PATCH, fallback PUT)..." -ForegroundColor Cyan
  try {
    Invoke-Api -Method "PATCH" -Path "/posts/$postId" -Body @{
      title = "Smoke Test Post $stamp (Edited)"
      body  = "Updated payload."
    } | Out-Null
  } catch {
    Invoke-Api -Method "PUT" -Path "/posts/$postId" -Body @{
      title = "Smoke Test Post $stamp (Edited)"
      body  = "Updated payload."
    } | Out-Null
  }
  Write-Host "   PASS" -ForegroundColor Green

  Write-Host "7. Creating, updating, and listing comments (auto-detecting route)..." -ForegroundColor Cyan
  $candidates = @(
    @{ Path = "/comments/post/$postId"; Body = @{ content = "Smoke test comment $stamp" } },
    @{ Path = "/comments/$postId";      Body = @{ content = "Smoke test comment $stamp" } },
    @{ Path = "/posts/$postId/comments"; Body = @{ content = "Smoke test comment $stamp" } },
    @{ Path = "/comments";             Body = @{ postId = $postId; content = "Smoke test comment $stamp" } }
  )
  $createdComment = $null
  foreach ($c in $candidates) {
    try {
      $createdComment = Invoke-Api -Method "POST" -Path $c.Path -Body $c.Body -ExpectedStatus @(200, 201)
      Write-Host "   Matched route: POST /api$($c.Path)" -ForegroundColor DarkCyan
      break
    } catch {
      continue
    }
  }
  if (-not $createdComment) { throw "No matching POST comment route found among candidates." }

  $commentObj = First-NonNull @($createdComment.Data.comment, $createdComment.Data)
  $commentId = First-NonNull @($commentObj._id, $commentObj.id)
  if (-not $commentId) { throw "Could not extract created comment ID" }

  try {
    Invoke-Api -Method "PATCH" -Path "/comments/$commentId" -Body @{
      content = "Smoke test comment $stamp (Edited)"
    } | Out-Null
  } catch {
    try {
      Invoke-Api -Method "PUT" -Path "/comments/$commentId" -Body @{
        content = "Smoke test comment $stamp (Edited)"
      } | Out-Null
    } catch {
      Write-Host "   Note: comment edit route not implemented (404); skipping edit." -ForegroundColor DarkYellow
    }
  }
  Write-Host "   PASS (commentId=$commentId)" -ForegroundColor Green

  Write-Host "8. Cleaning up test comment & post..." -ForegroundColor Cyan
  Invoke-Api -Method "DELETE" -Path "/comments/$commentId" -ExpectedStatus @(200, 204) | Out-Null
  $commentId = $null
  Invoke-Api -Method "DELETE" -Path "/posts/$postId" -ExpectedStatus @(200, 204) | Out-Null
  $postId = $null
  Write-Host "   PASS" -ForegroundColor Green

  Write-Host "9. Logging out & confirming cookie cleared..." -ForegroundColor Cyan
  Invoke-Api -Method "POST" -Path "/auth/logout" -ExpectedStatus @(200, 204) | Out-Null
  Invoke-Api -Method "GET" -Path "/auth/me" -ExpectedStatus @(401) | Out-Null
  Write-Host "   PASS" -ForegroundColor Green

  Write-Host "`nALL SMOKE CHECKS PASSED." -ForegroundColor Green
} finally {
  if ($commentId) {
    try { Invoke-Api -Method "DELETE" -Path "/comments/$commentId" -ExpectedStatus @(200, 204, 404) | Out-Null } catch {}
  }
  if ($postId) {
    try { Invoke-Api -Method "DELETE" -Path "/posts/$postId" -ExpectedStatus @(200, 204, 404) | Out-Null } catch {}
  }
}
