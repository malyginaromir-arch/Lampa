/*
 * «Продолжить»: одна кнопка — та же серия с того же места.
 * Запоминаем, что и откуда запускали. Свежую ссылку включаем сразу, а если она устарела,
 * сами открываем тот же источник и нажимаем на ту же серию.
 */
import { esc, human, dom, timer as stamp } from './env'
import { kind } from './details'
import { progress, unfinished } from './resume'
import { icon } from './ui'

const KEY   = 'lg_go'
const LIMIT = 14
const FRESH = 3 * 3600000      // дольше ссылки онлайн-источников обычно не живут

let current = null             // запись о том, что сейчас играет
let launch  = null             // идёт запуск по кнопке «Продолжить»
let search  = null

function read(){
    let list = Lampa.Storage.get(KEY, '[]')

    return Array.isArray(list) ? list.filter(r => r && r.card && r.card.id) : []
}

function write(list){
    // место в памяти телевизора кончается незаметно: не влезло — оставляем самое свежее
    for(let size = LIMIT; size > 1; size = Math.floor(size / 2)){
        try{
            localStorage.setItem(KEY + '_try', JSON.stringify(list.slice(0, size)))
            localStorage.removeItem(KEY + '_try')

            return Lampa.Storage.set(KEY, list.slice(0, size))
        }
        catch(e){}
    }
}

function slim(card){
    let out = {}

    ;['id', 'title', 'name', 'original_title', 'original_name', 'poster_path', 'backdrop_path', 'release_date', 'first_air_date',
        'vote_average', 'number_of_seasons', 'source', 'original_language', 'genre_ids', 'imdb_id', 'kinopoisk_id'].forEach(k => {
        if(card[k] !== undefined && card[k] !== null) out[k] = card[k]
    })

    return out
}

/** Откуда запустили: страница источника со всем, что ей нужно, чтобы открыться снова */
function origin(){
    let object = Lampa.Activity.active()

    if(!object || ['main', 'category', 'category_full', 'lg_tv'].indexOf(object.component) >= 0) return null

    try{
        let saved = JSON.parse(JSON.stringify(Lampa.Activity.extractObject(object), (k, v) => /^lg_/.test(k) ? undefined : v))
        let movie = saved.movie

        // длинные списки источникам не нужны, а место занимают
        if(movie) ['production_companies', 'production_countries', 'spoken_languages', 'images', 'credits', 'videos', 'similar', 'recommendations', 'keywords', 'overview', 'tagline', 'created_by', 'networks'].forEach(k => { delete movie[k] })

        return JSON.stringify(saved).length < 20000 ? saved : null
    }
    catch(e){
        return null
    }
}

/** Номер серии по отпечатку места просмотра: не все источники его сообщают */
function guess(card, hash){
    let name = card.original_name || card.original_title

    if(!name || !hash) return null

    for(let s = 1; s <= 40; s++){
        for(let e = 1; e <= 80; e++){
            if(Lampa.Utils.hash([s, s > 10 ? ':' : '', e, name].join('')) == hash) return { season: s, episode: e }
        }
    }

    return null
}

function label(elem){
    return elem ? (elem.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70) : ''
}

function item(data){
    return {
        title: Lampa.Utils.clearHtmlTags ? Lampa.Utils.clearHtmlTags(data.title || '') : data.title || '',
        url: typeof data.url == 'string' ? data.url : '',
        hash: data.timeline ? data.timeline.hash + '' : '',
        season: parseInt(data.season) || 0,
        episode: parseInt(data.episode) || 0
    }
}

function remember(data){
    let active = Lampa.Activity.active() || {}
    let card   = data.card || data.movie || active.movie || active.card

    current = null

    if(!card || !card.id || data.iptv || data.tv || !data.timeline || !data.timeline.hash) return

    let list = read()
    let old  = list.filter(r => r.card.id == card.id && r.kind == kind(card))[0]
    let next = item(data)

    next.card  = slim(card)
    next.kind  = kind(card)
    next.at    = Date.now()
    next.torrent = data.torrent_hash || ''
    next.quality = quality(data.quality)
    next.list  = old ? old.list : []

    if(next.kind == 'tv' && !next.episode){
        let found = guess(card, next.hash)

        if(found) next.season = found.season, next.episode = found.episode
    }

    // запустили сами по кнопке — место, откуда смотрели, остаётся прежним
    if(launch && old) next.from = old.from, next.label = old.label
    else{
        next.from  = origin() || (old && old.from) || null
        next.label = label(document.querySelector('.activity--active .focus'))
    }

    current = next

    write([next].concat(list.filter(r => r !== old)))
}

