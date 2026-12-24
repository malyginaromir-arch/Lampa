/* Страница фильма: кадр во весь экран, логотип вместо заголовка, время окончания */
import { opt, isTv, classic, dom } from './env'
import { details, titleInto, image, kind } from './details'
import { stage, stageMode } from './stage'
import { endsText } from './hero'
import { icon } from './ui'
import { frameSize, flag } from './route'
import { rates, informer, tone } from './rates'
import { goButton } from './go'
import { scoreHtml } from './score'

/** Оценки в строке Lampa: Кинопоиск, Иви, IMDb, TMDB */
function fill(line, m){
    [['tmdb', 'TMDB'], ['imdb', 'IMDb'], ['ivi', 'Иви'], ['kp', 'Кинопоиск']].forEach(a => {
        let box = line.querySelector('.rate--' + a[0])

        if(!m[a[0]]) return

        if(!box) box = dom('<div class="full-start__rate rate--' + a[0] + '"><div></div><div></div></div>')

        box.classList.remove('hide')
        box.children[0].textContent = m[a[0]].toFixed(1)
        box.children[1].textContent = a[1]
        box.classList.add('lg-rate--' + tone(m[a[0]]))

        line.insertBefore(box, line.firstChild)
    })
}

function decorate(object, movie){
    let slide = object.activity && object.activity.render(true)
    let start = slide && slide.querySelector('.full-start-new')

    if(!start || start.classList.contains('lg-full')) return

    start.classList.add('lg-full')

    goButton(start, movie)

    if(isTv() && !classic()){
        object.lg_stage = image(movie.backdrop_path || (object.card && object.card.backdrop_path), frameSize()) || 'none'

        if(Lampa.Activity.active() === object) fullStart(object)
    }

    details({ id: movie.id, name: movie.name, original_name: movie.original_name, title: movie.title, source: movie.source || object.source }, info => {
        let title = start.querySelector('.full-start-new__title')

        if(title && info && info.lg_logo && isTv() && !classic()){
            title.classList.add('lg-title')

            titleInto(title, info, movie)
        }

        let line_rate = start.querySelector('.full-start-new__rate-line')

        if(line_rate) rates(movie, info, m => {
            fill(line_rate, m)

            let text = scoreHtml(movie, m, true)

            if(text) line_rate.parentNode.insertBefore(dom('<div class="lg-score lg-score--full">' + text + '</div>'), line_rate)

            informer(movie, info, img => line_rate.insertBefore(img, line_rate.firstChild))
        })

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
    if(!isTv() || classic() || !object.lg_stage) return false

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
