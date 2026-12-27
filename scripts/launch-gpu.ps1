# ============================================================
# 铁匠街 · GPU 加速启动器（由项目根目录的 .cmd 调用，也可直接右键运行）
#
# 做法：用“独立的浏览器配置目录”启动 Chrome（没有则用 Edge）的应用窗口。
# 全新配置默认开启硬件加速，因此不会继承日常 Edge 配置里
# hardware_acceleration_mode.enabled=false 的软件渲染设置，
# 也不会改动你日常浏览器的任何设置或登录数据。
# ============================================================
$ErrorActionPreference = 'Stop'

try {
  $root = Split-Path -Parent $PSScriptRoot
  $html = Join-Path $root '铁匠街.html'
  if (-not (Test-Path -LiteralPath $html -PathType Leaf)) {
    throw "找不到 $html，请先在项目根目录运行 npm run build:single 重新生成。"
  }

  # 优先 Chrome；没有则回退到 Edge
  $candidates = @(
    @{ Name = 'Google Chrome'; Path = (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe') },
    @{ Name = 'Microsoft Edge'; Path = (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe') },
    @{ Name = 'Google Chrome (x86)'; Path = (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe') }
  )
  $browser = $null
  foreach ($c in $candidates) {
    if ($c.Path -and (Test-Path -LiteralPath $c.Path -PathType Leaf)) { $browser = $c; break }
  }
  if (-not $browser) { throw '没有找到 Chrome 或 Edge，请先安装其中任意一个浏览器。' }

  # 专用配置目录放在用户数据目录下，不污染项目文件夹
  $profileDir = Join-Path $env:LOCALAPPDATA 'TiejiangStreet\GpuBrowserProfile'
  if (-not (Test-Path -LiteralPath $profileDir)) {
    New-Item -ItemType Directory -Path $profileDir -Force | Out-Null
  }

  $uri = ([uri]$html).AbsoluteUri
  $argList = @(
    "--user-data-dir=`"$profileDir`"",
    "--app=`"$uri`"",
    '--no-first-run',
    '--no-default-browser-check',
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    '--enable-zero-copy',
    '--force_high_performance_gpu',
    '--window-size=1600,960'
  )
  if ($browser.Name -like '*Edge*') { $argList += '--disable-features=msEdgeFirstRunExperience' }

  # 自检/排障用：设置环境变量 SMITH_GPU_DEBUG_PORT 后，会为本次启动附加远程调试端口
  if ($env:SMITH_GPU_DEBUG_PORT) {
    $argList += "--remote-debugging-port=$($env:SMITH_GPU_DEBUG_PORT)"
    # 自动化核验时窗口可能被其他窗口遮住，临时关闭后台节流以取得真实帧率
    $argList += '--disable-backgrounding-occluded-windows'
    $argList += '--disable-renderer-backgrounding'
    $argList += '--disable-background-timer-throttling'
  }

  Write-Host "正在用 [$($browser.Name)] 的 GPU 加速窗口打开铁匠街…"
  Start-Process -FilePath $browser.Path -ArgumentList $argList
  exit 0
}
catch {
  Write-Host ("启动失败：" + $_.Exception.Message) -ForegroundColor Red
  exit 1
}