function quality(list){
    let out = {}
    let any = false

    for(let name in list || {}) if(typeof list[name] == 'string') out[name] = list[name], any = true

    return any ? out : null
}

/** Список серий приходит чуть позже самого видео */
function series(e){
    if(!current || !e.playlist || e.playlist.length < 2) return

    let all = e.playlist.map(item)
    let pos = 0

    all.forEach((a, i) => { if(a.hash == current.hash) pos = i })

    current.list = all.slice(Math.max(0, pos - 2), pos + 30)

    write([current].concat(read().filter(r => !(r.card.id == current.card.id && r.kind == current.kind))))
}

function road(record){
    let view = record.hash && Lampa.Timeline.view(record.hash)

    return view && view.percent ? view : null
}

/** Место просмотра с привязкой к серии, чтобы его видели и страница фильма, и другие устройства */
function place(card, item){
    if(!item.hash) return undefined

    let meta = null

    try{
        if(Lampa.Timeline.link) meta = item.episode ? Lampa.Timeline.link(card, item.season, item.episode) : kind(card) == 'movie' ? Lampa.Timeline.link(card) : null
    }
    catch(e){}

    return meta ? Lampa.Timeline.view(item.hash, meta) : Lampa.Timeline.view(item.hash)
}

function following(record){
    let list = record.list || []

    for(let i = 0; i < list.length; i++) if(list[i].hash == record.hash) return list[i + 1] || null

    return null
}

/** Что включать: { record, item, time, percent, text, next } или null, если досмотрено */
export function plan(record){
    let view = road(record)
    let done = view && view.percent >= 90
    let item = record

    if(done){
        if(record.kind != 'tv') return null

        item = following(record)

        if(!item) return null

        view = item.hash ? Lampa.Timeline.view(item.hash) : null

        if(!item.episode){
            let found = guess(record.card, item.hash)

            if(found) item.season = found.season, item.episode = found.episode
        }
    }

    if(!done && (!view || view.percent < 1) && record.kind != 'tv') return null

    let left = view && view.duration > view.time && view.percent < 90 && view.time > 60 ? view.duration - view.time : 0
    let part = item.episode ? (item.season ? item.season + ' сезон, ' : '') + item.episode + ' серия' : ''

    return {
        record: record, item: item, next: done, part: part, left: left,
        percent: view && !(done && view.percent >= 90) ? view.percent || 0 : 0,
        text: [part, left ? 'осталось ' + human(left) : done ? 'следующая' : ''].filter(Boolean).join(', ')
    }
}

export function planFor(card){
    if(!card) return null

    let record = read().filter(r => r.card.id == card.id && r.kind == kind(card))[0]

    return record ? plan(record) : null
}

export function lastPlan(){
    let list = read()

    for(let i = 0; i < list.length; i++){
        let p = plan(list[i])

        if(p) return p
    }

    return null
}

/** Все, что не досмотрено: сначала то, что умеем включить сразу, затем остальное из истории */
export function plans(){
    let out  = read().map(plan).filter(Boolean)
    let have = {}

    read().forEach(r => { have[r.kind + r.card.id] = true })

    ;(Lampa.Favorite.get({ type: 'history' }) || []).forEach(card => {
        if(have[kind(card) + card.id]) return

        let last = progress(card)

        if(!unfinished(last)) return

        out.push({ card: card, percent: last.percent, text: [last.episode ? last.season + ' сезон, ' + last.episode + ' серия' : '', 'осталось ' + human(last.duration - last.time)].filter(Boolean).join(', ') })
    })

    return out.slice(0, 19)
}

function film(card){
    Lampa.Activity.push({ url: '', component: 'full', id: card.id, method: kind(card), card: card, source: card.source || 'tmdb' })
}

/** Включить с того же места */
export function go(p){
    if(!p) return
    if(!p.record) return film(p.card)

    let record = p.record
    let item   = p.item
    let fresh  = Date.now() - record.at < FRESH

    if(item.url && (fresh || record.torrent || !record.from)) return direct(p)

    source(p)
}

function direct(p){
    let record = p.record
    let item   = p.item
    let view   = place(record.card, item)
    let list   = (record.list || []).filter(a => a.url).map(a => {
        return { title: a.title, url: a.url, season: a.season, episode: a.episode, timeline: place(record.card, a), torrent_hash: record.torrent || undefined, card: record.card }
    })

    let data = { title: item.title || record.card.title || record.card.name, url: item.url, card: record.card, timeline: view }

    if(item === record && record.quality) data.quality = JSON.parse(JSON.stringify(record.quality))
    if(record.torrent) data.torrent_hash = record.torrent
    if(item.season)    data.season  = item.season
    if(item.episode)   data.episode = item.episode

    let back = Lampa.Controller.enabled().name

    launch = { plan: p, time: view && view.percent < 90 ? view.time || 0 : 0, percent: view && view.percent < 90 ? view.percent || 0 : 0, data: data }

    // ссылка могла умереть: ждём недолго и идём за новой. Торрент раскачивается дольше
    if(!record.torrent) launch.timer = setTimeout(expired, 15000)

    Lampa.Player.play(data)
    Lampa.Player.callback(() => Lampa.Controller.toggle(back && back != 'lg_control' && back != 'select' ? back : 'content'))

    if(list.length > 1) Lampa.Player.playlist(list)
}

