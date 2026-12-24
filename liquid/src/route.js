/*
 * Связь: проверяет, откуда быстрее идут каталог и постеры, и выбирает лучший путь.
 * Свои серверы не добавляет — выбирает из тех, что уже встроены в Lampa (прямой адрес TMDB и её запасные).
 */
import { opt, esc, weak as weakTv } from './env'
import { icon } from './ui'

const POSTER  = '/t/p/w500/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg'
const TIMEOUT = 9000
const FRESH   = 6 * 3600000

let state   = null      // последняя проверка
let running = null
let modal   = false
let subs    = []
let weak    = 0         // сколько проверок подряд были плохими
let stalls  = []        // когда зависало видео

export function onRoute(fn){
    subs.push(fn)
}

/** Сколько миллисекунд грузится постер; 0 — не загрузился */
function poster(host){
    return new Promise(done => {
        let img   = new Image()
        let start = Date.now()
        let stop  = setTimeout(() => finish(0), TIMEOUT)

        let finish = ms => {
            clearTimeout(stop)

            img.onload = img.onerror = null

            done(ms)
        }

        img.onload  = () => finish(Math.max(1, Date.now() - start))
        img.onerror = () => finish(0)
        // файл целиком, а не кусочек: при замедлении маленькие ответы проходят, а большие зависают
        img.src     = 'https://' + host + POSTER + '?lg=' + start
    })
}

function ajax(params){
    return new Promise(done => {
        let start = Date.now()

        params.timeout = TIMEOUT
        params.success = r => done(params.good && !params.good(r) ? 0 : Math.max(1, Date.now() - start))
        params.error   = () => done(0)

        $.ajax(params)
    })
}

function catalog(base){
    return ajax({ url: 'https://' + base + '/3/movie/157336?api_key=' + Lampa.TMDB.key(), dataType: 'json', good: r => Boolean(r && r.id) })
}

function cub(){
    let word = 'lg' + Math.random()

    return ajax({ url: 'https://' + Lampa.Manifest.cub_domain + '/api/checker', type: 'POST', data: { data: word }, dataType: 'text', good: r => r == word })
}

function youtube(){
    if(!window.fetch) return Promise.resolve(-1)

    return new Promise(done => {
        let start = Date.now()

        setTimeout(() => done(0), TIMEOUT)

        fetch('https://www.youtube.com/generate_204?lg=' + start, { mode: 'no-cors', cache: 'no-store' })
            .then(() => done(Math.max(1, Date.now() - start)), () => done(0))
    })
}

/** Быстрая проверка только того пути, который включён */
function pulse(){
    let now = current()

    return Promise.all([
        catalog(now.proxy ? 'apitmdb.' + Lampa.Manifest.cub_domain : 'api.themoviedb.org'),
        poster(now.proxy ? now.host : 'image.tmdb.org')
    ]).then(a => rate({ catalog: a[0], poster: a[1] }))
}

/** Все серверы картинок, которые знает Lampa. Первый — выбранный сейчас */
export function servers(){
    let now  = current()
    let list = ['image.tmdb.org'].concat(mirrors())
    let main = now.proxy ? now.host : list[0]

    return [main].concat(list.filter(name => name != main))
}

function mirrors(){
    let list = ['imagetmdb.com', 'nl.imagetmdb.com', 'de.imagetmdb.com', 'pl.imagetmdb.com', 'lampa.byskaz.ru/tmdb/img']

    if(Lampa.Account.hasPremium()) list.unshift('imagetmdb.' + Lampa.Manifest.cub_domain)

    return list
}

function proxied(){
    let on = Lampa.Storage.field('proxy_tmdb')

    return on === true || on === 'true'
}

/** Запасные серверы Lampa подключает не во всех странах. Без них выбирать не из чего */
function switchable(){
    let was = proxied()

    Lampa.Storage.set('proxy_tmdb', true, true)

    let out = (Lampa.TMDB.image.lg_original || Lampa.TMDB.image)('t/p/w92/a.jpg').indexOf('//image.tmdb.org') < 0

    Lampa.Storage.set('proxy_tmdb', was, true)

    return out
}

