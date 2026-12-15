const hint = document.querySelector('p')
const box = document.getElementById('box')
hint.textContent = 'Drag to choose a workspace · Esc cancels'
let start
function point(e) {
  return {
    x: Math.round(Math.max(0, Math.min(innerWidth, e.clientX))),
    y: Math.round(Math.max(0, Math.min(innerHeight, e.clientY))),
  }
}
function draw(e) {
  const end = point(e)
  const region = {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(end.x - start.x),
    height: Math.abs(end.y - start.y),
  }
  Object.assign(box.style, {
    left: region.x + 'px',
    top: region.y + 'px',
    width: region.width + 'px',
    height: region.height + 'px',
  })
  hint.textContent = region.width + ' × ' + region.height + '    ·    Esc cancels'
  return region
}
document.body.onpointerdown = (e) => {
  if (e.button !== 0) return
  start = point(e)
  document.body.setPointerCapture(e.pointerId)
  document.body.classList.add('drag')
  box.hidden = false
  draw(e)
}
document.body.onpointermove = (e) => {
  if (start) draw(e)
}
document.body.onpointerup = (e) => {
  if (!start) return
  const region = draw(e)
  start = null
  if (region.width < 120 || region.height < 80) {
    hint.textContent = zh ? '请至少框选 120 × 80 的区域' : 'Select at least 120 × 80'
    return
  }
  window.selection.finish(region)
}
document.onkeydown = (e) => {
  if (e.key === 'Escape') window.selection.finish(null)
}