function expired(){
    if(!launch) return

    let p = launch.plan

    forget()

    if(!Lampa.Player.opened()) return

    Lampa.Player.close()

    setTimeout(() => source(p), 400)
}

function forget(){
    if(launch) clearTimeout(launch.timer)

    launch = null
}

/** Открыть тот же источник и самому нажать на нужную серию */
function source(p){
    let from   = p.record.from
    let active = Lampa.Activity.active() || {}

    if(!from || !Lampa.Component.get(from.component)) return film(p.record.card)

    if(from.component == 'full'){
        film(p.record.card)

        return Lampa.Noty.show('Нажмите «Смотреть»: прежняя ссылка уже не работает')
    }

    if(!(active.component == from.component && active.movie && from.movie && active.movie.id == from.movie.id)) Lampa.Activity.push(JSON.parse(JSON.stringify(from)))

    if(!p.item.hash) return

    stopSearch()

    let tries = 0
    let box   = dom('<div class="lg-finding">' + icon('play') + '<span>Ищу ' + (p.part ? esc(p.part) : 'видео') + ' и включаю…</span></div>')

    document.body.appendChild(box)

    search = { box: box, timer: setInterval(() => {
        let all = document.querySelectorAll('.activity--active [data-hash="' + p.item.hash + '"]')
        let hit = []

        for(let i = 0; i < all.length; i++){
            let button = all[i].closest('.selector')

            if(button && hit.indexOf(button) < 0) hit.push(button)
        }

        // у фильма одинаковых строк бывает несколько: берём ту, с которой смотрели
        let same = hit.length > 1 ? hit.filter(b => label(b) == p.record.label) : hit

        if(same.length || hit.length && p.record.kind == 'tv'){
            stopSearch()

            return Lampa.Utils.trigger(same[0] || hit[0], 'hover:enter')
        }

        if(++tries > 60 || hit.length > 1) stopSearch()
    }, 500) }
}

function stopSearch(){
    if(!search) return

    clearInterval(search.timer)

    if(search.box.parentNode) search.box.parentNode.removeChild(search.box)

    search = null
}

/** Карточка в ряду: кадр, полоска и подпись, где остановились */
function wide(p){
    let card = JSON.parse(JSON.stringify(p.record ? p.record.card : p.card))

    card.overview = p.text ? p.text.charAt(0).toUpperCase() + p.text.slice(1) : 'Включить с того же места'
    card.lg_go    = p.percent || 0

    card.params = {
        style: { name: card.backdrop_path ? 'wide' : 'default' },
        emit: { onlyEnter: () => go(p.record ? planFor(card) || p : p) }
    }

    return card
}

/** Ряды добавляются до запуска Lampa, чтобы попасть на первый же экран */
export function goRow(){
    let rows = Lampa.ContentRows

    if(!rows || !rows.add) return

    rows.add({
        name: 'lg_resume',
        title: 'Продолжить просмотр',
        index: 0,
        screen: ['main'],
        call: () => {
            let list = plans()

            if(!list.length) return

            return done => done({ results: list.map(wide), title: 'Продолжить просмотр' })
        }
    })

    // у Lampa есть ряд с таким же названием: оставляем его, но называем иначе и убираем повторы
    let native = rows.call

    if(typeof native != 'function') return

    rows.call = function(screen, params, calls){
        let out = native.apply(this, arguments)

        try{
            if(screen == 'main' && calls) calls.forEach((call, i) => {
                if(!call || call.row_name != 'continue_watch' || typeof call != 'function' || call.lg) return

                let mine = done => call(data => {
                    if(data && data.results){
                        let have = {}

                        plans().forEach(p => { have[(p.record ? p.record.card : p.card).id] = true })

                        data.results = data.results.filter(c => !have[c.id])
                        data.title   = 'Ваши сериалы'
                    }

                    done(data)
                })

                for(let k in call) mine[k] = call[k]

                mine.lg  = true
                calls[i] = mine
            })
        }
        catch(e){}

        return out
    }
}

