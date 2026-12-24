/* Главная и каталоги: над рядами — крупная витрина того, что сейчас в фокусе */
import { opt, isTv, classic, kino, weak, dom, esc, human, timer as stamp, clock, now, clean } from './env'
import { details, runtime, titleInto, image, kind } from './details'
import { stage, stageMode } from './stage'
import { pull } from './pictures'
import { icon } from './ui'
import { progress, unfinished } from './resume'
import { planFor } from './go'
import { frameSize, flag } from './route'
import { marks, marksHtml, rates, tone } from './rates'
import { scoreHtml } from './score'

const WHERE = ['main', 'category']

let timer
let last_id = ''

function allowed(object){
    return opt('hero') && isTv() && !classic() && object && WHERE.indexOf(object.component) >= 0
}

function find(object){
    let slide = object && object.activity && object.activity.render(true)

    return slide ? slide.querySelector('.lg-hero') : null
}

function mount(object){
    if(!allowed(object) || !object.activity) return

    let slide  = object.activity.render(true)
    let scroll = slide.querySelector('.activity__body .scroll')

    if(!scroll || slide.querySelector('.lg-hero')) return

    let hero = dom(`<div class="lg-hero">
        <div class="lg-hero__body">
            <div class="lg-hero__title lg-title"></div>
            <div class="lg-hero__score lg-score"></div>
            <div class="lg-hero__marks"></div>
            <div class="lg-hero__meta"></div>
            <div class="lg-hero__text"></div>
            <div class="lg-hero__ends"></div>
        </div>
    </div>`)

    scroll.parentNode.insertBefore(hero, scroll)

    slide.classList.add('lg-rows')

    // Lampa сама вычтет высоту витрины из высоты прокрутки
    scroll.mheight = hero

    Lampa.Layer.update(slide)
}

export function metaLine(card, info, bare){
    let out  = []
    let mark = marks(card, info)
    let vote = bare ? 0 : mark.kp || mark.tmdb
    let date = (card.release_date || card.first_air_date || '') + ''
    let time = info ? runtime(info) : 0

    if(vote > 0) out.push('<b class="lg-vote lg-mark--' + tone(vote) + '">' + vote.toFixed(1) + '</b>')
    if(date.length >= 4) out.push(esc(date.slice(0, 4)))

    if(info){
        if(kind(card) == 'tv' && info.number_of_seasons) out.push(info.number_of_seasons + ' сез.')
        else if(time) out.push(human(time))

        let genres = (info.genres || []).slice(0, 3).map(g => g.name).join(', ')

        if(genres) out.push(esc(genres))
    }

    return out.join('<i></i>')
}

export function endsText(info, card){
    let time = runtime(info, card)
    let road = progress(card)
    let next = planFor(card)

    if(next && next.next) return 'Дальше: <b>' + (next.part || 'следующая серия') + '</b>'

    let left = unfinished(road) ? road.duration - road.time : 0

    if(road && road.episode){
        let part = road.season + ' сезон, ' + road.episode + ' серия'

        return left ? 'Вы остановились: ' + part + ', осталось <b>' + human(left) + '</b>' : 'Последняя просмотренная: <b>' + part + '</b>'
    }

    if(left) return 'Вы остановились на ' + stamp(road.time) + ', досмотрите к <b>' + clock(now(left)) + '</b>'

    if(!time) return ''

    let tv = kind(card) == 'tv'

    return (tv ? 'Серия закончится в ' : 'Если начать сейчас, закончится в ') + '<b>' + clock(now(time)) + '</b>'
}

function grade(hero, card, m){
    hero.querySelector('.lg-hero__score').innerHTML = scoreHtml(card, m)
    hero.querySelector('.lg-hero__marks').innerHTML = marksHtml(m)
}

function draw(hero, card, info){
    titleInto(hero.querySelector('.lg-title'), info, card)

    hero.querySelector('.lg-hero__meta').innerHTML   = metaLine(card, info, true)
    grade(hero, card, marks(card, info))
    hero.querySelector('.lg-hero__text').textContent = clean((info && info.overview) || card.overview || '')

    let ends = endsText(info, card)

    hero.querySelector('.lg-hero__ends').innerHTML = (ends ? icon('end') + '<span class="lg-when">' + ends + '</span>' : '') + flag()
}

/** Соседнюю карточку готовим заранее, чтобы следующий шаг пульта открывался сразу */
function ahead(elem){
    let next = elem && elem.nextElementSibling
    let card = next && next.card_data

    if(!card || !card.id || card.profile_path || card.gender || weak()) return

    details(card, info => {
        // тот же режим, что и у сцены, иначе браузер скачает кадр второй раз
        if(card.backdrop_path) pull(image(card.backdrop_path, frameSize()), null, null, !kino())

        if(info && info.lg_logo) pull(image(info.lg_logo, 'w500'))
    })
}

function show(card, elem){
    let object = Lampa.Activity.active()
    let hero   = find(object)

    if(!hero || !card || !(card.title || card.name)) return

    // персоны и служебные карточки витрину не меняют
    if(card.profile_path || card.gender) return

    let id = kind(card) + card.id

    if(id == last_id && hero.lg_id == id) return

    last_id    = id
    hero.lg_id = id

    clearTimeout(timer)

    object.lg_stage = card.backdrop_path ? image(card.backdrop_path, frameSize()) : 'none'

    stage(object.lg_stage, 220)

    let first = !hero.lg_filled

    hero.lg_filled = true

    if(first) draw(hero, card, null)

    timer = setTimeout(() => {
        hero.classList.add('lg-hero--swap')

        details(card, info => {
            if(hero.lg_id != id) return

            setTimeout(() => {
                if(hero.lg_id != id) return

                draw(hero, card, info)

                hero.classList.remove('lg-hero--swap')

                ahead(elem)
            }, 130)

            // оценки спрашиваем, только если на фильме остановились
            timer = setTimeout(() => rates(card, info, m => {
                if(hero.lg_id == id) grade(hero, card, m)
            }), 700)
        })
    }, first ? 0 : 260)
}

export function heroStart(object){
    mount(object)

    let on = Boolean(find(object))

    stageMode('hero', on)

    if(on) stage(object.lg_stage || '')

    return on
}

export function initHero(){
    let focus = e => {
        let elem = e.target

        if(!elem || !elem.classList) return

        if(elem.card_data) show(elem.card_data, elem)
    }

    document.addEventListener('hover:focus', focus, true)
    document.addEventListener('hover:hover', focus, true)

    // чтобы «закончится в…» не устаревало, пока экран стоит открытым
    setInterval(() => {
        let hero = find(Lampa.Activity.active())
        let ends = hero && hero.querySelector('.lg-hero__ends .lg-when')

        if(!ends || !hero.lg_id) return

        let elem = document.querySelector('.activity--active .card.focus')

        if(elem && elem.card_data) details(elem.card_data, info => {
            let text = endsText(info, elem.card_data)

            if(text) ends.innerHTML = text
        })
    }, 30000)
}
