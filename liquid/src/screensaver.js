/* Заставка: кадры из фильмов, крупные часы, погода и факты */
import { opt, now, clock, dateLine, dom, esc, shuffle } from './env'
import { details, titleInto, image, kind } from './details'
import { movieFacts, cinemaFacts } from './facts'
import { weather, refresh } from './weather'
import { snow, newYearLine } from './season'
import { icon } from './ui'

const SLIDE = 16000

function personal(){
    let list = []

    ;['wath', 'book', 'like', 'history'].forEach(type => {
        try{
            list = list.concat(Lampa.Favorite.get({ type: type }) || [])
        }
        catch(e){}
    })

    // и то, что уже показано на главной
    let cards = document.querySelectorAll('.card')

    for(let i = 0; i < cards.length && i < 80; i++) if(cards[i].card_data) list.push(cards[i].card_data)

    let seen = {}

    return shuffle(list.filter(c => {
        let id = c && c.id && c.backdrop_path ? kind(c) + c.id : ''

        if(!id || seen[id]) return false

        return seen[id] = true
    }))
}

export function weatherShort(){
    let w = weather()

    return w ? icon(w.icon) + '<b>' + w.temp + '</b><span>' + esc(w.text) + '</span>' : ''
}

export class Saver{
    create(){
        this.html = dom(`<div class="lg-saver">
            <div class="lg-saver__pic"></div>
            <div class="lg-saver__pic"></div>
            <div class="lg-saver__ink"></div>
            <div class="lg-saver__safe">
                <div class="lg-saver__date"></div>
                <div class="lg-clock lg-clock--big"></div>
                <div class="lg-saver__weather lg-weather-line"></div>
                <div class="lg-saver__film"><div class="lg-title"></div><div class="lg-saver__fact"></div></div>
            </div>
        </div>`)

        this.pics  = this.html.querySelectorAll('.lg-saver__pic')
        this.list  = personal()
        this.facts = cinemaFacts()
        this.index = 0
        this.view  = 0
        this.fall  = snow(this.html, 60)

        refresh()

        this.tick()
        this.next()

        this.clock_timer = setInterval(() => this.tick(), 1000)
        this.slide_timer = setInterval(() => this.next(), SLIDE)

        if(!this.list.length) this.load()
    }

    load(){
        let network = new Lampa.Reguest()

        network.silent(Lampa.TMDB.api('trending/movie/week?api_key=' + Lampa.TMDB.key() + '&language=' + (Lampa.Storage.field('tmdb_lang') || 'ru')), r => {
            if(this.dead || !r.results) return

            this.list = shuffle(r.results.filter(c => c.backdrop_path))

            this.next()
        }, () => {})
    }

    tick(){
        let d    = now()
        let year = newYearLine()

        this.html.querySelector('.lg-clock').textContent       = clock(d)
        this.html.querySelector('.lg-saver__date').textContent = dateLine(d) + (year ? '  ·  ' + year : '')

        let w = weatherShort()

        if(w != this.last_w) this.html.querySelector('.lg-saver__weather').innerHTML = this.last_w = w

        // сдвигаем весь слой по чуть-чуть, чтобы часы не выгорали на OLED
        let m = Math.floor(Date.now() / 60000)

        this.html.querySelector('.lg-saver__safe').style.transform = 'translate3d(' + (m % 7 - 3) * 0.35 + 'em,' + (m % 5 - 2) * 0.3 + 'em,0)'
    }

    next(){
        let film = this.html.querySelector('.lg-saver__film')

        film.classList.remove('lg-show')

        if(!this.list.length) return

        let card = this.list[this.index++ % this.list.length]
        let img  = new Image()

        img.onload = () => {
            if(this.dead) return

            this.view = this.view ? 0 : 1

            let pic = this.pics[this.view]

            pic.style.backgroundImage = 'url("' + img.src + '")'
            pic.className = 'lg-saver__pic'

            void pic.offsetWidth

            pic.className = 'lg-saver__pic lg-saver__pic--on lg-saver__pic--' + (this.index % 4)

            this.pics[this.view ? 0 : 1].classList.remove('lg-saver__pic--on')

            details(card, info => {
                if(this.dead) return

                let fact = this.index % 3 === 0 ? this.facts[this.index % this.facts.length] : null
                let own  = movieFacts(info, card).filter(f => !f.person)

                if(!fact && own.length) fact = own[Math.floor(Math.random() * own.length)]

                titleInto(film.querySelector('.lg-title'), info, card)

                film.querySelector('.lg-saver__fact').textContent = fact ? fact.text : ''

                setTimeout(() => !this.dead && film.classList.add('lg-show'), 700)
            })
        }

        img.src = image(card.backdrop_path, 'w1280')
    }

    render(){
        return $(this.html)
    }

    destroy(){
        this.dead = true

        clearInterval(this.clock_timer)
        clearInterval(this.slide_timer)

        this.fall.stop()

        if(this.html.parentNode) this.html.parentNode.removeChild(this.html)
    }
}

export function initSaver(){
    let saver = Lampa.Screensaver

    if(!saver || !saver.class_list || !saver.show) return

    saver.class_list.liquid = Saver

    let show = saver.show

    // заставку, выбранную в магазине CUB, не трогаем
    saver.show = function(type, params){
        let own = typeof type != 'string' && opt('saver') && Lampa.Storage.field('screensaver_type') != 'cub'

        return show.call(saver, own ? 'liquid' : type, params)
    }
}
