/*
 * Итоги года. Считаем по отметкам просмотра, которые Lampa и так хранит с датой:
 * поэтому в итогах есть и то, что смотрели до установки, а с CUB и с других телевизоров.
 */
import { isTv, now, dom, esc, plural, spaced, human } from './env'
import { views } from './resume'
import { kind, details, image } from './details'
import { pull } from './pictures'
import { marks } from './rates'
import { score, icons10, verdict } from './score'
import { snow } from './season'
import { frameSize } from './route'
import icons from './icons'

const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь']
const WEEK   = ['по воскресеньям', 'по понедельникам', 'по вторникам', 'по средам', 'по четвергам', 'по пятницам', 'по субботам']

const GENRES = {
    28: 'Боевики', 12: 'Приключения', 16: 'Мультфильмы', 35: 'Комедии', 80: 'Криминал', 99: 'Документальное', 18: 'Драмы', 10751: 'Семейное', 14: 'Фэнтези',
    36: 'История', 27: 'Ужасы', 10402: 'Музыка', 9648: 'Детективы', 10749: 'Мелодрамы', 878: 'Фантастика', 53: 'Триллеры', 10752: 'Военное', 37: 'Вестерны',
    10759: 'Боевики', 10762: 'Детское', 10764: 'Реалити-шоу', 10765: 'Фантастика', 10766: 'Мыльные оперы', 10767: 'Ток-шоу', 10768: 'Война и политика'
}

const PERSON = {
    'Комедии': ['Ценитель хорошего настроения', 'Чаще всего вы выбирали комедии'],
    'Ужасы': ['Человек без страха', 'Чаще всего вы выбирали ужасы'],
    'Триллеры': ['Любитель острых ощущений', 'Чаще всего вы выбирали триллеры'],
    'Фантастика': ['Исследователь других миров', 'Чаще всего вы выбирали фантастику'],
    'Фэнтези': ['Проводник в сказку', 'Чаще всего вы выбирали фэнтези'],
    'Боевики': ['Человек действия', 'Чаще всего вы выбирали боевики'],
    'Приключения': ['Искатель приключений', 'Чаще всего вы выбирали приключения'],
    'Криминал': ['Домашний следователь', 'Чаще всего вы выбирали криминальные истории'],
    'Детективы': ['Домашний следователь', 'Чаще всего вы выбирали детективы'],
    'Мелодрамы': ['Романтик', 'Чаще всего вы выбирали мелодрамы'],
    'Мультфильмы': ['Хранитель детства', 'Чаще всего вы выбирали мультфильмы'],
    'Семейное': ['Душа семьи', 'Чаще всего вы выбирали семейное кино'],
    'Драмы': ['Тонкий зритель', 'Чаще всего вы выбирали драмы'],
    'Документальное': ['Любознательный зритель', 'Чаще всего вы выбирали документальное кино']
}

/** С 20 декабря по 31 января итоги стоят на виду, в остальное время — в «Ещё» */
export function yearSeason(){
    let d = now()

    return d.getMonth() == 11 && d.getDate() >= 20 || d.getMonth() == 0
}

/** В январе подводим итоги прошедшего года */
export function yearNumber(){
    let d = now()

    return d.getFullYear() - (d.getMonth() == 0 ? 1 : 0)
}

/** Время за год по одной отметке. Отмеченное вручную, без просмотра, не считаем */
function spent(road){
    let time = road.percent >= 90 && road.duration ? road.duration : road.time || 0

    return time >= 120 && time < 6 * 3600 ? time : 0
}

function shifted(time){
    return new Date(time + (now().getTime() - Date.now()))
}

function records(year){
    let all = views()
    let out = []

    for(let hash in all){
        let road = all[hash]

        if(!road || typeof road != 'object' || !road.updated) continue

        let when = shifted(road.updated)
        let time = spent(road)

        if(time && when.getFullYear() == year) out.push({ hash: hash, key: road.card || '', time: time, when: when, percent: road.percent || 0 })
    }

    return out
}

