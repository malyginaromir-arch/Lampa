/* Подробности фильма из TMDB: логотип, хронометраж, сборы, актёры. Идут через ту же настройку прокси, что и Lampa */

let network = null
let memory  = {}
let order   = []

export function kind(card){
    return card.name || card.original_name || card.first_air_date || card.number_of_seasons ? 'tv' : 'movie'
}

function usable(card){
    return card && card.id && /^\d+$/.test(card.id + '') && (!card.source || card.source == 'tmdb' || card.source == 'cub')
}

export function image(path, size){
    return path ? Lampa.TMDB.image('t/p/' + size + path) : ''
}

function logo(images){
    let list = (images && images.logos) || []
    let lang = Lampa.Storage.field('tmdb_lang') || 'ru'
    let pick = code => list.filter(l => l.iso_639_1 == code && !/\.svg$/.test(l.file_path))[0]
    let best = pick(lang) || pick('en') || list.filter(l => !/\.svg$/.test(l.file_path))[0]

    return best ? best.file_path : ''
}

/** Ответ TMDB бывает по полмегабайта: на телевизоре держим в памяти только нужное */
function slim(json){
    if(json.images) json.images = { backdrops: (json.images.backdrops || []).filter(b => !b.iso_639_1).slice(0, 12) }

    if(json.credits) json.credits = {
        cast: (json.credits.cast || []).slice(0, 20),
        crew: (json.credits.crew || []).slice(0, 80)
    }
}

export function details(card, done){
    if(!usable(card)) return done(null)

    let type = kind(card)
    let key  = type + card.id

    if(memory[key]) return done(memory[key])

    if(!network) network = new Lampa.Reguest()

    let lang = Lampa.Storage.field('tmdb_lang') || 'ru'
    let url  = Lampa.TMDB.api(type + '/' + card.id + '?api_key=' + Lampa.TMDB.key() + '&language=' + lang +
        '&append_to_response=images,credits,external_ids&include_image_language=' + lang + ',en,null')

    network.timeout(12000)
    network.silent(url, json => {
        // часть прокси не склеивает append_to_response — тогда логотип просим отдельно
        let finish = () => {
            json.lg_type = type
            json.lg_logo = logo(json.images)

            slim(json)

            memory[key] = json
            order.push(key)

            if(order.length > 40) delete memory[order.shift()]

            done(json)
        }

        if(json.images) return finish()

        network.silent(Lampa.TMDB.api(type + '/' + card.id + '/images?api_key=' + Lampa.TMDB.key() + '&include_image_language=' + lang + ',en,null'), r => {
            json.images = r

            finish()
        }, finish, false, { cache: { life: 60 * 24 * 7 } })
    }, () => done(null), false, { cache: { life: 60 * 24 * 7 } })
}

/** Длительность в секундах: фильм целиком или одна серия */
export function runtime(info, card){
    let min = 0

    if(info){
        min = info.runtime || (info.episode_run_time && info.episode_run_time[0]) ||
            (info.last_episode_to_air && info.last_episode_to_air.runtime) || 0
    }

    if(!min && card) min = card.runtime || 0

    return min * 60
}

export function backdrops(info, limit){
    let list = ((info && info.images && info.images.backdrops) || [])
        .filter(b => !b.iso_639_1)
        .map(b => b.file_path)

    if(info && info.backdrop_path && list.indexOf(info.backdrop_path) < 0) list.unshift(info.backdrop_path)

    return list.slice(0, limit || 8)
}

/** Обложка с прозрачным логотипом, а если его нет — просто название */
export function titleInto(box, info, card){
    let title = (card && (card.title || card.name)) || (info && (info.title || info.name)) || ''

    box.innerHTML = ''
    box.classList.remove('lg-title--logo')

    let text = document.createElement('div')

    text.className   = 'lg-title__text' + (title.length > 26 ? ' lg-title__text--long' : '')
    text.textContent = title

    box.appendChild(text)

    if(!info || !info.lg_logo) return

    let img = new Image()

    img.className = 'lg-title__logo'
    img.alt       = title

    img.onload = () => {
        if(text.parentNode !== box) return

        box.innerHTML = ''
        box.classList.add('lg-title--logo')
        box.appendChild(img)
    }

    img.src = image(info.lg_logo, 'w500')
}
