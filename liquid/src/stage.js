/* Сцена: кадр фильма во весь экран позади интерфейса */
import { dom, kino, look, classic } from './env'

let html, slots, view = 0, current = '', timer
let tone = {}

export function initStage(){
    html = dom('<div class="lg-stage"><div class="lg-stage__pic"></div><div class="lg-stage__pic"></div><div class="lg-stage__ink"></div></div>')

    slots = html.querySelectorAll('.lg-stage__pic')

    let after = document.querySelector('#app > .background')

    if(after) after.parentNode.insertBefore(html, after.nextSibling)
    else document.body.insertBefore(html, document.body.firstChild)
}

/** Оттенок тени берём из самого кадра, чтобы края не были просто чёрными */
function ink(img, src){
    if(!tone[src] && !kino()){
        tone[src] = '9,11,14'

        try{
            let c = document.createElement('canvas')

            c.width = c.height = 8

            let x = c.getContext('2d')

            x.drawImage(img, 0, 0, 8, 8)

            let d = x.getImageData(0, 0, 8, 8).data
            let r = 0, g = 0, b = 0

            for(let i = 0; i < d.length; i += 4){
                r += d[i]
                g += d[i + 1]
                b += d[i + 2]
            }

            let n = d.length / 4
            let m = v => Math.round(5 + v / n * 0.13)

            tone[src] = m(r) + ',' + m(g) + ',' + m(b)
        }
        catch(e){}
    }

    html.style.setProperty('--ink', look() == 'gtv' ? '15,16,19' : kino() ? '0,0,0' : tone[src])
}

export function stage(src, wait){
    clearTimeout(timer)

    if(!html || classic()) return

    if(!src){
        html.classList.remove('lg-stage--on')
        document.body.classList.remove('lg-staged')
        current = ''

        return
    }

    html.classList.add('lg-stage--on')
    document.body.classList.add('lg-staged')

    if(src == current) return

    current = src

    timer = setTimeout(() => {
        let img = new Image()

        img.crossOrigin = 'anonymous'

        let put = () => {
            if(src != current) return

            view = view ? 0 : 1

            slots[view].style.backgroundImage = 'url("' + src + '")'
            slots[view].classList.add('lg-stage__pic--on')
            slots[view ? 0 : 1].classList.remove('lg-stage__pic--on')

            ink(img, src)
        }

        img.onload  = put
        img.onerror = () => {}
        img.src     = src
    }, wait || 0)
}

export function stageMode(name, on){
    if(html) html.classList.toggle('lg-stage--' + name, Boolean(on))
}