export function yearReady(){
    return records(yearNumber()).length >= 3
}

/** Карточки, которые уже есть на телевизоре: история, закладки, «Продолжить» */
function shelf(){
    let out = {}
    let add = card => {
        if(card && card.id && /^\d+$/.test(card.id + '') && (!card.source || card.source == 'tmdb' || card.source == 'cub')) out[kind(card) + '_' + card.id] = card
    }

    ;['book', 'like', 'wath', 'look', 'viewed', 'continued', 'history'].forEach(type => {
        try{
            (Lampa.Favorite.get({ type: type }) || []).forEach(add)
        }
        catch(e){}
    })

    let go = Lampa.Storage.get('lg_go', '[]')

    if(Array.isArray(go)) go.forEach(r => r && add(r.card))

    return out
}

/** Старые отметки не знают, чей это фильм: узнаём по отпечатку названия */
function identify(list, cards){
    if(!list.some(r => !r.key)) return

    let names = {}

    Object.keys(cards).slice(0, 150).forEach(key => {
        let card = cards[key]
        let name = card.original_name || card.original_title

        if(!name) return
        if(key.indexOf('movie') == 0) return names[Lampa.Utils.hash(name)] = key

        let last = Math.min(card.number_of_seasons || 6, 12)

        for(let s = 1; s <= last; s++) for(let e = 1; e <= 30; e++) names[Lampa.Utils.hash([s, s > 10 ? ':' : '', e, name].join(''))] = key
    })

    list.forEach(r => { if(!r.key) r.key = names[r.hash] || '' })
}

function top(map){
    return Object.keys(map).sort((a, b) => map[b] - map[a])
}

/** Подробности для главных фильмов года, по три запроса сразу и не дольше восьми секунд */
function fill(titles, done){
    let queue = titles.filter(t => !t.card || !t.card.backdrop_path || !(t.card.genre_ids || t.card.genres)).slice(0, 24)
    let left  = queue.length
    let over  = false

    let finish = () => {
        if(over) return

        over = true

        clearTimeout(timer)

        done()
    }

    let timer = setTimeout(finish, 8000)

    if(!left) return finish()

    let step = () => {
        let t = queue.shift()

        if(!t || over) return

        let ask = { id: t.id }

        ask[t.type == 'tv' ? 'name' : 'title'] = '-'

        details(ask, info => {
            if(info) t.card = Object.assign({}, info, t.card || {}, { backdrop_path: info.backdrop_path, genres: info.genres })

            if(!--left) finish()
            else step()
        })
    }

    for(let i = 0; i < 3; i++) step()
}

function count(year, done){
    let list  = records(year)
    let cards = shelf()
    let map   = {}
    let sum   = { year: year, time: 0, films: 0, series: 0, episodes: 0, serial: 0, months: MONTHS.map(() => 0), week: WEEK.map(() => 0), night: 0, titles: [], genres: [] }

    identify(list, cards)

    list.forEach(r => {
        let type = r.key.split('_')[0]
        let hour = r.when.getHours()

        sum.time += r.time
        sum.months[r.when.getMonth()] += r.time
        sum.week[r.when.getDay()] += r.time

        if(hour >= 22 || hour < 5) sum.night += r.time

        if(!/^(tv|movie)_\d+$/.test(r.key)) return

        let t = map[r.key] || (map[r.key] = { type: type, id: parseInt(r.key.split('_')[1]), time: 0, parts: 0, percent: 0, card: cards[r.key] })

        t.time   += r.time
        t.percent = Math.max(t.percent, r.percent)
        t.parts  += r.percent >= 60 ? 1 : 0

        if(type == 'tv') sum.serial += r.time, sum.episodes += r.percent >= 60 ? 1 : 0
    })

    sum.titles = Object.keys(map).map(k => map[k]).sort((a, b) => b.time - a.time)
    sum.films  = sum.titles.filter(t => t.type == 'movie' && t.percent >= 60).length
    sum.series = sum.titles.filter(t => t.type == 'tv').length

    fill(sum.titles, () => {
        let genres = {}

        sum.titles.forEach(t => {
            if(!t.card) return

            let own = {}

            ;(t.card.genre_ids || (t.card.genres || []).map(g => g.id)).forEach(id => { if(GENRES[id]) own[GENRES[id]] = 1 })

            for(let name in own) genres[name] = (genres[name] || 0) + 1

            t.score = score(t.card, marks(t.card))
        })

        sum.genres = top(genres).slice(0, 5).map(name => ({ name: name, count: genres[name] }))
        sum.best   = sum.titles.filter(t => t.score && t.percent >= 60 && t.card).sort((a, b) => b.score - a.score)[0]

        let rated = sum.titles.filter(t => t.score)

        sum.average = rated.length > 2 ? Math.round(rated.reduce((a, t) => a + t.score, 0) / rated.length * 10) / 10 : 0

        done(sum)
    })
}

