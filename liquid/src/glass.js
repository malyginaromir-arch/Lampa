/*
 * Материал «жидкое стекло»
 *   max  — настоящее преломление по краям: карта смещений под размер каждой детали
 *   blur — размытие фона, блик и кромка
 *   lite — то же стекло без размытия, для слабых телевизоров
 */
import { opt, kino, look, classic } from './env'
import { hintLight } from './light'

const BLUR = 'backdrop-filter'

let mode  = 'lite'
let lens  = []
let defs  = null
let count = 0

function supports(value){
    return Boolean(window.CSS && CSS.supports && (CSS.supports(BLUR, value) || CSS.supports('-webkit-' + BLUR, value)))
}

function chromium(){
    let m = navigator.userAgent.match(/Chrom(?:e|ium)\/(\d+)/)

    return m ? parseInt(m[1]) : 0
}

export function resolveMode(){
    if(kino() || !supports('blur(2px)')) return 'lite'

    let want = opt('glass')

    if(want == 'max')  return chromium() >= 85 ? 'max' : 'blur'
    if(want == 'blur' || want == 'lite') return want

    if(Lampa.Storage.get('lg_slow', 'false')) return 'lite'

    return Lampa.Platform.tv() || document.body.classList.contains('true--mobile') || chromium() < 100 ? 'blur' : 'max'
}

export function applyMode(){
    mode = resolveMode()

    let body = document.body.classList

    body.remove('lg--max')
    body.remove('lg--blur')
    body.remove('lg--lite')
    body.add('lg--' + mode)
    body.toggle('lg', !classic())
    body.toggle('lg--kino', kino() && !classic())
    body.toggle('lg--gtv', look() == 'gtv')

    lens.forEach(l => { l.w = 0 })

    refreshLens()
}

export function currentMode(){
    return mode
}

/** Подложить стекло под содержимое элемента */
export function glass(elem, params){
    let have = elem.querySelector('.lg-glass')

    if(have && have.parentNode === elem) return have

    let pane = document.createElement('div')

    pane.className = 'lg-glass'

    elem.insertBefore(pane, elem.firstChild)
    elem.classList.add('lg-holder')

    lens.push({ pane: pane, bezel: (params && params.bezel) || 20, blur: (params && params.blur) || 0.1, w: 0, h: 0, id: '' })

    return pane
}

/** Карта смещений: у кромки фон сдвигается к центру, как в толстом стекле, середина прозрачна */
function map(w, h, r, bezel){
    let canvas = document.createElement('canvas')

    canvas.width  = w
    canvas.height = h

    let ctx = canvas.getContext('2d')
    let img = ctx.createImageData(w, h)
    let px  = img.data
    let hw  = w / 2
    let hh  = h / 2

    r = Math.min(r, hw, hh)

    for(let y = 0; y < h; y++){
        for(let x = 0; x < w; x++){
            let dx = x + 0.5 - hw
            let dy = y + 0.5 - hh
            let qx = Math.abs(dx) - (hw - r)
            let qy = Math.abs(dy) - (hh - r)
            let nx = 0
            let ny = 0
            let edge

            if(qx > 0 && qy > 0){
                let len = Math.sqrt(qx * qx + qy * qy) || 1

                edge = r - len
                nx   = qx / len
                ny   = qy / len
            }
            else if(qx > qy){
                edge = r - qx
                nx   = 1
            }
            else{
                edge = r - qy
                ny   = 1
            }

            let force = 0

            if(edge < bezel && edge > -2){
                let t = 1 - Math.max(0, edge) / bezel

                // профиль выпуклой фаски
                force = 1 - Math.sqrt(Math.max(0, 1 - t * t))
            }

            let i = (y * w + x) * 4

            px[i]     = 128 - (dx < 0 ? -1 : 1) * nx * force * 127
            px[i + 1] = 128 - (dy < 0 ? -1 : 1) * ny * force * 127
            px[i + 2] = 128
            px[i + 3] = 255
        }
    }

    ctx.putImageData(img, 0, 0)

    return canvas.toDataURL()
}

function filter(item, w, h, radius){
    if(!defs){
        defs = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        defs.setAttribute('width', '0')
        defs.setAttribute('height', '0')
        defs.setAttribute('style', 'position:absolute;pointer-events:none')

        document.body.appendChild(defs)
    }

    if(!item.id) item.id = 'lg-lens-' + (++count)

    let old = document.getElementById(item.id)

    if(old) old.parentNode.removeChild(old)

    let box = document.createElement('div')

    box.innerHTML = '<svg><filter id="' + item.id + '" x="0" y="0" width="' + w + '" height="' + h + '" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">' +
        '<feImage href="' + map(w, h, radius, item.bezel) + '" x="0" y="0" width="' + w + '" height="' + h + '" result="map"/>' +
        '<feGaussianBlur in="SourceGraphic" stdDeviation="' + (item.blur * window.innerWidth / 84).toFixed(1) + '" result="soft"/>' +
        '<feDisplacementMap in="soft" in2="map" scale="' + item.bezel * 2.6 + '" xChannelSelector="R" yChannelSelector="G"/>' +
        '</filter></svg>'

    defs.appendChild(box.firstChild.firstChild)

    return 'url(#' + item.id + ') saturate(1.5) brightness(1.06)'
}

export function refreshLens(){
    lens = lens.filter(l => {
        if(document.body.contains(l.pane)) return true

        let old = l.id && document.getElementById(l.id)

        if(old && l.gone) old.parentNode.removeChild(old)

        // элементы плеера Lampa снимает с экрана и ставит обратно — ждём до следующей проверки
        l.gone = true

        return !old || Boolean(l.pane.parentNode)
    })

    lens.forEach(l => {
        if(mode != 'max'){
            l.pane.style.backdropFilter = ''

            return
        }

        let w = l.pane.offsetWidth
        let h = l.pane.offsetHeight

        if(!w || !h || (Math.abs(w - l.w) < 2 && Math.abs(h - l.h) < 2)) return

        l.w = w
        l.h = h

        try{
            l.pane.style.backdropFilter = filter(l, w, h, parseFloat(getComputedStyle(l.pane).borderTopLeftRadius) || 0)
        }
        catch(e){
            console.log('LiquidGlass', 'lens', e.message)
        }
    })
}

/** Следим за плавностью: если телевизор не тянет, сами переходим на лёгкое стекло */
export function watchSpeed(){
    let frames  = []
    let running = false

    let sample = () => {
        if(running || Lampa.Player.opened()) return

        running = true

        let start = 0
        let last  = 0

        let step = t => {
            if(!start) start = t
            else frames.push(t - last)

            last = t

            if(t - start < 450) return requestAnimationFrame(step)

            running = false

            if(frames.length < 160) return

            frames.sort((a, b) => a - b)

            let median = frames[Math.floor(frames.length / 2)]

            frames = []

            if(median <= 40) return

            // стекло упрощать уже некуда
            if(mode == 'lite' || opt('glass') != 'auto') hintLight()
            else{
                Lampa.Storage.set('lg_slow', 'true')

                applyMode()

                Lampa.Noty.show('Включил лёгкое стекло, чтобы всё двигалось плавно')
            }
        }

        requestAnimationFrame(step)
    }

    document.addEventListener('hover:focus', sample, true)
}

export function initGlass(){
    applyMode()

    setInterval(refreshLens, 1200)

    Lampa.Listener.follow('resize_end', refreshLens)
}
