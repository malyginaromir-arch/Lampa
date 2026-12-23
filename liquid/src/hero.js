/* Главная и каталоги: над рядами — крупная витрина того, что сейчас в фокусе */
import { opt, isTv, dom, esc, human, clock, now, clean } from './env'
import { details, runtime, titleInto, image, kind } from './details'
import { stage, stageMode } from './stage'
import { icon } from './ui'

const WHERE = ['main', 'category']

let timer
let last_id = ''

function allowed(object){
    return opt('hero') && isTv() && object && WHERE.indexOf(object.component) >= 0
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

export function metaLine(card, info){
    let out  = []
    let vote = parseFloat(card.vote_average || (info && info.vote_average) || 0)
    let date = (card.release_date || card.first_air_date || '') + ''
    let time = info ? runtime(info) : 0

    if(vote > 0) out.push('<b class="lg-vote">' + vote.toFixed(1) + '</b>')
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

    if(!time) return ''

    let tv = kind(card) == 'tv'

    return (tv ? 'Серия закончится в ' : 'Если начать сейчас, закончится в ') + '<b>' + clock(now(time)) + '</b>'
}

function draw(hero, card, info){
    titleInto(hero.querySelector('.lg-title'), info, card)

    hero.querySelector('.lg-hero__meta').innerHTML   = metaLine(card, info)
    hero.querySelector('.lg-hero__text').textContent = clean((info && info.overview) || card.overview || '')

    let ends = endsText(info, card)

    hero.querySelector('.lg-hero__ends').innerHTML = ends ? icon('end') + '<span>' + ends + '</span>' : ''
}

function show(card){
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

    if(card.backdrop_path){
        object.lg_stage = image(card.backdrop_path, 'w1280')

        stage(object.lg_stage, 220)
    }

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
            }, 130)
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

        if(elem.card_data) show(elem.card_data)
    }

    document.addEventListener('hover:focus', focus, true)
    document.addEventListener('hover:hover', focus, true)

    // чтобы «закончится в…» не устаревало, пока экран стоит открытым
    setInterval(() => {
        let hero = find(Lampa.Activity.active())
        let ends = hero && hero.querySelector('.lg-hero__ends b')

        if(!ends || !hero.lg_id) return

        let elem = document.querySelector('.activity--active .card.focus')

        if(elem && elem.card_data) details(elem.card_data, info => {
            let time = runtime(info, elem.card_data)

            if(time) ends.textContent = clock(now(time))
        })
    }, 30000)
}