/* ——— Экраны ——— */

function person(sum){
    if(sum.night > sum.time * 0.5)  return ['Полуночник', 'Больше половины времени вы смотрели после десяти вечера']
    if(sum.serial > sum.time * 0.8) return ['Сериальный марафонец', 'Сериалы заняли почти всё ваше время у экрана']
    if(sum.week[0] + sum.week[6] > sum.time * 0.6) return ['Зритель выходного дня', 'Главное кино у вас случалось в субботу и воскресенье']

    return (sum.genres[0] && PERSON[sum.genres[0].name]) || ['Киноман на все случаи', 'Вы смотрели понемногу всего']
}

function name(t){
    return t.card ? t.card.title || t.card.name || '' : ''
}

function hours(time){
    let h = Math.round(time / 3600)

    return h ? spaced(h) + ' ' + plural(h, 'час', 'часа', 'часов') : human(time)
}

function big(number, label){
    return '<div class="lg-year__big"><b>' + number + '</b><span>' + label + '</span></div>'
}

function slides(sum){
    let named = sum.titles.filter(t => name(t))
    let pics  = named.filter(t => t.card.backdrop_path)
    let pic   = n => pics.length ? pics[n % pics.length].card.backdrop_path : ''
    let out   = []
    let who   = person(sum)
    let late  = now().getFullYear() == sum.year

    out.push({ pic: pic(0), html: '<div class="lg-year__small">Итоги года</div><div class="lg-year__number">' + sum.year + '</div><div class="lg-year__text">Каким он был у вас в кино' + (late ? '. Считаем всё, что успели посмотреть к сегодняшнему дню' : '') + '</div>' })

    let h     = Math.round(sum.time / 3600)
    let days  = Math.floor(sum.time / 86400)
    let ship  = Math.floor(sum.time / 11640)

    out.push({ pic: pic(1), html: '<div class="lg-year__small">Вы провели за просмотром</div>' + (h ? big(spaced(h), plural(h, 'час', 'часа', 'часов')) : big(Math.round(sum.time / 60), 'мин')) +
        '<div class="lg-year__text">' + (days > 1 ? 'Это ' + days + ' ' + plural(days, 'целый день', 'целых дня', 'целых дней') + ' без перерыва. ' : '') + (ship > 1 ? 'За это время «Титаник» утонул бы ' + ship + ' ' + plural(ship, 'раз', 'раза', 'раз') : '') + '</div>' })

    let parts = []

    if(sum.films)    parts.push(big(sum.films, plural(sum.films, 'фильм', 'фильма', 'фильмов')))
    if(sum.series)   parts.push(big(sum.series, plural(sum.series, 'сериал', 'сериала', 'сериалов')))
    if(sum.episodes) parts.push(big(sum.episodes, plural(sum.episodes, 'серия', 'серии', 'серий')))

    if(parts.length) out.push({ pic: pic(2), html: '<div class="lg-year__small">Вы посмотрели</div><div class="lg-year__row">' + parts.join('') + '</div>' })

    if(named.length) out.push({ pic: named[0].card.backdrop_path, html: '<div class="lg-year__small">Больше всего времени</div><div class="lg-year__list">' + named.slice(0, 5).map((t, i) =>
        '<div><i>' + (i + 1) + '</i><b>' + esc(name(t)) + '</b><span>' + human(t.time) + (t.type == 'tv' && t.parts ? ', ' + t.parts + ' ' + plural(t.parts, 'серия', 'серии', 'серий') : '') + '</span></div>').join('') + '</div>' })

    if(sum.genres.length > 1){
        let most = sum.genres[0].count

        out.push({ pic: pic(3), html: '<div class="lg-year__small">Любимые жанры</div><div class="lg-year__bars">' + sum.genres.map((g, i) =>
            '<div class="lg-year__bar' + (i ? '' : ' lg-year__bar--top') + '"><span>' + g.name + '</span><div><i style="width:' + Math.max(4, g.count / most * 100) + '%"></i></div><b>' + g.count + '</b></div>').join('') + '</div><div class="lg-year__note">Сколько фильмов и сериалов. У одного может быть несколько жанров</div>' })
    }

    let max   = Math.max.apply(null, sum.months)
    let month = sum.months.indexOf(max)
    let day   = sum.week.indexOf(Math.max.apply(null, sum.week))

    if(sum.months.filter(m => m).length > 1) out.push({ pic: pic(4), html: '<div class="lg-year__small">Самый киношный месяц</div><div class="lg-year__title">' + MONTHS[month].charAt(0).toUpperCase() + MONTHS[month].slice(1) + ', ' + hours(max) + '</div><div class="lg-year__months">' +
        sum.months.map((m, i) => '<div class="' + (i == month ? 'lg-year__month--top' : '') + '"><div><i style="height:' + (m ? Math.max(3, m / max * 100) : 0) + '%"></i></div><span>' + MONTHS[i].slice(0, 3) + '</span></div>').join('') +
        '</div><div class="lg-year__text">Чаще всего вы смотрели ' + WEEK[day] + '</div>' })

    if(sum.best) out.push({ pic: sum.best.card.backdrop_path, html: '<div class="lg-year__small">Лучшее из того, что вы видели</div><div class="lg-year__title">' + esc(name(sum.best)) + '</div><div class="lg-score lg-score--big">' + icons10(sum.best.score) + '<b>' + sum.best.score.toFixed(1) + '</b><span>' + verdict(sum.best.score) + '</span></div>' +
        (sum.average ? '<div class="lg-year__text">Средняя оценка всего, что вы выбирали: ' + sum.average.toFixed(1) + (sum.average >= 7 ? '. У вас хороший вкус' : '') + '</div>' : '') })

    out.push({ pic: pic(5), snow: true, html: '<div class="lg-year__small">В ' + sum.year + ' году вы</div><div class="lg-year__title">' + who[0] + '</div><div class="lg-year__text">' + who[1] + '</div>' +
        '<div class="lg-year__sum">' + [hours(sum.time), sum.films ? sum.films + ' ' + plural(sum.films, 'фильм', 'фильма', 'фильмов') : '', sum.episodes ? sum.episodes + ' ' + plural(sum.episodes, 'серия', 'серии', 'серий') : ''].filter(a => a).map(a => '<span>' + a + '</span>').join('') + '</div>' +
        '<div class="lg-year__text">' + (now().getMonth() > 9 || now().getMonth() == 0 ? 'Пусть в ' + (sum.year + 1) + '-м будет ещё больше хорошего кино' : 'Год ещё не закончился, продолжение следует') + '</div>' })

    return out
}

