/* Экран паузы: часы, когда закончится фильм, погода и факты о том, что смотрим */
import { opt, now, clock, dateLine, dom, esc, human, timer, shuffle } from './env'
import { details, titleInto, image } from './details'
import { movieFacts, cinemaFacts, cubFacts } from './facts'
import { weather, refresh } from './weather'
import { snow, newYearLine } from './season'
import { glass, refreshLens } from './glass'
import { weatherShort } from './screensaver'
import { metaLine } from './hero'
import { icon } from './ui'
import { open as openControl } from './control'

const IDLE = 5000
const TURN = 13000

let html, movie = null, play = null, info = null
let idle, ticker, turner
let queue = [], pos = 0, opened = false, fall

function video(){
    return Lampa.PlayerVideo.video()
}

function build(){
    html = dom(`<div class="lg-pause">
        <div class="lg-pause__ink"></div>
        <div class="lg-pause__safe">
            <div class="lg-pause__top">
                <div class="lg-pause__date"></div>
                <div class="lg-clock lg-clock--big"></div>
                <div class="lg-pause__weather lg-weather-line"></div>
            </div>
            <div class="lg-pause__film">
                <div class="lg-title"></div>
                <div class="lg-pause__episode"></div>
                <div class="lg-pause__meta lg-hero__meta"></div>
                <div class="lg-pause__bar"><div></div></div>
                <div class="lg-pause__time"><span></span><b></b></div>
            </div>
            <div class="lg-pause__card">
                <div class="lg-pause__slide"></div>
                <div class="lg-pause__dots"></div>
            </div>
            <div class="lg-pause__keys"><span><b>ОК</b>смотреть дальше</span><span><b>${icon('down')}</b>звук, субтитры, качество, сон</span></div>
        </div>
    </div>`)

    glass(html.querySelector('.lg-pause__card'), { bezel: 28, blur: 0.6 })

    html.addEventListener('click', () => resume(true))
}

function slide(item){
    if(item.weather){
        let w = weather()

        return `<div class="lg-fact__label">${icon(w.icon)}${w.city ? esc(w.city) : 'За окном'}</div>
            <div class="lg-fact__big">${w.temp}<span>${esc(w.text)}, ощущается ${w.feels}</span></div>
            <div class="lg-hours">${w.hours.map(h => `<div><span>${h.time}</span>${icon(h.icon)}<b>${h.temp}</b></div>`).join('')}</div>`
    }

    if(item.person){
        return `<div class="lg-person">${item.face ? `<div class="lg-person__face" style="background-image:url('${esc(image(item.face, 'w185'))}')"></div>` : ''}
            <div><div class="lg-fact__label">${esc(item.label)}</div>
            <div class="lg-person__name">${esc(item.text)}</div>${item.sub ? `<div class="lg-person__role">${esc(item.sub)}</div>` : ''}</div></div>`
    }

    return `<div class="lg-fact__label">${esc(item.label)}</div><div class="lg-fact__text${item.text.length > 170 ? ' lg-fact__text--long' : ''}">${esc(item.text)}</div>`
}

function compose(extra){
    let own    = opt('facts') ? movieFacts(info, movie) : []
    let facts  = shuffle(own.filter(f => !f.person))
    let people = own.filter(f => f.person)
    let world  = opt('facts') ? cinemaFacts().slice(0, 4) : []
    let first  = (extra || []).concat(facts)

    queue = []

    // чередуем: факт, человек, факт, погода, факт о кино
    while(first.length || people.length || world.length){
        if(first.length)  queue.push(first.shift())
        if(people.length) queue.push(people.shift())
        if(first.length)  queue.push(first.shift())
        if(world.length && (!first.length || queue.length > 5)) queue.push(world.shift())
    }

    if(weather()) queue.splice(Math.min(2, queue.length), 0, { weather: true })

    queue = queue.slice(0, 14)
    pos   = 0

    html.querySelector('.lg-pause__card').classList.toggle('hide', !queue.length)
}

function turn(step){
    if(!queue.length) return

    pos = (pos + step + queue.length) % queue.length

    let box = html.querySelector('.lg-pause__slide')

    box.classList.remove('lg-show')

    setTimeout(() => {
        if(!opened) return

        if(queue[pos].weather && !weather()) queue.splice(pos, 1), pos = pos % queue.length

        box.innerHTML = slide(queue[pos])
        box.classList.add('lg-show')

        html.querySelector('.lg-pause__dots').innerHTML = queue.map((q, i) => '<i' + (i == pos ? ' class="on"' : '') + '></i>').join('')

        refreshLens()
    }, step ? 260 : 0)
}

