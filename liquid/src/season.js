/* Новый год: поздравление, обратный отсчёт и снег на заставках */
import { opt, now, dom, two, plural, weak } from './env'
import { glass, refreshLens } from './glass'
import { yearShow, yearReady, yearNumber } from './year'

/** Сколько до Нового года, с 10 декабря по 14 января */
export function season(){
    let d = now()
    let m = d.getMonth()
    let n = d.getDate()

    if(m == 11 && n >= 10) return { before: true, year: d.getFullYear() + 1, left: new Date(d.getFullYear() + 1, 0, 1).getTime() - d.getTime() }
    if(m == 0 && n <= 14)  return { before: false, year: d.getFullYear(), left: 0 }

    return null
}

export function newYearLine(){
    let s = season()

    if(!s) return ''
    if(!s.before) return 'С Новым ' + s.year + ' годом!'

    let days = Math.floor(s.left / 86400000)

    if(days < 1) return 'До Нового года ' + two(Math.floor(s.left / 3600000)) + ':' + two(Math.floor(s.left % 3600000 / 60000))

    return 'До Нового года ' + days + ' ' + plural(days, 'день', 'дня', 'дней')
}

/** Лёгкий снег на canvas в половинном разрешении */
export function snow(parent, amount){
    if(!opt('snow') || !season() || weak()) return { stop: () => {} }

    let canvas = document.createElement('canvas')
    let w      = canvas.width  = Math.round(window.innerWidth / 2)
    let h      = canvas.height = Math.round(window.innerHeight / 2)
    let ctx    = canvas.getContext('2d')
    let flakes = []
    let alive  = true
    let last   = 0

    canvas.className = 'lg-snow'

    for(let i = 0; i < (amount || 70); i++){
        let deep = Math.random()

        flakes.push({ x: Math.random() * w, y: Math.random() * h, r: 0.5 + deep * deep * 2.4, v: 0.25 + deep * 0.8, p: Math.random() * 6.3, a: 0.25 + deep * 0.6 })
    }

    let step = t => {
        if(!alive) return

        requestAnimationFrame(step)

        // 30 кадров достаточно, остальное оставим телевизору
        if(t - last < 32) return

        last = t

        ctx.clearRect(0, 0, w, h)
        ctx.fillStyle = '#fff'

        flakes.forEach(f => {
            f.y += f.v
            f.p += 0.012
            f.x += Math.sin(f.p) * 0.3

            if(f.y > h + 4){
                f.y = -4
                f.x = Math.random() * w
            }

            ctx.globalAlpha = f.a
            ctx.beginPath()
            ctx.arc(f.x, f.y, f.r, 0, 6.3)
            ctx.fill()
        })
    }

    parent.appendChild(canvas)

    requestAnimationFrame(step)

    return {
        stop: () => {
            alive = false

            if(canvas.parentNode) canvas.parentNode.removeChild(canvas)
        }
    }
}

let opened = null

export function greet(done){
    let s = season()

    if(!s || opened) return done && done()

    let html = dom(`<div class="lg-greet">
        <div class="lg-greet__light"></div>
        <div class="lg-greet__body">
            <div class="lg-greet__card">
                <div class="lg-greet__year">${s.year}</div>
                <div class="lg-greet__title">${s.before ? 'С наступающим!' : 'С Новым годом!'}</div>
                <div class="lg-greet__text">Пусть в новом году поводов для радости будет больше, чем фильмов в закладках. А вечером всегда найдётся что посмотреть.</div>
                <div class="lg-greet__count"></div>
                <div class="lg-greet__buttons">
                    <div class="lg-greet__button selector" data-name="ok">Спасибо, к фильмам</div>
                    ${yearReady() ? '<div class="lg-greet__button selector" data-name="year">Итоги ' + yearNumber() + ' года</div>' : ''}
                </div>
            </div>
        </div>
    </div>`)

    glass(html.querySelector('.lg-greet__card'), { bezel: 34, blur: 0.5 })

    let back   = Lampa.Controller.enabled().name
    let fall   = snow(html, 130)
    let count  = html.querySelector('.lg-greet__count')
    let button = html.querySelector('.lg-greet__button')

    let tick = () => {
        let c = season()

        if(!c || !c.before) return count.textContent = ''

        let t = Math.floor(c.left / 1000)
        let d = Math.floor(t / 86400)

        count.textContent = 'Осталось ' + (d ? d + ' ' + plural(d, 'день', 'дня', 'дней') + ' ' : '') + two(Math.floor(t % 86400 / 3600)) + ':' + two(Math.floor(t % 3600 / 60)) + ':' + two(t % 60)
    }

    let close = after => {
        if(!opened) return

        opened = null

        clearInterval(timer)
        clearInterval(guard)

        html.classList.remove('lg-greet--show')

        Lampa.Controller.toggle(back && back != 'lg_greet' ? back : 'content')

        setTimeout(() => {
            fall.stop()

            if(html.parentNode) html.parentNode.removeChild(html)

            if(done) done()
            if(after === 'year') yearShow('content')
        }, 500)
    }

    let timer = setInterval(tick, 1000)

    // страница под поздравлением может догрузиться и забрать пульт себе
    let guard = setInterval(() => {
        let name = Lampa.Controller.enabled().name

        if(name == 'lg_greet') return

        back = name

        Lampa.Controller.toggle('lg_greet')
    }, 400)

    tick()

    opened = close

    $(button).on('hover:enter', () => close())
    $(html).find('[data-name="year"]').on('hover:enter', () => close('year'))

    document.body.appendChild(html)

    setTimeout(() => {
        html.classList.add('lg-greet--show')

        refreshLens()
    }, 60)

    Lampa.Controller.add('lg_greet', {
        toggle: () => {
            Lampa.Controller.collectionSet(html)
            Lampa.Controller.collectionFocus(button, html)
        },
        left: () => Navigator.canmove('left') && Navigator.move('left'),
        right: () => Navigator.canmove('right') && Navigator.move('right'),
        back: () => close()
    })

    Lampa.Controller.toggle('lg_greet')
}

export function initSeason(){
    let s = season()

    if(!opt('greet')) return

    let calm = () => Lampa.Controller.enabled().name == 'content' || Lampa.Controller.enabled().name == 'items_line' || Lampa.Controller.enabled().name == 'main'

    // один раз до праздника и один раз после
    if(s){
        let mark = s.year + (s.before ? 'b' : 'a')

        if(Lampa.Storage.get('lg_greeted', '') != mark){
            let tries = 0
            let wait  = setInterval(() => {
                if(++tries > 60) return clearInterval(wait)
                if(Lampa.Player.opened() || document.querySelector('.modal,.activity--load,.lg-guide') || !calm()) return

                clearInterval(wait)

                Lampa.Storage.set('lg_greeted', mark)

                greet()
            }, 700)
        }
    }

    // полночь 31 декабря
    if(s && s.before && s.left < 86400000){
        setTimeout(() => {
            if(Lampa.Player.opened()) Lampa.Noty.show('С Новым ' + s.year + ' годом!', { time: 9000 })
            else{
                Lampa.Storage.set('lg_greeted', s.year + 'a')

                greet()
            }
        }, s.left + 500)
    }
}
