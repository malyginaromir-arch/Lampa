/* Досмотреть: где остановились, ряд с недосмотренными фильмами и небольшой откат после долгой паузы */
import { opt } from './env'
import { kind } from './details'

function read(name){
    let data = Lampa.Storage.get(name, '{}')

    return data && typeof data == 'object' ? data : {}
}

function views(){
    let permit = Lampa.Account.Permit || {}
    let person = permit.sync && permit.account && permit.account.profile

    return read('file_view' + (person ? '_' + person.id : ''))
}

/** Последнее место просмотра: { percent, time, duration, season, episode } или null */
export function progress(card){
    if(!card || !card.id) return null

    try{
        if(kind(card) == 'movie'){
            let road = Lampa.Timeline.watched(card, true)

            return road && road.percent ? road : null
        }

        let key  = 'tv_' + card.id
        let all  = views()
        let best = null

        for(let hash in all){
            let road = all[hash]

            if(road && road.card == key && road.percent && (!best || (road.updated || 0) > (best.updated || 0))) best = road
        }

        return best
    }
    catch(e){
        return null
    }
}

export function unfinished(road){
    return Boolean(road && road.percent >= 2 && road.percent < 90 && road.duration > road.time)
}

/** Ряд добавляется до запуска Lampa, чтобы попасть на первый же экран */
export function resumeRow(){
    if(!Lampa.ContentRows || !Lampa.ContentRows.add) return

    Lampa.ContentRows.add({
        name: 'lg_resume',
        title: 'Досмотреть фильмы',
        index: 0,
        screen: ['main'],
        call: () => {
            let list = (Lampa.Favorite.get({ type: 'history' }) || [])
                .filter(c => kind(c) == 'movie' && unfinished(progress(c)))
                .slice(0, 19)

            if(!list.length) return

            return done => done({ results: JSON.parse(JSON.stringify(list)), title: 'Досмотреть фильмы' })
        }
    })
}

/** Сколько секунд вернуть после паузы такой длины */
export function rollback(pause){
    if(pause < 60)  return 0
    if(pause < 900) return 7

    return 15
}

export function initResume(){
    let since = 0
    let place = 0

    let live = () => {
        let v = Lampa.PlayerVideo.video()

        return v && v.duration && isFinite(v.duration) ? v : null
    }

    Lampa.PlayerVideo.listener.follow('pause', () => {
        let v = live()

        since = v ? Date.now() : 0
        place = v ? v.currentTime : 0
    })

    // перемотал сам — значит, сам и выбрал место
    Lampa.PlayerVideo.listener.follow('rewind', () => { since = 0 })

    Lampa.PlayerVideo.listener.follow('play', () => {
        let v    = live()
        let back = since ? rollback((Date.now() - since) / 1000) : 0

        since = 0

        if(!v || !back || !opt('rollback') || Math.abs(v.currentTime - place) > 2) return

        v.currentTime = Math.max(0, v.currentTime - back)
    })

    Lampa.Player.listener.follow('destroy', () => { since = 0 })
}
