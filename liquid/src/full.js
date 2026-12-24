/* Страница фильма: кадр во весь экран, логотип вместо заголовка, время окончания */
import { opt, isTv, dom } from './env'
import { details, titleInto, image, kind } from './details'
import { stage, stageMode } from './stage'
import { endsText } from './hero'
import { icon } from './ui'
import { frameSize, flag } from './route'

function decorate(object, movie){
    let slide = object.activity && object.activity.render(true)
    let start = slide && slide.querySelector('.full-start-new')

    if(!start || start.classList.contains('lg-full')) return

    start.classList.add('lg-full')

    if(isTv()){
        object.lg_stage = image(movie.backdrop_path || (object.card && object.card.backdrop_path), frameSize())

        if(Lampa.Activity.active() === object) fullStart(object)
    }

    details({ id: movie.id, name: movie.name, original_name: movie.original_name, title: movie.title, source: movie.source || object.source }, info => {
        let title = start.querySelector('.full-start-new__title')

        if(title && info && info.lg_logo && isTv()){
            title.classList.add('lg-title')

            titleInto(title, info, movie)
        }

        let text = endsText(info, movie)
        let ends = dom('<div class="lg-ends">' + (text ? icon('end') + '<span class="lg-when">' + text + '</span>' : '') + flag() + '</div>')
        let line = start.querySelector('.full-start-new__reactions') || start.querySelector('.full-start-new__buttons')

        if(!line) return

        line.parentNode.insertBefore(ends, line)

        if(!text) return

        let tick = setInterval(() => {
            if(!document.body.contains(ends) && object.activity && object.activity.component && object.activity.component.destroyed) return clearInterval(tick)

            ends.querySelector('.lg-when').innerHTML = endsText(info, movie)
        }, 30000)
    })
}

export function fullStart(object){
    if(!isTv() || !object.lg_stage) return false

    stageMode('full', true)
    stageMode('dim', object.lg_dim)
    stage(object.lg_stage)

    return true
}

export function initFull(){
    Lampa.Listener.follow('full', e => {
        if(e.type == 'complite' && e.data && e.data.movie) decorate(e.object, e.data.movie)
    })

    // ушли с первого экрана вниз — кадр приглушаем, чтобы текст читался
    document.addEventListener('hover:focus', e => {
        let object = Lampa.Activity.active()

        if(!object || object.component != 'full' || !e.target || !e.target.closest) return
        if(!e.target.closest('.activity')) return

        object.lg_dim = !e.target.closest('.full-start-new')

        stageMode('dim', object.lg_dim)
    }, true)

    document.body.classList.toggle('lg-poster', Boolean(opt('poster')))
}

export { kind }