let opened = false

export function yearShow(back){
    if(opened) return

    let from = back || Lampa.Controller.enabled().name
    let year = yearNumber()
    let pos  = 0
    let list = null
    let fall = null
    let last = ''

    // из меню возвращаемся на страницу, а не в открытое меню
    if(from == 'menu' || from == 'select' || from == 'settings_component') from = 'content'

    let html = dom('<div class="lg-year"><div class="lg-year__pic"></div><div class="lg-year__shade"></div><div class="lg-year__steps"></div><div class="lg-year__body"><div class="lg-year__small">Считаю ваш ' + year + ' год…</div></div><div class="lg-year__hint"></div><div class="lg-year__tap selector"></div></div>')
    let find = name => html.querySelector('.lg-year__' + name)

    let close = () => {
        if(!opened) return

        opened = false

        if(fall) fall.stop()

        html.classList.remove('lg-year--show')

        Lampa.Controller.toggle(from)

        setTimeout(() => { if(html.parentNode) html.parentNode.removeChild(html) }, 400)
    }

    let picture = path => {
        if(!path || path == last) return

        last = path

        find('pic').classList.remove('lg-show')

        pull(image(path, frameSize()), (img, url) => {
            if(path != last) return

            find('pic').style.backgroundImage = 'url("' + url + '")'
            find('pic').classList.add('lg-show')
        })
    }

    let draw = () => {
        let s    = list[pos]
        let body = dom('<div class="lg-year__body">' + s.html + '</div>')

        html.replaceChild(body, find('body'))

        // длинные числа и полосы появляются после первого кадра
        setTimeout(() => body.classList.add('lg-year__body--in'), 40)

        picture(s.pic)

        find('steps').innerHTML  = list.length > 1 ? list.map((a, i) => '<i class="' + (i <= pos ? 'lg-on' : '') + '"></i>').join('') : ''
        find('hint').textContent = pos < list.length - 1 ? (isTv() ? 'Дальше: вправо или ОК' : 'Дальше: нажмите на экран') : (isTv() ? 'ОК — закрыть' : 'Нажмите, чтобы закрыть')

        if(s.snow && !fall) fall = snow(html, 90)
    }

    let move = step => {
        if(!list) return

        let to = pos + step

        if(to >= list.length) return close()
        if(to < 0) return

        pos = to

        draw()
    }

    opened = true

    Lampa.Storage.set('lg_year_told', year)

    $(find('tap')).on('hover:enter', () => move(1))

    document.body.appendChild(html)

    setTimeout(() => html.classList.add('lg-year--show'), 40)

    Lampa.Controller.add('lg_year', {
        toggle: () => {
            Lampa.Controller.collectionSet(html)
            Lampa.Controller.collectionFocus(find('tap'), html)
        },
        right: () => { if(list && pos < list.length - 1) move(1) },
        left: () => move(-1),
        up: () => {},
        down: () => {},
        back: close
    })

    Lampa.Controller.toggle('lg_year')

    let ready = yearReady()

    let show = a => {
        if(!opened) return

        list = a

        draw()
    }

    setTimeout(() => {
        if(!ready) return show([{ html: '<div class="lg-year__small">Итоги ' + year + ' года</div><div class="lg-year__title">Пока мало просмотров</div><div class="lg-year__text">Посмотрите несколько фильмов или серий, и здесь появятся часы, любимые жанры и лучшее за год</div>' }])

        count(year, sum => show(slides(sum)))
    }, 350)
}

export function initYear(){
    let button = Lampa.Menu.addButton(icons.year, 'Итоги года', () => yearShow('content'))

    button.attr('data-action', 'lg_year')

    // один раз за сезон говорим, где лежат итоги
    if(!yearSeason() || Lampa.Storage.get('lg_year_told', '') == yearNumber()) return

    let tries = 0
    let wait  = setInterval(() => {
        if(++tries > 60) return clearInterval(wait)
        if(opened || Lampa.Player.opened() || document.querySelector('.modal,.lg-greet,.lg-guide,.activity--load,.noty--visible') || ['content', 'items_line', 'main'].indexOf(Lampa.Controller.enabled().name) < 0) return

        clearInterval(wait)

        if(!yearReady()) return

        Lampa.Storage.set('lg_year_told', yearNumber())
        Lampa.Noty.show('Готовы ваши итоги ' + yearNumber() + ' года. Меню слева, «Итоги года»', { time: 9000 })
    }, 2500)
}
