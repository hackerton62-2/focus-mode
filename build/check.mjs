// 설치한 앱과 확장 zip이 이어지는지 본다. 공개 레포(hackerton62-2/focus-mode)에서 깃허브의 윈도우 컴퓨터로 돈다.
// 쓰는 법: node check.mjs <extension 또는 model> <압축 푼 확장 폴더> <AI 기록 파일> <그림을 둘 폴더>
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'

const [what, extension, log, pictures] = process.argv.slice(2)
const pages = createServer((request, response) => {
  const title = request.url === '/food' ? '떡볶이 먹방 모음' : '운영체제 7강 교착 상태 정리'
  response.setHeader('content-type', 'text/html; charset=utf-8')
  response.end(`<title>${title}</title><h1>${title}</h1>`)
}).listen(5173)

const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'chrome-')), {
  headless: false,
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
})
const saved = () => readFileSync(log, 'utf8')

async function until(what, seconds, done) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(1000)) {
    if (await done()) return console.log(`됨: ${what}`)
  }
  console.log(saved())
  throw new Error(`안 됨: ${what}`)
}

await (await context.newPage()).goto('http://localhost:5173/food')
const page = await context.newPage()
await page.goto('http://localhost:5173/lecture')
await until('확장이 AI 프로그램에 연결', 90, () => saved().includes('확장이 연결됐어요'))
if (what === 'extension') {
  // 앱 창과 크롬이 함께 보이게 찍는다. 탭 줄을 가리는 것은 2초 뒤에 나온다
  await sleep(8000)
  capture(join(pictures, 'screen.png'))
} else {
  await until('bge-m3를 저절로 받고 탭 관련도 계산', 900, () => /탭 관련도 \(할 일/.test(saved()))
  console.log(saved().split('\n').filter((line) => /관련도|^ {2}\d\.\d|모델/.test(line)).slice(-6).join('\n'))
}
await context.close()
pages.close()

/** 화면 전체를 그림으로 남긴다 */
function capture(path) {
  const script = `Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $size = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $image = New-Object System.Drawing.Bitmap $size.Width, $size.Height
    [System.Drawing.Graphics]::FromImage($image).CopyFromScreen(0, 0, 0, 0, $image.Size)
    $image.Save('${path}')`
  execFileSync('powershell.exe', ['-NoProfile', '-Command', script], { stdio: 'inherit' })
}