/** Чистая функция выбора: что включить по результатам замеров. null — оставить как есть */
export function choose(now, r){
    let best = null

    r.mirrors.forEach(m => { if(m.ms && (!best || m.ms < best.ms)) best = m })

    let direct = r.apiDirect && r.imgDirect ? { proxy: false, ms: r.imgDirect } : null
    let relay  = r.apiProxy && best ? { proxy: true, host: best.host, ms: best.ms } : null
    let top    = !direct ? relay : !relay ? direct : (relay.ms < direct.ms ? relay : direct)

    if(!top) return null

    let current = 0

    if(!now.proxy) current = direct ? direct.ms : 0
    else if(r.apiProxy) r.mirrors.forEach(m => { if(m.host == now.host) current = m.ms })

    if(top.proxy == now.proxy && (!top.proxy || top.host == now.host)) return null

    // мелкая разница — случайность, туда-сюда не прыгаем
    if(current && (current - top.ms < 400 || current < top.ms * 1.6)) return null

    return { proxy: top.proxy, host: top.host, ms: top.ms, before: current }
}

function measure(){
    let list = mirrors()

    return Promise.all([
        catalog('api.themoviedb.org'),
        catalog('apitmdb.' + Lampa.Manifest.cub_domain),
        poster('image.tmdb.org'),
        Promise.all(list.map(poster)),
        cub(),
        modal ? youtube() : 0
    ]).then(a => ({
        apiDirect: a[0], apiProxy: a[1], imgDirect: a[2],
        mirrors: list.map((host, i) => ({ host: host, ms: a[3][i] })),
        cub: a[4], youtube: a[5], time: Date.now()
    }))
}

function current(){
    return { proxy: proxied(), host: (Lampa.Storage.get('tmdb_img_mirror', '') + '').replace(/\/$/, '') || mirrors()[0] }
}

function apply(r){
    let able = switchable()
    let pick = able && opt('route') ? choose(current(), r) : null

    if(pick){
        let broken = proxied() ? !r.apiProxy : !r.apiDirect

        Lampa.Storage.set('proxy_tmdb', pick.proxy)

        if(pick.proxy) Lampa.Storage.set('tmdb_img_mirror', pick.host + '/')

        r.changed = pick

        // каталог не открывался — показываем его заново уже по рабочему пути
        if(broken && !modal && !Lampa.Player.opened() && Lampa.Activity.refresh) Lampa.Activity.refresh()
    }

    let now = current()

    r.proxy   = now.proxy = able && now.proxy
    r.host    = now.proxy ? now.host : 'image.tmdb.org'
    r.catalog = now.proxy ? r.apiProxy : r.apiDirect
    r.poster  = now.proxy ? (r.mirrors.filter(m => m.host == now.host)[0] || { ms: 0 }).ms : r.imgDirect

    // на медленной линии большие кадры берём полегче
    Lampa.Storage.set('lg_line', r.poster > 2500 ? 'slow' : 'fast')
}

export function check(){
    if(running) return running

    let end = r => {
        running = null

        if(r){
            apply(r)

            state = r
            weak  = rate(r) ? weak + 1 : 0
        }

        draw()

        return state
    }

    running = measure().then(end, () => end(null))

    subs.forEach(fn => fn())

    return running
}

/** Плеер сообщает: видео остановилось и ждёт загрузку */
export function stalled(){
    stalls.push(Date.now())

    if(level()) draw()
}

/** 0 — всё хорошо, 1 — медленно, 2 — почти ничего не работает */
export function rate(r){
    if(!r) return 0
    if(!r.catalog || !r.poster) return 2

    return r.poster > 2500 || r.catalog > 3500 ? 1 : 0
}

function level(){
    stalls = stalls.filter(t => Date.now() - t < 1800000)

    let net = weak > 1 ? rate(state) : 0

    return net || (stalls.length > 2 ? 1 : 0)
}

function flagInner(){
    let l = level()

    if(!l) return ''

    return icon('net') + (l == 2 ? 'Связи почти нет, сейчас лучше не начинать' : rate(state) && weak > 1 ? 'Связь слабая, загрузка будет долгой' : 'Видео зависало, загрузка может быть долгой')
}

