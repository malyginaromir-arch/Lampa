/*
 * Обложки и кадры, которые грузятся всегда, когда это вообще возможно.
 * Сервер картинок не ответил — та же картинка сразу берётся с другого встроенного в Lampa сервера.
 * Пока обложки нет, на карточке видно название, чтобы было понятно, что за фильм.
 */
import { esc } from './env'
import { servers } from './route'

const SLOW  = 7000              // сервер молчит дольше — пробуем следующий
const REST  = 30 * 60000        // столько не трогаем сервер, который не отвечал
const SHAPE = /\/t\/p\/([a-z0-9_]+\/[^?#]+)/

let down  = {}      // сервер → до какого времени его не трогаем
let miss  = {}      // сколько неудач подряд
let alive = {}      // когда сервер последний раз отдал картинку
let queue = []      // картинки, которых ждём
let clock

function host(src){
    let m = /^https?:\/\/(.+?)\/t\/p\//.exec(src || '')

    return m ? m[1] : ''
}

function address(name, src){
    let url = Lampa.Utils.protocol() + name + '/t/p/' + SHAPE.exec(src)[1]

    // серверу CUB нужен адрес почты для Premium, остальным он ни к чему
    let query = name.indexOf(Lampa.Manifest.cub_domain) >= 0 && /[?&](email=[^&#]+)/.exec(src)

    return query ? url + '?' + query[1] : url
}

function rests(name){
    return (down[name] || 0) > Date.now()
}

/** Следующий сервер, которого ещё не пробовали: сначала те, что недавно отвечали */
function next(tried){
    let list = servers().filter(name => tried.indexOf(name) < 0)
    let good = list.filter(name => !rests(name)).sort((a, b) => (alive[b] || 0) - (alive[a] || 0))

    return good[0] || list[0] || ''
}

function failed(name){
    if(!name) return

    miss[name] = (miss[name] || 0) + 1

    if(miss[name] < 3 || rests(name)) return

    down[name] = Date.now() + REST

    // если молчат все, дело не в серверах, а в интернете: начинаем заново
    if(servers().every(rests)){
        down = {}
        miss = {}
    }

    Lampa.Storage.set('lg_pic_down', down, true)
}

function worked(name){
    if(!name) return

    alive[name] = Date.now()
    miss[name]  = 0

    if(down[name]){
        delete down[name]

        Lampa.Storage.set('lg_pic_down', down, true)
    }
}

/** Та же картинка с другого сервера. false — серверы кончились */
function move(img){
    let src  = img.src
    let path = SHAPE.exec(src)

    if(!path) return false

    if(img.lg_path != path[1]){
        img.lg_path  = path[1]
        img.lg_tried = []
    }

    if(img.lg_tried.indexOf(host(src)) < 0) img.lg_tried.push(host(src))

    let name = next(img.lg_tried)

    if(!name) return false

    // при повторной попытке подпись доступа не нужна: не все серверы её отдают
    if(img.crossOrigin && img.lg_free) img.removeAttribute('crossorigin')

    img.src = address(name, src)

    await_(img)

    return true
}

function await_(img){
    queue = queue.filter(q => q.img !== img)

    queue.push({ img: img, src: img.src, time: Date.now() })

    if(!clock) clock = setInterval(watch, 1000)
}

function watch(){
    let now = Date.now()

    queue = queue.filter(q => q.img.src == q.src && !q.img.complete && (q.img.lg_free || document.body.contains(q.img)))

    queue.slice().forEach(q => {
        let name = host(q.src)
        let wait = now - q.time

        // сервер работает, просто очередь длинная — ждём дольше
        if(wait < SLOW || now - (alive[name] || 0) < 4000 && wait < SLOW * 2) return

        failed(name)

        if(!move(q.img)){
            queue = queue.filter(a => a !== q)

            if(q.img.lg_fail) q.img.lg_fail()
        }
    })

    if(!queue.length){
        clearInterval(clock)

        clock = 0
    }
}

/** Загрузить картинку вне страницы: done(img, src) или fail(), если не отдал ни один сервер */
export function pull(src, done, fail, sign){
    let img = new Image()
    let end = false

    let stop = call => {
        if(end) return

        end = true

        img.onload = img.onerror = null

        if(call) call(img, img.src)
    }

    if(sign) img.crossOrigin = 'anonymous'

    img.lg_free = true
    img.lg_fail = () => stop(fail)

    img.onload = () => {
        worked(host(img.src))

        stop(done)
    }

    img.onerror = () => {
        failed(host(img.src))

        if(!move(img)) stop(fail)
    }

    img.src = src

    await_(img)

    return () => {
        stop()

        img.src = ''
    }
}

/** Название на карточке, пока нет обложки */
function name(card){
    let view = card.querySelector('.card__view')
    let data = card.card_data

    if(!view || !data || card.lg_named) return

    let date = (data.release_date || data.first_air_date || '') + ''

    card.lg_named = true

    let box = document.createElement('div')

    box.className = 'lg-name'
    box.innerHTML = '<b>' + esc(data.title || data.name || '') + '</b>' + (date.length >= 4 && date.slice(0, 4) != '0000' ? '<span>' + esc(date.slice(0, 4)) + '</span>' : '')

    view.appendChild(box)

    card.classList.add('lg-bare')
}

export function initPictures(){
    let saved = Lampa.Storage.get('lg_pic_down', '{}')

    if(saved && typeof saved == 'object') for(let k in saved) if(saved[k] > Date.now() && saved[k] < Date.now() + REST) down[k] = saved[k]

    let original = Lampa.TMDB.image

    // сервер отдыхает — сразу даём адрес того, что работает
    Lampa.TMDB.image = function(url){
        let src  = original.apply(this, arguments)
        let name = host(src)

        if(!name || !rests(name)) return src

        let other = next([name])

        return other && !rests(other) ? address(other, src) : src
    }

    Lampa.TMDB.image.lg_original = original

    document.addEventListener('visible', e => {
        let card = e.target

        if(!card || !card.classList || !card.classList.contains('card')) return

        let img = card.querySelector('.card__img')

        if(!img) return

        name(card)

        // адрес карточка получит сразу после этого события
        setTimeout(() => {
            if(host(img.src) && !img.complete) await_(img)
        }, 0)
    }, true)

    document.addEventListener('load', e => {
        let img = e.target

        if(!img || img.tagName != 'IMG') return

        let from = host(img.src)

        if(from) worked(from)

        if(from || img.src.indexOf('img_') < 0){
            let card = img.classList.contains('card__img') && img.closest('.card')

            if(card) card.classList.remove('lg-bare')
        }
    }, true)

    document.addEventListener('error', e => {
        let img = e.target

        if(!img || img.tagName != 'IMG' || !host(img.src)) return

        failed(host(img.src))

        // Lampa о неудаче узнает, только когда перепробованы все серверы
        if(move(img)) e.stopImmediatePropagation()
    }, true)
}