/** Полоска просмотра поверх кадра */
function bars(root){
    let cards = root.querySelectorAll ? root.querySelectorAll('.card--wide') : []

    for(let i = 0; i < cards.length; i++) bar(cards[i])

    if(root.classList && root.classList.contains('card--wide')) bar(root)
}

function bar(elem){
    let data = elem.card_data

    if(!data || data.lg_go === undefined || elem.querySelector('.lg-go__bar')) return

    elem.classList.add('lg-go')
    elem.querySelector('.card__view').appendChild(dom('<div class="lg-go__play">' + icon('go') + '</div>'))
    elem.querySelector('.card__view').appendChild(dom('<div class="lg-go__bar' + (data.lg_go ? '' : ' hide') + '"><div style="width:' + data.lg_go + '%"></div></div>'))
}

/** После просмотра подписи в ряду должны быть свежими */
function refresh(){
    let cards = document.querySelectorAll('.card.lg-go')

    for(let i = 0; i < cards.length; i++){
        let p    = planFor(cards[i].card_data)
        let text = cards[i].querySelector('.card__promo-text')
        let line = cards[i].querySelector('.lg-go__bar')

        if(!p || !text || !line) continue

        text.textContent = p.text.charAt(0).toUpperCase() + p.text.slice(1)

        line.classList.toggle('hide', !p.percent)
        line.firstChild.style.width = p.percent + '%'
    }
}

/** Первая кнопка на странице фильма */
export function goButton(start, movie){
    let box = start.querySelector('.full-start-new__buttons')
    let p   = planFor(movie)

    if(!box) return

    let old = box.querySelector('.lg-go-button')

    if(!p) return old && old.classList.add('hide')

    let text = 'Продолжить' + (p.part ? ': ' + p.part : p.left ? ', ' + p.text : '')

    if(old){
        old.classList.remove('hide')

        return old.querySelector('span:last-child').textContent = text
    }

    let button = dom('<div class="full-start__button selector lg-go-button">' + icon('go') + '<span>' + esc(text) + '</span></div>')

    $(button).on('hover:enter', () => go(planFor(movie) || p))

    box.insertBefore(button, box.firstChild)

    // фокус сразу на «Продолжить», если человек ещё ничего не нажимал
    let focus = box.querySelector('.selector.focus')

    if(Lampa.Controller.enabled().name == 'full_start' && (!focus || focus.classList.contains('button--play'))){
        Lampa.Controller.collectionSet(start)
        Lampa.Controller.collectionFocus(button, start)
    }

    return button
}

export function initGo(){
    Lampa.Player.listener.follow('start', data => {
        if(launch && launch.data !== data && !launch.ready) forget()

        remember(data)

        if(!launch || launch.data !== data || !data.timeline) return

        // место возвращаем сами: вопрос «продолжить?» после кнопки «Продолжить» лишний
        let line = data.timeline
        let was  = line.percent

        line.continued = true
        line.percent   = 0

        setTimeout(() => { if(!line.percent) line.percent = was }, 0)
    })

    if(Lampa.PlayerPlaylist && Lampa.PlayerPlaylist.listener) Lampa.PlayerPlaylist.listener.follow('set', series)

    Lampa.PlayerVideo.listener.follow('loadeddata', () => {
        if(!launch || launch.ready) return

        let v = Lampa.PlayerVideo.video()
        let t = launch.time || (v && v.duration ? v.duration * launch.percent / 100 : 0)

        launch.ready = true

        if(v && t > 10 && v.duration && isFinite(v.duration)){
            v.currentTime = Math.min(t, Math.max(0, v.duration - 15))

            Lampa.Noty.show('Продолжаем с ' + stamp(v.currentTime))
        }

        forget()
    })

    Lampa.PlayerVideo.listener.follow('error', e => {
        if(launch && !launch.ready && e.fatal) setTimeout(expired, 200)
    })

    Lampa.Player.listener.follow('destroy', () => {
        forget()

        current = null

        // место просмотра Lampa записывает при закрытии плеера
        setTimeout(() => {
            refresh()

            let object = Lampa.Activity.active()
            let start  = object && object.component == 'full' && object.activity && object.activity.render(true).querySelector('.full-start-new')

            if(start && object.card) goButton(start, object.card)
        }, 300)
    })

    // человек сам нажал кнопку — больше не ищем
    Lampa.Keypad.listener.follow('keydown', stopSearch)

    if(window.MutationObserver) new MutationObserver(list => {
        for(let i = 0; i < list.length; i++){
            let nodes = list[i].addedNodes

            for(let n = 0; n < nodes.length; n++) if(nodes[n].nodeType == 1) bars(nodes[n])
        }
    }).observe(document.body, { childList: true, subtree: true })

    bars(document.body)
}
