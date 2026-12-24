/*
 * Оценки Кинопоиска, Иви и IMDb. Идём от простого к сложному и останавливаемся, как только нашли:
 *   1. CUB уже положил оценки в карточку
 *   2. поиск Иви по названию и году: вместе со своей оценкой отдаёт Кинопоиск и IMDb
 *   3. личный ключ kinopoiskapiunofficial.tech из настроек, если он есть
 *   4. на странице фильма — официальный информер Кинопоиска, картинка с оценкой
 */
import { opt } from './env'
import { kind } from './details'

const DAY   = 86400000
const LIMIT = 400

let network = null
let busy    = {}
let missed  = 0         // сколько раз подряд Иви не ответил

function plain(text){
    return (text || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim()
}

function num(value){
    let n = parseFloat(value)

    return n > 0 && n <= 10 ? n : 0
}

function year(card){
    return parseInt(((card.release_date || card.first_air_date || '') + '').slice(0, 4)) || 0
}

function book(){
    let all = Lampa.Storage.get('lg_rates_data', '{}')

    return all && typeof all == 'object' ? all : {}
}

function write(key, data){
    let all  = book()
    let keys = Object.keys(all)

    if(keys.length >= LIMIT) keys.sort((a, b) => all[a].t - all[b].t).slice(0, 100).forEach(k => { delete all[k] })

    data.t   = Date.now()
    all[key] = data

    Lampa.Storage.set('lg_rates_data', all, true)
}

/** Что уже известно, без запросов */
export function marks(card, info){
    let have = opt('rates') && card.id ? book()[kind(card) + card.id] || {} : {}

    return {
        kp:   num(card.kp_rating) || num(have.kp),
        ivi:  num(have.ivi),
        imdb: num(card.imdb_rating) || num(have.imdb),
        tmdb: num(card.vote_average) || num(info && info.vote_average),
        kpid: have.kpid || 0
    }
}

export function tone(value){
    return value >= 7 ? 'good' : value >= 5 ? 'fair' : 'bad'
}

export function marksHtml(m){
    return [['Кинопоиск', m.kp], ['Иви', m.ivi], ['IMDb', m.imdb], ['TMDB', m.tmdb]]
        .filter(a => a[1])
        .map(a => '<span class="lg-mark-box"><b class="lg-mark lg-mark--' + tone(a[1]) + '">' + a[1].toFixed(1) + '</b>' + a[0] + '</span>')
        .join('')
}

function ask(url, params){
    return new Promise(done => {
        if(!network) network = new Lampa.Reguest()

        network.timeout(9000)
        network.silent(url, done, () => done(null), false, params || {})
    })
}

/** Берём только точное совпадение названия и года, иначе легко показать оценку чужого фильма */
function ivi(card, out){
    let title = card.title || card.name || ''

    // Иви недоступен: до перезапуска больше не спрашиваем
    if(missed > 2) return Promise.resolve(false)

    return ask('https://api2.ivi.ru/mobileapi/search/v7/?from=0&to=9&app_version=870' +
        '&fields=title,year,years,object_type,kp_id,kp_rating,imdb_rating,ivi_rating_10,ivi_rating_10_count&query=' + encodeURIComponent(title)).then(json => {
        if(!json || !Array.isArray(json.result)){
            missed++

            return false
        }

        missed = 0

        let when = year(card)
        let type = kind(card) == 'tv' ? 'compilation' : 'video'

        let hit = json.result.filter(a => {
            let years = (a.years || []).concat(a.year || [])

            return a.object_type == type && plain(a.title) == plain(title) && when && years.some(y => Math.abs(y - when) <= 1)
        })[0]

        if(hit){
            out.kp   = num(hit.kp_rating)
            out.imdb = num(hit.imdb_rating)
            out.ivi  = hit.ivi_rating_10_count >= 20 ? num(hit.ivi_rating_10) : 0
            out.kpid = parseInt(hit.kp_id) || 0
        }

        return true
    })
}

function personal(info, out){
    let key  = (opt('kp_key') || '').trim()
    let imdb = info && (info.imdb_id || (info.external_ids && info.external_ids.imdb_id))

    if(out.kp || !key || !imdb) return Promise.resolve(true)

    return ask('https://kinopoiskapiunofficial.tech/api/v2.2/films?imdbId=' + imdb, { headers: { 'X-API-KEY': key } }).then(json => {
        let film = json && json.items && json.items[0]

        if(film){
            out.kp   = num(film.ratingKinopoisk)
            out.imdb = out.imdb || num(film.ratingImdb)
            out.kpid = out.kpid || film.kinopoiskId || 0
        }

        return Boolean(json)
    })
}

/** Оценки для фильма: done вызывается один раз, даже если ничего не нашлось */
export function rates(card, info, done){
    let give = () => done(marks(card, info))

    if(!opt('rates') || !card.id || !(card.title || card.name)) return give()

    let key  = kind(card) + card.id
    let have = book()[key]

    // нашли — помним неделю, не нашли — спросим завтра
    if(have && Date.now() - have.t < (have.kp || have.ivi ? 7 : 1) * DAY && !(opt('kp_key') && !have.kp && !have.key)) return give()

    if(busy[key]) return busy[key].push(give)

    busy[key] = [give]

    let out = { kp: 0, ivi: 0, imdb: 0, kpid: 0 }

    if(opt('kp_key')) out.key = 1

    let finish = ok => {
        // сбой связи не запоминаем
        if(ok || out.kp) write(key, out)

        let list = busy[key]

        delete busy[key]

        list.forEach(call => call())
    }

    ivi(card, out).then(a => personal(info, out).then(b => finish(a && b))).catch(() => finish(false))
}

/** Номер фильма на Кинопоиске по открытой базе Wikidata */
export function informer(card, info, done){
    let m  = marks(card, info)
    let id = info && info.external_ids && info.external_ids.wikidata_id

    let show = kpid => {
        if(!kpid) return

        let img = new Image()

        img.className = 'lg-informer'
        img.alt       = 'Оценка на Кинопоиске'
        img.onload    = () => img.naturalWidth > 40 && done(img)
        img.src       = 'https://rating.kinopoisk.ru/' + kpid + '.gif'
    }

    if(!opt('rates') || m.kp) return
    if(m.kpid) return show(m.kpid)
    if(!/^Q\d+$/.test(id || '')) return

    ask('https://www.wikidata.org/w/api.php?action=wbgetclaims&property=P2603&format=json&origin=*&entity=' + id).then(json => {
        let claim = json && json.claims && json.claims.P2603 && json.claims.P2603[0]
        let kpid  = claim && claim.mainsnak && claim.mainsnak.datavalue && parseInt(claim.mainsnak.datavalue.value)

        if(!kpid) return

        let key  = kind(card) + card.id
        let have = book()[key]

        if(have){
            have.kpid = kpid

            write(key, have)
        }

        show(kpid)
    })
}

/** Цвет оценки на постерах: Lampa создаёт карточки сама, поэтому красим готовые */
export function initRates(){
    if(typeof MutationObserver == 'undefined') return

    let timer = 0

    let paint = () => {
        timer = 0

        let list = document.querySelectorAll('.card__vote:not(.lg-mark)')

        for(let i = 0; i < list.length; i++){
            let text = list[i].textContent.trim()

            list[i].classList.add('lg-mark')

            if(/^[\d.]+$/.test(text)) list[i].classList.add('lg-mark--' + tone(parseFloat(text)))
        }
    }

    new MutationObserver(() => { if(!timer) timer = setTimeout(paint, 60) }).observe(document.body, { childList: true, subtree: true })

    paint()
}
