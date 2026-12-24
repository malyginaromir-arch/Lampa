/* Телевидение: открытый эфир каналов, сетка по странам, переключение пультом */
import { esc } from './env'
import LIST from './channels'
import icons from './icons'

let flat = []

LIST.forEach(group => group[1].forEach(row => {
    flat.push({ id: row[0], name: row[0], group: group[0], urls: row.slice(1), url: row[1], icons: [], pos: flat.length })
}))

function recent(){
    let list = Lampa.Storage.get('lg_tv', '[]')

    return (Array.isArray(list) ? list : []).map(name => flat.filter(c => c.name == name)[0]).filter(Boolean)
}

function remember(channel){
    let list = recent().map(c => c.name).filter(name => name != channel.name)

    Lampa.Storage.set('lg_tv', [channel.name].concat(list).slice(0, 5))
}

/* ——— Проверка: отвечает ли канал ——— */

const FRESH = 600000
let state   = {}        // адрес → { ok, time }. ok: 1 — отвечает, 0 — нет, -1 — отсюда не понять

/** Сайт канала может работать, но не пускать проверку: тогда не говорим ни да, ни нет */
function silent(url){
    if(!window.fetch) return Promise.resolve(-1)

    return new Promise(done => {
        setTimeout(() => done(0), 8000)

        fetch(url, { mode: 'no-cors', cache: 'no-store' }).then(() => done(-1), () => done(0))
    })
}

