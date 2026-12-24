/*
 * Чтобы кино не висело: следит, идёт ли видео на самом деле.
 * Долго стоит — подключается заново с того же места. Стоит часто — снижает качество.
 */
import { opt } from './env'
import { spare } from './tv'
import { stalled } from './route'
import { store, ahead } from './quick'

const STUCK  = 20       // столько секунд ждём, прежде чем подключаться заново
const WINDOW = 180000   // за это время считаем остановки

let watch, last = 0, still = 0, quiet = 0, place = 0
let stops = [], tries = [], told = false, counted = false

/** Ближайшее качество ниже текущего: { name, url } или null */
export function lower(quality, url){
    let list = []
    let now  = 0

    for(let name in quality || {}){
        let item = quality[name]
        let link = typeof item == 'string' ? item : item && !item.call ? item.url : ''
        let size = parseInt(name) || 0

        if(!link || !size) continue
        if(link == url) now = Math.max(now, size)

        list.push({ name: name, url: link, size: size })
    }

    // ниже 480 смотреть уже неприятно
    list = list.filter(q => q.size < now && q.size >= 480 && q.url != url).sort((a, b) => b.size - a.size)

    return list[0] || null
}

function video(){
    return Lampa.PlayerVideo.video()
}

function reset(){
    last = still = quiet = place = 0
    stops   = []
    tries   = []
    told    = counted = false
}

function say(text){
    Lampa.Noty.show(text, { time: 6000 })
}

/** Открыть ссылку в том же плеере и вернуться на то же место */
function reopen(name, url){
    let data = Lampa.Player.playdata()
    let back = place

    if(back > 5 && !data.iptv && data.timeline){
        data.timeline.time = back
    }

    Lampa.PlayerPanel.listener.send('quality', { name: name, url: url })

    if(data.iptv) return

    if(name && data.quality) Lampa.PlayerPanel.quality(data.quality, url)

    // место возвращаем сами: вопрос «продолжить просмотр?» здесь ни к чему
    if(data.timeline) data.timeline.continued = true

    let seek = () => {
        Lampa.PlayerVideo.listener.remove('loadeddata', seek)

        let v = video()

        if(v && back > 5 && Math.abs(v.currentTime - back) > 5) v.currentTime = back
    }

    Lampa.PlayerVideo.listener.follow('loadeddata', seek)
}

function rescue(){
    let data = Lampa.Player.playdata() || {}

    quiet = 15
    still = 0

    if(data.iptv){
        let channel = Lampa.PlayerIPTV.select() || {}
        let next    = spare(data.lg_url || channel.url)

        if(!next) return told ? null : (told = true, say('Канал сейчас не отвечает. Попробуйте другой'))

        data.lg_url = next

        return reopen('', next)
    }

    tries = tries.filter(t => Date.now() - t < 600000)

    if(typeof data.url != 'string' || Lampa.PlayerVideo.verifyTube && Lampa.PlayerVideo.verifyTube(data.url)) return

    if(tries.length >= 3 || !place){
        if(!told) say('Сервер с этим видео не отвечает. Вернитесь назад и выберите другой источник')

        told = true

        return
    }

    tries.push(Date.now())

    let less = tries.length > 1 ? lower(data.quality, data.url) : null

    say(less ? 'Видео зависло. Подключаюсь заново в ' + less.name : 'Видео зависло. Подключаюсь заново')

    reopen(less ? less.name : data.quality_switched || '', less ? less.url : data.url)
}

function often(){
    let data = Lampa.Player.playdata() || {}

    if(data.iptv) return

    let less = lower(data.quality, data.url)

    stops = []

    if(less){
        say('Видео не успевает загружаться. Переключаю на ' + less.name)

        quiet = 15

        reopen(less.name, less.url)
    }
    else if(!told){
        told = true

        if(ahead() >= 0 && ['player', 'player_panel'].indexOf(Lampa.Controller.enabled().name) >= 0) return store(true)

        say('Видео не успевает загружаться. Поставьте на паузу на пару минут или выберите качество ниже')
    }
}

function tick(){
    let v = video()

    if(!v || !Lampa.Player.opened() || document.hidden || !opt('guard')) return

    if(v.paused && place || v.ended){
        still = 0
        last  = v.currentTime

        return
    }

    if(v.currentTime != last){
        last    = v.currentTime
        still   = 0
        counted = false

        if(last > 1) place = last

        // видео пошло: следующая остановка — новая история
        if(quiet) quiet--

        return
    }

    if(quiet && quiet--) return

    still++

    if(still == 3 && place && !counted){
        counted = true

        stalled()

        stops = stops.filter(t => Date.now() - t < WINDOW)
        stops.push(Date.now())

        if(stops.length >= 3) return often()
    }

    if(still >= (place ? STUCK : 35)) rescue()
}

export function initGuard(){
    Lampa.Player.listener.follow('start', () => {
        reset()

        clearInterval(watch)

        watch = setInterval(tick, 1000)
    })

    Lampa.Player.listener.follow('destroy', () => clearInterval(watch))

    // после перемотки загрузка — обычное дело
    Lampa.PlayerVideo.listener.follow('rewind', () => {
        still = 0
        quiet = 8
    })

    Lampa.PlayerIPTV.listener.follow('play', () => {
        let data = Lampa.Player.playdata()

        if(data) delete data.lg_url

        reset()
    })

    Lampa.PlayerVideo.listener.follow('error', e => {
        let data = Lampa.Player.playdata() || {}

        if(!e.fatal || !opt('guard')) return

        // у источника есть свой запасной путь — не мешаем
        if(data.url_reserve || data.error) return

        if(data.iptv || place) setTimeout(() => {
            let v = video()

            if(Lampa.Player.opened() && Lampa.Player.playdata() === data && !(v && !v.paused && v.currentTime > last)) rescue()
        }, data.iptv ? 300 : 3000)
    })
}
