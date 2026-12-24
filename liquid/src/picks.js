/* «Подборки» под настроение и ряды «Потому что вы смотрели…» */
import { pull } from './pictures'
import { opt, esc, weak, shuffle, now } from './env'
import { kind, image } from './details'
import icons from './icons'

const GOOD = '&vote_count.gte=400&vote_average.gte=6.4&sort_by=popularity.desc'

const MOODS = [
    { id: 'laugh', title: 'Посмеяться', text: 'Комедии с хорошими оценками', url: 'discover/movie?with_genres=35' + GOOD },
    { id: 'two', title: 'На вечер вдвоём', text: 'Романтика и лёгкие истории', url: 'discover/movie?with_genres=10749' + GOOD },
    { id: 'kids', title: 'С детьми', text: 'Семейное кино и мультфильмы', url: 'discover/movie?with_genres=10751,16' + GOOD },
    { id: 'short', title: 'До полутора часов', text: 'Когда завтра рано вставать', url: 'discover/movie?with_runtime.gte=60&with_runtime.lte=92' + GOOD },
    { id: 'disaster', title: 'Катастрофы', text: 'Стихия, крушения и конец света', url: 'discover/movie?with_keywords=10617|5096|189411&without_genres=16,35,10752&vote_count.gte=150&vote_average.gte=5.7&sort_by=popularity.desc' },
    { id: 'horror', title: 'Ужастики', text: 'Когда хочется бояться', url: 'discover/movie?with_genres=27&without_genres=16&vote_count.gte=400&vote_average.gte=6.2&sort_by=popularity.desc' },
    { id: 'fear', title: 'Пощекотать нервы', text: 'Триллеры', url: 'discover/movie?with_genres=53&without_genres=27,16' + GOOD },
    { id: 'drive', title: 'Дух захватывает', text: 'Боевики и приключения', url: 'discover/movie?with_genres=28,12' + GOOD },
    { id: 'space', title: 'Другие миры', text: 'Фантастика', url: 'discover/movie?with_genres=878' + GOOD },
    { id: 'true', title: 'Как это было', text: 'История и биографии', url: 'discover/movie?with_genres=36' + GOOD },
    { id: 'rus', title: 'Наше кино', text: 'Российские и советские фильмы', url: 'discover/movie?with_original_language=ru&vote_count.gte=30&vote_average.gte=6.5&sort_by=popularity.desc' },
    { id: 'mini', title: 'Сериал на выходные', text: 'Короткие: один сезон — и всё', url: 'discover/tv?with_type=2&vote_count.gte=150&vote_average.gte=7.2&sort_by=popularity.desc' },
    { id: 'horrortv', title: 'Страшные сериалы', text: 'Мистика и ужасы', url: 'discover/tv?with_keywords=315058|8087&without_genres=16&vote_count.gte=150&vote_average.gte=7&sort_by=popularity.desc' },
    { id: 'crime', title: 'Кто убийца?', text: 'Детективные сериалы', url: 'discover/tv?with_genres=9648&vote_count.gte=150&vote_average.gte=7&sort_by=popularity.desc' },
    { id: 'best', title: 'Проверено временем', text: 'Самые высокие оценки', url: 'discover/movie?vote_count.gte=8000&vote_average.gte=8&sort_by=vote_average.desc' }
]

const HOLIDAY = { id: 'xmas', title: 'Новогоднее', text: 'Под ёлку и мандарины', url: 'discover/movie?with_keywords=207317&vote_count.gte=300&vote_average.gte=6&sort_by=popularity.desc' }

function moods(){
    let d = now()
    let holiday = d.getMonth() == 11 || (d.getMonth() == 0 && d.getDate() < 15)

    return (holiday ? [HOLIDAY] : []).concat(MOODS)
}

function load(url, done){
    let tmdb = Lampa.Api && Lampa.Api.sources && Lampa.Api.sources.tmdb

    if(!tmdb || !tmdb.get) return done([])

    tmdb.get(url, {}, json => {
        let list = ((json && json.results) || []).filter(c => c.id && c.poster_path)

        list.forEach(c => { c.source = 'tmdb' })

        done(list)
    }, () => done([]), { life: 60 * 24 * 2 })
}

function open(mood){
    Lampa.Activity.push({ url: mood.url, title: mood.title, component: 'category_full', source: 'tmdb', page: 1 })
}

