/* Таймер сна и тёплый свет */
import { opt, now, clock, dom, human } from './env'

let end  = 0          // время выключения, мс
let film = false      // до конца фильма или серии
let warned = false
let cover = null
let subs = []

export const SLEEP = [
    { title: 'Выключен', value: 0 },
    { title: '15 минут', value: 15 },
    { title: '30 минут', value: 30 },
    { title: '45 минут', value: 45 },
    { title: '1 час', value: 60 },
    { title: '1 час 30 минут', value: 90 },
    { title: '2 часа', value: 120 },
    { title: 'До конца фильма или серии', value: 'film' }
]

let night = []

/** Перед затемнением экрана: закрыть всё, что открыто поверх */
export function onDark(fn){
    night.push(fn)
}

export function onSleep(fn){
    subs.push(fn)
}

export function sleepText(){
    if(film) return 'До конца видео'
    if(end)  return 'Ещё ' + human(Math.max(60, (end - Date.now()) / 1000))

    return 'Выключен'
}

export function sleepOn(){
    return Boolean(end || film)
}

export function setSleep(value){
    film   = value === 'film'
    end    = !film && value ? Date.now() + value * 60000 : 0
    warned = false

    subs.forEach(fn => fn())
}

function good(){
    if(Lampa.Player.opened()) Lampa.PlayerVideo.pause()

    setSleep(0)

    if(cover) return

    if(document.body.classList.contains('selectbox--open') && Lampa.Select.hide) Lampa.Select.hide()

    night.forEach(fn => fn())

    cover = dom('<div class="lg-sleep"><div class="lg-clock">' + clock(now()) + '</div><div class="lg-sleep__text">Спокойной ночи. Видео стоит на паузе.</div></div>')

    document.body.appendChild(cover)

    setTimeout(() => cover && cover.classList.add('lg-sleep--show'), 50)

    let back  = Lampa.Controller.enabled().name
    let since = Date.now()
    let tick  = setInterval(() => {
        cover.querySelector('.lg-clock').textContent = clock(now())
    }, 5000)

    let close = () => {
        if(!cover || Date.now() - since < 600) return

        clearInterval(tick)

        let old = cover

        cover = null

        old.classList.remove('lg-sleep--show')

        setTimeout(() => old.parentNode && old.parentNode.removeChild(old), 600)

        Lampa.Controller.toggle(Lampa.Player.opened() ? 'player' : (back == 'lg_sleep' || back == 'select' ? 'content' : back))
    }

    cover.addEventListener('click', close)

    let calls = { invisible: true, toggle: () => Lampa.Controller.clear() }

    ;['enter', 'back', 'up', 'down', 'left', 'right', 'play', 'pause', 'playpause'].forEach(k => { calls[k] = close })

    Lampa.Controller.add('lg_sleep', calls)
    Lampa.Controller.toggle('lg_sleep')
}

export function chooseSleep(done){
    let back = Lampa.Controller.enabled().name

    let finish = () => {
        Lampa.Controller.toggle(back)

        if(done) done()
    }

    Lampa.Select.show({
        title: 'Таймер сна',
        items: SLEEP.map(s => ({ title: s.title, value: s.value, selected: s.value === 0 ? !sleepOn() : s.value === 'film' && film })),
        onSelect: a => {
            setSleep(a.value)

            if(a.value) Lampa.Noty.show(a.value === 'film' ? 'Остановлю, когда закончится' : 'Остановлю в ' + clock(now(a.value * 60)))

            finish()
        },
        onBack: finish
    })
}

export function initSleep(){
    setInterval(() => {
        if(!end) return

        let left = end - Date.now()

        if(left <= 0) return good()

        if(left < 60000 && !warned){
            warned = true

            Lampa.Noty.show('Через минуту остановлю видео', { time: 6000 })
        }

        if(Math.round(left / 1000) % 30 === 0) subs.forEach(fn => fn())
    }, 1000)

    // останавливаем за пару секунд до конца, чтобы не включилась следующая серия
    Lampa.PlayerVideo.listener.follow('timeupdate', e => {
        if(film && e.duration > 60 && isFinite(e.duration) && e.duration - e.current < 2.2) good()
    })
}

/* ---- Тёплый свет ---- */

export const NIGHT = ['Выключен', 'Тёплый', 'Теплее', 'Ночной']

let shade

export function nightLevel(){
    return parseInt(Lampa.Storage.get('lg_night', '0')) || 0
}

export function setNight(level){
    Lampa.Storage.set('lg_night', level + '')

    if(!shade){
        shade = dom('<div class="lg-night"></div>')

        document.body.appendChild(shade)
    }

    shade.className = 'lg-night lg-night--' + level
}

export function initNight(){
    if(nightLevel()) setNight(nightLevel())
}