function probe(url){
    let known = state[url]

    if(known && Date.now() - known.time < FRESH) return Promise.resolve(known.ok)

    return new Promise(done => {
        let xhr = new XMLHttpRequest()

        xhr.open('GET', url, true)

        xhr.timeout = 8000
        xhr.onload  = () => done(xhr.status == 200 && /#EXTM3U|<MPD/.test(xhr.responseText) ? 1 : 0)
        xhr.ontimeout = () => done(0)
        xhr.onerror = () => silent(url).then(done)

        xhr.send()
    }).then(ok => {
        state[url] = { ok: ok, time: Date.now() }

        return ok
    })
}

function health(channel){
    let list = channel.urls.map(url => state[url] ? state[url].ok : null)

    if(list.indexOf(1) >= 0) return 1
    if(list.indexOf(null) >= 0) return null

    return list.indexOf(-1) >= 0 ? -1 : 0
}

/** Проверить все каналы, по несколько сразу, чтобы не занять всю линию */
function survey(done, stopped){
    let list = flat.slice()

    let next = () => {
        let channel = list.shift()

        if(!channel || stopped() || Lampa.Player.opened()) return

        let urls = channel.urls.slice()

        let step = () => {
            let url = urls.shift()

            if(!url) return done(channel), next()

            probe(url).then(ok => {
                if(ok == 1) urls = []

                step()
            })
        }

        step()
    }

    for(let i = 0; i < 4; i++) next()
}

/* ——— Включение канала: пробуем все адреса и оба способа, пока не заработает ——— */

let session = null

function works(){
    let saved = Lampa.Storage.get('lg_tv_ok', '{}')

    return saved && typeof saved == 'object' ? saved : {}
}

function ways(channel){
    let field   = Lampa.Storage.field('player')
    let builtin = (Lampa.Platform.is('tizen') && field == 'tizen') || (Lampa.Platform.is('orsay') && field == 'orsay')
    let own     = window.Hls && window.Hls.isSupported() && !builtin
    let system  = builtin || Boolean(document.createElement('video').canPlayType('application/vnd.apple.mpegurl'))
    let list    = []

    channel.urls.forEach(url => {
        if(/\.mpd/.test(url)) return list.push({ url: url, type: 'dash' })

        // проверка уже показала, что адрес молчит: одной попытки хватит
        if(state[url] && state[url].ok === 0) return list.push({ url: url, type: system ? 'native' : 'hlsjs' })

        // сайт отвечает, но браузеру читать не даёт: сработает только проигрыватель телевизора
        if(system && state[url] && state[url].ok === -1) return list.push({ url: url, type: 'native' })

        if(own)            list.push({ url: url, type: 'hlsjs' })
        if(system || !own) list.push({ url: url, type: 'native' })
    })

    let good = works()[channel.name]
    let rank = way => (good && good.url == way.url && good.type == way.type ? 0 : 10) + (state[way.url] && state[way.url].ok === 0 ? 5 : 0)

    // на старых браузерах сортировка сама порядок не сохраняет
    return list.map((way, i) => ({ way: way, i: i })).sort((a, b) => rank(a.way) - rank(b.way) || a.i - b.i).map(a => a.way)
}

function wait(){
    let me    = session
    let start = Date.now()
    let way   = me.list[me.step]
    let known = state[way.url] ? state[way.url].ok : null
    let limit = known === 0 ? 6000 : known === 1 ? 14000 : 9000
    let first = -1

    clearInterval(me.timer)

    me.timer = setInterval(() => {
        if(me !== session || !Lampa.Player.opened()) return clearInterval(me.timer)

        let video = Lampa.PlayerVideo.video()
        let place = video ? video.currentTime : 0
        let ready = video && (video.readyState === undefined || video.readyState > 2)

        if(ready && first >= 0 && place > first){
            clearInterval(me.timer)

            me.live = true

            let good = works()

            good[me.channel.name] = me.list[me.step]

            return Lampa.Storage.set('lg_tv_ok', good)
        }

        if(ready && first < 0) first = place

        if(Date.now() - start > limit) next()
    }, 500)
}

/** Адрес не сработал — следующий */
function next(){
    let me = session

    if(!me || me.live) return

    clearInterval(me.timer)

    let last = me.list[me.step]

    me.step++

    // адрес молчит совсем: второй способ для него ничего не даст
    while(last && me.list[me.step] && me.list[me.step].url == last.url && state[last.url] && state[last.url].ok === 0) me.step++

    let way = me.list[me.step]

    if(!way) return over()

    if(!me.told) Lampa.Noty.show('Канал не ответил сразу, пробую по-другому', { time: 4000 })

    me.told = true

    me.data.hls_type = way.type

    Lampa.PlayerPanel.listener.send('quality', { name: '', url: way.url })

    if(way.type == 'native') plain(way.url)

    wait()
}

/** Встроенный проигрыватель телевизора: без пометки, из-за которой он отказывает части каналов */
function plain(url){
    let video = Lampa.PlayerVideo.video()

    if(!video || !video.hasAttribute || !video.hasAttribute('crossorigin')) return

    // прерванная загрузка пришлёт ошибку, она не считается
    if(session) session.calm = Date.now() + 400

    video.removeAttribute('crossorigin')

    video.src = url

    video.load()

    let promise = video.play()

    if(promise && promise.catch) promise.catch(() => {})
}

function over(){
    let me = session

    session = null

    me.channel.urls.forEach(url => { state[url] = { ok: 0, time: Date.now() } })

    // открыли из списка — возвращаем в список, а не оставляем у вечной загрузки
    if(me.first && Lampa.Player.opened()){
        Lampa.Player.close()
        Lampa.Noty.show('«' + me.channel.name + '» сейчас не отвечает. Попробуйте другой канал', { time: 7000 })
    }
    else Lampa.Noty.show('«' + me.channel.name + '» не отвечает. Листайте дальше: вверх и вниз', { time: 7000 })

    marks.forEach(fn => fn(me.channel))
}

let marks = []

/** Эфир шёл и остановился: подключаемся заново */
export function retune(){
    if(!session || !session.live) return

    session.live = false
    session.step = -1
    session.list = ways(session.channel)

    next()
}

function play(channel){
    let count = 0

    let data = {
        title: channel.name,
        url: channel.urls[0],
        position: channel.pos,
        total: flat.length,
        onGetChannel: pos => {
            let c = flat[pos]

            setTimeout(() => Lampa.PlayerIPTV.programReady({ channel: c, position: 0, total: 0 }), 0)

            return c
        },
        onPlay: c => {
            remember(c)

            if(session) clearInterval(session.timer)

            session = { data: data, channel: c, list: ways(c), step: 0, first: !count++, live: false }

            c.url         = session.list[0].url
            data.hls_type = session.list[0].type

            // проверка узнаёт о неподходящем адресе раньше, чем сдаётся проигрыватель
            let me = session

            c.urls.forEach(url => probe(url).then(ok => {
                let way = me.list[me.step]

                if(me !== session || me.live || ok == 1 || !way || way.url != url) return
                if(ok == -1 && way.type == 'native') return
                if(!Lampa.Player.opened() || (Lampa.PlayerVideo.video() || {}).readyState > 2) return

                next()
            }))

            // Lampa включит адрес сразу после этого
            setTimeout(() => {
                if(!session || session.channel !== c || !Lampa.Player.opened()) return

                if(data.hls_type == 'native') plain(c.url)

                wait()
            }, 50)
        },
        onGetProgram: (c, pos, box) => $(box).empty().append('<div class="player-panel-iptv-item__prog-load">Прямой эфир. Каналы: вверх и вниз</div>')
    }

    Lampa.Player.iptv(data)
}

function Component(){
    let scroll = new Lampa.Scroll({ mask: true, over: true })
    let html   = $('<div class="lg-tv"></div>')
    let last   = null
    let gone   = false
    let cells  = []

    // словами, а не цветом: огонёк без подписи никому ничего не говорит
    let mark = channel => cells.forEach(cell => {
        if(cell.channel !== channel) return

        let ok = health(channel)

        cell.item.toggleClass('lg-tv__item--off', ok === 0).find('span').text(ok === 1 ? 'В эфире' : ok === 0 ? 'Не отвечает' : '')
    })

    let section = (title, list) => {
        if(!list.length) return

        let box = $('<div class="lg-tv__group"><div class="lg-tv__title">' + title + '</div><div class="lg-tv__grid"></div></div>')

        list.forEach(channel => {
            let item = $('<div class="lg-tv__item selector"><div><b>' + esc(channel.name) + '</b><span></span></div></div>')

            cells.push({ channel: channel, item: item })

            item.on('hover:focus', () => {
                last = item[0]

                scroll.update(item, true)
            })

            item.on('hover:enter', () => play(channel))

            box.find('.lg-tv__grid').append(item)
        })

        scroll.append(box)
    }

    let fill = () => {
        scroll.clear()

        cells = []

        section('Недавние', recent())

        LIST.forEach(group => section(group[0], flat.filter(c => c.group == group[0])))

        scroll.append($('<div class="lg-tv__note">Это прямой эфир с сайтов самих каналов. Часть каналов показывает только в своей стране, у таких написано «Не отвечает».</div>'))
    }

    this.create = () => {
        scroll.minus()

        fill()

        html.append(scroll.render())

        flat.forEach(mark)

        marks.push(mark)

        survey(mark, () => gone)

        this.activity.loader(false)

        return this.render()
    }

    this.start = () => {
        if(Lampa.Activity.active().activity !== this.activity) return

        Lampa.Controller.add('content', {
            toggle: () => {
                Lampa.Controller.collectionSet(scroll.render())
                Lampa.Controller.collectionFocus(last || false, scroll.render())
            },
            left: () => Navigator.canmove('left') ? Navigator.move('left') : Lampa.Controller.toggle('menu'),
            right: () => Navigator.move('right'),
            up: () => Navigator.canmove('up') ? Navigator.move('up') : Lampa.Controller.toggle('head'),
            down: () => Navigator.canmove('down') && Navigator.move('down'),
            back: () => Lampa.Activity.backward()
        })

        Lampa.Controller.toggle('content')
    }

    this.pause   = () => {}
    this.stop    = () => {}
    this.render  = () => html
    this.destroy = () => {
        gone  = true
        marks = marks.filter(fn => fn !== mark)

        scroll.destroy()
        html.remove()
    }
}

export function initTv(){
    Lampa.PlayerVideo.listener.follow('error', e => {
        let me = session

        if(!e.fatal || !me || me.live) return

        let step = me.step
        let echo = (me.calm || 0) > Date.now()

        setTimeout(() => {
            if(me !== session || me.live || me.step != step) return

            // ошибка от прерванной загрузки: верим, только если и новая не пошла
            if(echo && !(Lampa.PlayerVideo.video() || {}).error) return

            next()
        }, 400)
    })

    Lampa.Player.listener.follow('destroy', () => {
        if(session) clearInterval(session.timer)

        session = null
    })

    Lampa.Component.add('lg_tv', Component)

    let button = Lampa.Menu.addButton(icons.tv, 'Телевидение', () => Lampa.Activity.push({ url: '', title: 'Телевидение', component: 'lg_tv', page: 1 }))

    button.attr('data-action', 'lg_tv')
}
