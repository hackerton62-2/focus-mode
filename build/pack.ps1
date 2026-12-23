# 설치 파일을 만든다. 윈도우에서만 된다. Node.js 22 이상과 uv(pip install uv)가 필요하다.
# 결과: out/focus-mode-setup.exe, out/focus-mode-extension.zip
# 배포할 때는 이 파일, check.mjs, payload.zip을 공개 레포(hackerton62-2/focus-mode)에 올린다. 거기서 깃허브가 만들고 시험한다.
#
# 앱은 레포와 똑같은 폴더 구조(desktop, extension, ai)로 넣는다. 그래서 start.bat으로 켤 때와 같은 코드가 돈다.
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$env:PYTHONUTF8 = '1'

$payload = "$PSScriptRoot\payload.zip"
$work = "$PSScriptRoot\work"
$out = "$PSScriptRoot\out"
$stage = "$work\stage"
$app = "$stage\resources\app"
Remove-Item -Recurse -Force $work, $out -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force $app, $out | Out-Null

# 앱 코드. payload.mjs가 레포에서 골라 담은 것이다
if (-not (Test-Path $payload)) { node "$PSScriptRoot\payload.mjs" }
Expand-Archive $payload $app
Compress-Archive -Path "$app\extension\dist\*" -DestinationPath "$out\focus-mode-extension.zip"

# 데스크톱 앱. 실행에 필요한 것만 받고 다른 운영체제용 파일은 뺀다
Push-Location "$app\desktop"
npm ci --omit=dev --no-fund --no-audit
Pop-Location
$font = "$app\desktop\node_modules\pretendard"
Get-ChildItem "$font\dist" -Recurse -File | Where-Object Name -ne 'PretendardVariable.woff2' | Remove-Item
# 이름이 같아야 기록과 "하나만 켜기"를 start.bat으로 켠 앱과 함께 쓴다
$desktop = Get-Content "$app\desktop\package.json" -Raw | ConvertFrom-Json
@{ name = $desktop.name; version = $desktop.version; type = 'module'; main = 'desktop/src/main.ts' } |
  ConvertTo-Json | Set-Content -Encoding utf8NoBOM "$app\package.json"

# 시선 AI. 파이썬과 모델을 함께 넣어 처음 켤 때 받을 것이 없게 한다
New-Item -ItemType Directory -Force "$app\ai\models" | Out-Null
uv python install 3.13 --install-dir "$work\python"
$python = (Get-ChildItem "$work\python" -Directory | Where-Object Name -like 'cpython-3.13.*' | Select-Object -First 1).FullName
Copy-Item -Recurse $python "$app\ai\python"
$pythonExe = "$app\ai\python\python.exe"
& $pythonExe -m pip install --break-system-packages --disable-pip-version-check --no-warn-script-location -r "$app\ai\requirements.txt"
# 비주얼 C++가 깔리지 않은 노트북에서도 켜지게 한다
Copy-Item "$env:SystemRoot\System32\msvcp140.dll", "$env:SystemRoot\System32\msvcp140_1.dll", "$env:SystemRoot\System32\vcruntime140.dll", "$env:SystemRoot\System32\vcruntime140_1.dll" "$app\ai\python" -Force
Push-Location "$app\ai"
& $pythonExe -c "import camera, model; camera._model(); model._download()"
Pop-Location
# 시선 모델은 사용 조건을 함께 넣어야 나눠 줄 수 있다 (비상업용)
Invoke-WebRequest 'https://huggingface.co/UniGaze/UniGaze-models/resolve/main/LICENSE.txt' -OutFile "$app\ai\models\UniGaze-LICENSE.txt"
Set-Content -Encoding utf8 "$app\ai\models\NOTICE.txt" "unigaze_b16_joint.safetensors: UniGaze-B/16, https://huggingface.co/UniGaze/UniGaze-models`r`nModelGo BY-NC-RAI 2.0. Non-commercial use only. Not modified. See UniGaze-LICENSE.txt."
# 앱이 쓰지 않는 것을 빼서 받는 시간을 줄인다
'tcl', 'include', 'libs', 'Lib\test', 'Lib\idlelib', 'Lib\tkinter', 'Lib\ensurepip', 'Lib\site-packages\pip' |
  ForEach-Object { Remove-Item -Recurse -Force "$app\ai\python\$_" -ErrorAction SilentlyContinue }
Get-ChildItem "$app\ai\python" -Recurse -Filter '*.pdb' | Remove-Item
Get-ChildItem "$app\ai" -Recurse -Directory -Filter '__pycache__' | Remove-Item -Recurse -Force

# 창을 띄우는 일렉트론
Push-Location $work
Set-Content package.json '{ "private": true }'
npm install --no-fund --no-audit "electron@$($desktop.devDependencies.electron)" electron-builder@26 rcedit@5
node node_modules/electron/install.js
Copy-Item -Recurse -Force node_modules\electron\dist\* $stage
Remove-Item "$stage\resources\default_app.asar" -ErrorAction SilentlyContinue
Get-ChildItem "$stage\locales" -Exclude 'ko.pak', 'en-US.pak' | Remove-Item
Rename-Item "$stage\electron.exe" FocusMode.exe
$icon = "$app\desktop\src\view\icon.ico"
$hasIcon = Test-Path $icon
$iconArgs = if ($hasIcon) { @('--set-icon', $icon) } else { @() }
& (Get-ChildItem node_modules\rcedit\bin\rcedit*x64.exe).FullName "$stage\FocusMode.exe" --set-version-string FileDescription 'Focus Mode' --set-version-string ProductName 'Focus Mode' @iconArgs

$config = @{
  appId = 'kr.hackerton622.focusmode'
  productName = 'FocusMode'
  electronVersion = $desktop.devDependencies.electron.TrimStart('^')
  directories = @{ output = $out }
  win = @{ target = 'nsis'; signAndEditExecutable = $false }
  nsis = @{
    oneClick = $true # 물어보지 않고 깔고 바로 켠다
    perMachine = $false # 관리자 권한이 필요 없고, 맞춘 값을 앱 폴더에 적을 수 있다
    runAfterFinish = $true
    createDesktopShortcut = 'always'
    shortcutName = '집중 모드'
    uninstallDisplayName = '집중 모드'
    artifactName = 'focus-mode-setup.exe'
    installerLanguages = @('ko_KR')
    language = '1042'
    differentialPackage = $false
  }
}
if ($hasIcon) { $config.win.icon = $icon }
$config | ConvertTo-Json -Depth 5 | Set-Content -Encoding utf8NoBOM builder.json
@{ name = $desktop.name; version = $desktop.version; description = 'Focus Mode'; author = 'hackerton62-2'; private = $true } | ConvertTo-Json | Set-Content -Encoding utf8NoBOM package.json
# 가장 세게 묶으면 몇 분 더 걸리는데 크기는 거의 같다. 대부분이 이미 줄지 않는 모델이다
$env:ELECTRON_BUILDER_COMPRESSION_LEVEL = '5'
npx electron-builder --win nsis --x64 --prepackaged $stage --config builder.json --publish never
Pop-Location

Get-ChildItem $out -File | Select-Object Name, Length
Write-Output "설치된 크기: $((Get-ChildItem $stage -Recurse -File | Measure-Object Length -Sum).Sum)"
