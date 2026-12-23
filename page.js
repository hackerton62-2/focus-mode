// 크기는 만든 파일에서 잰 값(바이트)이다. 파일을 새로 올리면 여기를 고친다.
const FILES = {
  app: { name: '집중 모드 앱', note: '시선 AI가 함께 들어 있음', size: 541608398, url: 'https://github.com/hackerton62-2/focus-mode/releases/latest/download/focus-mode-setup.exe' },
  extension: { name: '크롬 확장', note: '압축 파일', size: 89404, url: 'https://github.com/hackerton62-2/focus-mode/releases/latest/download/focus-mode-extension.zip' },
  ollama: { name: '올라마', note: '선택. 탭 고르기와 처음 보는 사이트에 필요', size: 2108669680, url: 'https://ollama.com/download/windows' },
  model: { name: 'bge-m3 모델', note: '선택. 올라마를 깔면 앱이 저절로 받음', size: 1157000000 },
}
const DISK = 1182678896
const SPEEDS = [50, 100, 500] // Mbps

const sizeText = (bytes) => bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)}GB` : bytes >= 1e6 ? `${Math.round(bytes / 1e6)}MB` : `${Math.ceil(bytes / 1e3)}KB`
function timeText(bytes, speed) {
  const seconds = (bytes * 8) / (speed * 1e6)
  if (seconds < 1) return '1초 안'
  if (seconds < 60) return `${Math.ceil(seconds)}초`
  const minutes = Math.floor(seconds / 60), rest = Math.ceil((seconds % 60) / 10) * 10
  return rest === 60 ? `${minutes + 1}분` : rest && minutes < 5 ? `${minutes}분 ${rest}초` : `${rest ? minutes + 1 : minutes}분`
}

for (const link of document.querySelectorAll('[data-file]')) link.href = FILES[link.dataset.file].url
for (const place of document.querySelectorAll('[data-size]')) place.textContent = sizeText(FILES[place.dataset.size].size)
document.querySelector('#disk').textContent = sizeText(DISK)

const cells = (size) => `<td>${sizeText(size)}</td>` + SPEEDS.map((speed) => `<td>${timeText(size, speed)}</td>`).join('')
const row = ({ name, note, size, url }) => `<tr><td>${url ? `<a href="${url}">${name}</a>` : `<b>${name}</b>`}<small>${note}</small></td>${cells(size)}</tr>`
const total = (label, files) => `<tr class="sum"><td>${label}</td>${cells(files.reduce((sum, file) => sum + file.size, 0))}</tr>`
const { app, extension, ollama, model } = FILES
document.querySelector('#sizes').innerHTML = [row(app), row(extension), row(ollama), row(model), total('앱과 확장만', [app, extension]), total('모두', Object.values(FILES))].join('')

// 보는 창만 밝게
const screen = document.querySelector('#screen')
for (const win of screen.querySelectorAll('.win')) {
  for (const event of ['pointerenter', 'focus', 'click']) win.addEventListener(event, () => { screen.dataset.look = win.dataset.side })
}

const copy = document.querySelector('#copy')
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('chrome://extensions')
    copy.textContent = '복사됨'
  } catch {
    copy.textContent = '직접 입력해 주세요'
  }
  setTimeout(() => { copy.textContent = '복사' }, 2000)
})

// 끝낸 단계를 이 브라우저에만 기억하고, 다음에 할 곳을 표시한다
const KEY = 'focus-mode-steps'
const steps = [...document.querySelectorAll('.steps > li')]
let done = []
try { done = JSON.parse(localStorage.getItem(KEY)) ?? [] } catch {}
const returned = done.length > 0
const tag = Object.assign(document.createElement('span'), { className: 'tag' })
for (const step of steps) {
  const label = document.createElement('label')
  label.className = 'check'
  label.innerHTML = '<input type="checkbox">끝냄'
  const box = label.firstChild
  box.checked = done.includes(step.id)
  box.setAttribute('aria-label', `${step.querySelector('h3').textContent} 끝냄`)
  box.addEventListener('change', () => {
    done = box.checked ? [...done, step.id] : done.filter((id) => id !== step.id)
    try { localStorage.setItem(KEY, JSON.stringify(done)) } catch {}
    show(false)
  })
  step.append(label)
}
function show(back) {
  const next = steps.find((step) => !done.includes(step.id))
  for (const step of steps) {
    step.classList.toggle('done', done.includes(step.id))
    step.classList.toggle('next', step === next)
  }
  tag.textContent = back ? '아까 여기까지 했어요' : '지금 할 단계'
  if (next) next.append(tag)
  else tag.remove()
}
show(returned)