/** Метка о плохой связи: пустая, пока всё хорошо */
export function flag(){
    return '<span class="lg-flag' + (level() == 2 ? ' lg-flag--bad' : '') + '">' + flagInner() + '</span>'
}

function draw(){
    let list = document.querySelectorAll('.lg-flag')

    for(let i = 0; i < list.length; i++){
        list[i].innerHTML = flagInner()
        list[i].classList.toggle('lg-flag--bad', level() == 2)
    }

    subs.forEach(fn => fn())
}

export function routeText(){
    if(running) return 'Проверяю'
    if(!state)  return 'Проверить'

    return ['Всё работает', 'Медленно', 'Почти нет связи'][Math.max(level(), rate(state))]
}

export function frameSize(){
    return weakTv() || Lampa.Storage.get('lg_line', 'fast') == 'slow' ? 'w780' : 'w1280'
}

function speed(ms){
    if(ms < 0) return 'не проверить на этом телевизоре'

    return ms ? Math.max(0.1, ms / 1000).toFixed(1).replace('.', ',') + ' с' : 'не отвечает'
}

function row(name, note, ms){
    return `<div class="lg-net__row"><i class="lg-dot${ms > 0 ? ' lg-dot--on' : ''}"></i>
        <div><b>${name}</b>${note ? '<span>' + esc(note) + '</span>' : ''}</div><em>${speed(ms)}</em></div>`
}

function table(r){
    if(!r) return '<div class="lg-net__wait">Проверяю серверы, это до 10 секунд</div>'

    let note = r.changed ? 'Переключил постеры на самый быстрый сервер' + (r.changed.before ? ': было ' + speed(r.changed.before) + ', стало ' + speed(r.changed.ms) : '')
        : !r.catalog || !r.poster ? 'Рабочий путь к каталогу не найден. Попробуйте позже или другую сеть'
        : 'Самый быстрый путь уже выбран'

    return row('Каталог фильмов', r.proxy ? 'через сервер Lampa' : 'напрямую', r.catalog) +
        row('Постеры', r.host, r.poster) +
        row('CUB', 'подписка, закладки, уведомления', r.cub) +
        row('YouTube', 'только доступ к сайту, не скорость видео', r.youtube) +
        '<div class="lg-net__note">' + note + '</div>'
}

export function showRoute(){
    let back = Lampa.Controller.enabled().name
    let box  = $('<div class="lg-net"></div>')

    let show = html => {
        box.html(html)

        Lampa.Layer.update(box.parents('.modal')[0])
    }

    let run = () => {
        show(table(null))

        check().then(r => { if(modal && r) show(table(r)) })
    }

    let close = () => {
        modal = false

        Lampa.Modal.close()
        Lampa.Controller.toggle(back)
    }

    modal = true
    box.html(table(null))

    Lampa.Modal.open({
        title: 'Связь',
        html: box,
        size: 'medium',
        onBack: close,
        buttons: [
            { name: 'Закрыть', onSelect: close },
            { name: 'Проверить ещё раз', onSelect: run }
        ]
    })

    box.parents('.modal').addClass('lg-modal-net')

    run()
}

export function initRoute(){
    let busy = () => Lampa.Player.opened() || modal || running || document.hidden

    let full = () => check().then(r => {
        if(!r) return

        // всё лежит — скорее всего, нет интернета; при следующем запуске проверим снова
        if(r.catalog) Lampa.Storage.set('lg_route_time', Date.now() + '')

        if(r.changed && !modal) Lampa.Noty.show('Включил более быстрый сервер для каталога и постеров')

        // одна плохая проверка ещё ничего не значит
        if(rate(r) && weak == 1) setTimeout(() => busy() || full(), 15000)
    })

    let quiet = () => {
        if(!opt('route') || busy()) return

        let last = parseInt(Lampa.Storage.get('lg_route_time', '0')) || 0

        if(Date.now() - last > FRESH || last > Date.now() || weak) return full()

        pulse().then(l => {
            if(l && !busy()) full()
        })
    }

    setTimeout(quiet, 9000)
    setInterval(quiet, 600000)
}