function tick(){
    let d    = now()
    let v    = video()
    let year = newYearLine()

    html.querySelector('.lg-clock').textContent       = clock(d)
    html.querySelector('.lg-pause__date').textContent = dateLine(d) + (year ? '  ·  ' + year : '')

    let w = weatherShort()

    if(w != html.last_w) html.querySelector('.lg-pause__weather').innerHTML = html.last_w = w

    let bar  = html.querySelector('.lg-pause__bar')
    let time = html.querySelector('.lg-pause__time')
    let live = !v || !v.duration || !isFinite(v.duration)

    bar.classList.toggle('hide', live)
    time.classList.toggle('hide', live)

    if(!live){
        let left = Math.max(0, v.duration - v.currentTime)
        let rate = v.playbackRate || 1

        bar.firstChild.style.width = Math.min(100, v.currentTime / v.duration * 100) + '%'

        time.querySelector('span').textContent = timer(v.currentTime) + ' из ' + timer(v.duration) + ', осталось ' + human(left)
        time.querySelector('b').textContent    = 'Закончится в ' + clock(now(left / rate))
    }

    let m = Math.floor(Date.now() / 60000)

    html.querySelector('.lg-pause__safe').style.transform = 'translate3d(' + (m % 7 - 3) * 0.3 + 'em,' + (m % 5 - 2) * 0.25 + 'em,0)'
}

function open(){
    let v    = video()
    let name = Lampa.Controller.enabled().name

    if(opened || !opt('pause') || !v || !v.paused || !Lampa.Player.opened()) return
    if(['player', 'player_panel', 'player_rewind'].indexOf(name) < 0) return arm()
    if(play && (play.iptv || play.tv)) return

    if(!html) build()

    opened = true

    refresh()

    titleInto(html.querySelector('.lg-title'), info, movie || { title: (play && play.title) || '' })

    let title = (movie && (movie.title || movie.name)) || ''
    let part  = title && play && play.title && play.title != title ? Lampa.Utils.clearHtmlTags ? Lampa.Utils.clearHtmlTags(play.title) : play.title : ''

    html.querySelector('.lg-pause__episode').textContent = part
    html.querySelector('.lg-pause__meta').innerHTML      = movie ? metaLine(movie, info) : ''

    tick()
    compose()

    if(movie && opt('facts')) cubFacts(movie, list => {
        if(opened && list.length){
            compose(list)
            turn(0)
        }
    })

    Lampa.Player.render().append(html)
    Lampa.Player.render().addClass('lg-paused')

    fall = snow(html, 45)

    turn(0)

    setTimeout(() => {
        if(opened) html.classList.add('lg-pause--show')

        refreshLens()
    }, 40)

    ticker = setInterval(tick, 1000)
    turner = setInterval(() => turn(1), TURN)

    Lampa.Controller.add('lg_pause', {
        invisible: true,
        toggle: () => {
            Lampa.Controller.clear()
            Lampa.PlayerPanel.hide()
        },
        enter: () => resume(true),
        play: () => resume(true),
        playpause: () => resume(true),
        pause: () => resume(false),
        back: () => resume(false),
        up: () => resume(false),
        down: () => {
            close()

            Lampa.Controller.toggle('player')
            openControl()
        },
        left: () => { turn(-1); again() },
        right: () => { turn(1); again() },
        rewindForward: () => { close(); Lampa.Controller.toggle('player'); Lampa.PlayerVideo.rewind(true) },
        rewindBack: () => { close(); Lampa.Controller.toggle('player'); Lampa.PlayerVideo.rewind(false) }
    })

    Lampa.Controller.toggle('lg_pause')
}

function again(){
    clearInterval(turner)

    turner = setInterval(() => turn(1), TURN)
}

/** Убрать экран паузы: продолжить фильм или вернуться к панели плеера */
function resume(go){
    if(!opened) return

    close()

    Lampa.Controller.toggle('player')

    if(go) Lampa.PlayerVideo.play()
    else{
        Lampa.PlayerPanel.toggle()

        arm(20000)
    }
}

function close(){
    clearTimeout(idle)
    clearInterval(ticker)
    clearInterval(turner)

    if(!opened) return

    opened = false

    if(fall) fall.stop()

    html.classList.remove('lg-pause--show')

    Lampa.Player.render().removeClass('lg-paused')

    let old = html

    setTimeout(() => {
        if(!opened && old.parentNode) old.parentNode.removeChild(old)
    }, 350)
}

function arm(wait){
    clearTimeout(idle)

    idle = setTimeout(open, wait || IDLE)
}

function disarm(){
    clearTimeout(idle)

    if(opened){
        close()

        if(Lampa.Player.opened() && Lampa.Controller.enabled().name == 'lg_pause') Lampa.Controller.toggle('player')
    }
}

export function currentMovie(){
    return { movie: movie, info: info, play: play }
}

export function initPause(){
    Lampa.Player.listener.follow('start', data => {
        let active = Lampa.Activity.active() || {}

        play  = data
        movie = data.card || data.movie || active.movie || active.card || null
        info  = null

        if(movie && movie.id) details(movie, r => { info = r })
    })

    Lampa.Player.listener.follow('destroy', () => {
        close()

        play = null
    })

    Lampa.PlayerVideo.listener.follow('pause', () => arm())
    Lampa.PlayerVideo.listener.follow('play', disarm)
    Lampa.PlayerVideo.listener.follow('rewind', disarm)

    // пока человек жмёт кнопки — не мешаем
    Lampa.Keypad.listener.follow('keydown', () => {
        let v = Lampa.Player.opened() && video()

        if(!opened && v && v.paused) arm(IDLE + 3000)
    })
}