function Component(){
    let scroll = new Lampa.Scroll({ mask: true, over: true })
    let html   = $('<div class="lg-picks"></div>')
    let last   = null
    let used   = {}

    this.create = () => {
        let grid = $('<div class="lg-picks__grid"></div>')

        scroll.minus()

        moods().forEach(mood => {
            let item = $('<div class="lg-pick lg-pick--' + mood.id + ' selector"><div class="lg-pick__box"><div class="lg-pick__pic"></div><div class="lg-pick__title">' + esc(mood.title) + '</div><div class="lg-pick__text">' + esc(mood.text) + '</div></div></div>')

            item.on('hover:focus', () => {
                last = item[0]

                scroll.update(item, true)
            })

            item.on('hover:enter', () => open(mood))

            grid.append(item)

            load(mood.url, list => {
                let film = shuffle(list.filter(c => c.backdrop_path && !used[c.id]).slice(0, 6))[0]

                if(!film) return

                used[film.id] = true

                pull(image(film.backdrop_path, weak() ? 'w300' : 'w780'), (img, from) => item.find('.lg-pick__pic').css('background-image', 'url("' + from + '")').addClass('lg-show'))
            })
        })

        scroll.append($('<div class="lg-picks__title">Что хочется посмотреть?</div>'))
        scroll.append(grid)

        html.append(scroll.render())

        this.activity.loader(false)

        return this.render()
    }

    this.start = () => {
        if(Lampa.Activity.active().activity !== this.activity) return

        Lampa.Controller.add('content', {
            toggle: () => {
                Lampa.Controller.collectionSet(scroll.render())
                Lampa.Controller.collectionFocus(last || false, scroll.render())
            },
            left: () => Navigator.canmove('left') ? Navigator.move('left') : Lampa.Controller.toggle('menu'),
            right: () => Navigator.move('right'),
            up: () => Navigator.canmove('up') ? Navigator.move('up') : Lampa.Controller.toggle('head'),
            down: () => Navigator.canmove('down') && Navigator.move('down'),
            back: () => Lampa.Activity.backward()
        })

        Lampa.Controller.toggle('content')
    }

    this.pause   = () => {}
    this.stop    = () => {}
    this.render  = () => html
    this.destroy = () => {
        scroll.destroy()
        html.remove()
    }
}

/** Последнее, что смотрели, и только то, что знает каталог */
function seen(){
    return (Lampa.Favorite.get({ type: 'history' }) || []).filter(c => /^\d+$/.test(c.id + '') && (!c.source || c.source == 'tmdb' || c.source == 'cub'))
}

function because(number){
    return () => {
        let history = seen()
        let card    = history[number]

        if(!opt('foryou') || !card) return

        return done => load(kind(card) + '/' + card.id + '/recommendations', list => {
            let have = {}

            history.forEach(c => { have[c.id] = true })

            list = list.filter(c => !have[c.id] && (c.vote_average || 0) >= 5.5)

            done(list.length > 3 ? { results: list, title: 'Потому что вы смотрели «' + (card.title || card.name) + '»' } : {})
        })
    }
}

/** Подборка по времени: утром выходного — детям, поздно вечером — что покороче */
function moodNow(){
    let d    = now()
    let h    = d.getHours()
    let free = d.getDay() == 0 || d.getDay() == 6
    let all  = moods()
    let id   = all[0].id == 'xmas' && d.getDate() % 2 ? 'xmas' : free && h >= 7 && h < 13 ? 'kids' : h >= 22 || h < 4 ? 'short' : ['laugh', 'two', 'drive', 'rus', 'best', 'true', 'space'][d.getDate() % 7]

    return all.filter(m => m.id == id)[0]
}

export function pickRows(){
    let rows = Lampa.ContentRows

    if(!rows || !rows.add) return

    ;[0, 1].forEach(n => rows.add({
        name: 'lg_because_' + (n + 1),
        title: n ? 'Потому что вы смотрели (второй ряд)' : 'Потому что вы смотрели',
        index: 2 + n,
        screen: ['main'],
        call: because(n)
    }))

    rows.add({
        name: 'lg_mood',
        title: 'Подборка под настроение',
        index: 5,
        screen: ['main'],
        call: () => {
            if(!opt('foryou')) return

            let mood = moodNow()

            return done => load(mood.url, list => done(list.length ? {
                results: list, title: mood.title, url: mood.url, source: 'tmdb', page: 1, total_pages: 5
            } : {}))
        }
    })
}

export function initPicks(){
    Lampa.Component.add('lg_picks', Component)

    let button = Lampa.Menu.addButton(icons.picks, 'Подборки', () => Lampa.Activity.push({ url: '', title: 'Подборки', component: 'lg_picks', page: 1 }))

    button.attr('data-action', 'lg_picks')
}
