/* Факты: о фильме — из его же данных и из «Интересных фактов» CUB, остальные — проверенная подборка о кино */
import { opt, now, plural, human, money, spaced, clean, shuffle } from './env'
import { kind, runtime } from './details'

const CINEMA = [
    ['Первый сеанс', '28 декабря 1895 года братья Люмьер провели первый платный киносеанс — в подвале «Гран-кафе» на бульваре Капуцинок в Париже.'],
    ['24 кадра', 'Скорость 24 кадра в секунду стала стандартом в конце 1920-х, когда в кино пришёл звук.'],
    ['Первый «Оскар»', 'Первая церемония «Оскара» в 1929 году уложилась примерно в 15 минут. Победителей объявили заранее, за три месяца.'],
    ['Рекорд на троих', '«Бен-Гур», «Титаник» и «Возвращение короля» делят рекорд: у каждого по 11 «Оскаров».'],
    ['Крик Вильгельма', 'Один и тот же крик, записанный для вестерна 1951 года, звучит в «Звёздных войнах», «Индиане Джонсе» и ещё сотнях фильмов.'],
    ['Голос тираннозавра', 'Рёв тираннозавра в «Парке Юрского периода» собрали из голосов слонёнка, тигра и аллигатора.'],
    ['Код Матрицы', 'Дизайнер Саймон Уайтли рассказывал, что зелёные символы «Матрицы» взял из рецептов суши в кулинарной книге жены.'],
    ['Шоколадная кровь', 'В чёрно-белом «Психо» кровь в сцене в душе — это шоколадный сироп: так она лучше смотрелась на плёнке.'],
    ['Гул светового меча', 'Звук светового меча получился из гудения старого кинопроектора и помех от кинескопа телевизора.'],
    ['Наш «Оскар»', '«Война и мир» Сергея Бондарчука получила «Оскар» за лучший фильм на иностранном языке в 1969 году.'],
    ['Москва не верит', '«Москва слезам не верит» взяла «Оскар» в 1981 году.'],
    ['Семь маленьких', 'За «Белоснежку» Уолт Дисней получил особый «Оскар»: одну большую статуэтку и семь маленьких.'],
    ['Новогодняя премьера', '«Иронию судьбы» впервые показали вечером 1 января 1976 года.'],
    ['Всё на компьютере', '«История игрушек» 1995 года — первый полнометражный фильм, целиком созданный на компьютере.'],
    ['Без статуэтки', 'Альфред Хичкок пять раз номинировался на «Оскар» за режиссуру и ни разу его не выиграл.'],
    ['Красный флаг', 'В чёрно-белом «Броненосце «Потёмкин» красный флаг раскрашивали прямо на плёнке, кадр за кадром.'],
    ['Фильм в фильме', 'Гангстерский фильм, который Кевин смотрит в «Один дома», не настоящий: его сняли специально для картины.'],
    ['Путь из провала', '«Побег из Шоушенка» в первом прокате не окупил бюджет. Любимым его сделали видеокассеты и телевидение.'],
    ['Молчание — золото', '«Артист» 2011 года почти без слов получил «Оскар» как лучший фильм года.'],
    ['Двадцать лет спустя', 'Чарли Чаплин получил «Оскар» за музыку к «Огням рампы» в 1973 году, хотя фильм вышел в 1952-м.']
]

export function cinemaFacts(){
    return shuffle(CINEMA).map(f => ({ label: f[0], text: f[1] }))
}

export function movieFacts(info, card){
    let out  = []

    if(!info) return out

    let tv    = (info.lg_type || kind(card || info)) == 'tv'
    let date  = info.release_date || info.first_air_date || ''
    let today = now()
    let crew  = (info.credits && info.credits.crew) || []
    let cast  = (info.credits && info.credits.cast) || []
    let add   = (label, text) => out.push({ label: label, text: text, own: true })

    if(info.revenue > 1e6 && info.budget > 1e6){
        let ratio = Math.round(info.revenue / info.budget * 10) / 10
        let whole = ratio % 1 === 0
        let times = (ratio + '').replace('.', ',') + ' ' + (whole ? plural(ratio, 'раз', 'раза', 'раз') : 'раза')

        add('Касса', 'Собрал в мире ' + money(info.revenue) + ' при бюджете ' + money(info.budget) + (ratio >= 2 ? '. Это в ' + times + ' больше.' : '.'))
    }
    else if(info.budget > 1e6) add('Бюджет', 'На съёмки потратили ' + money(info.budget) + '.')

    if(/^\d{4}-\d\d-\d\d$/.test(date)){
        let d     = new Date(date.replace(/-/g, '/'))
        let same  = d.getDate() == today.getDate() && d.getMonth() == today.getMonth()
        let years = today.getFullYear() - d.getFullYear()

        if(d.getMonth() > today.getMonth() || (d.getMonth() == today.getMonth() && d.getDate() > today.getDate())) years--

        if(years > 0) add(same ? 'Сегодня юбилей' : 'Премьера',
            (same ? 'Ровно ' : 'Мировая премьера была ') + years + ' ' + plural(years, 'год', 'года', 'лет') + ' назад' +
            (same ? ' состоялась премьера.' : ': ' + d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).replace(' г.', ' года') + '.'))
    }

    let director = crew.filter(c => c.job == 'Director')[0] || (info.created_by && info.created_by[0])

    if(director) out.push({ label: tv && info.created_by && info.created_by[0] ? 'Автор сериала' : 'Режиссёр', text: director.name, face: director.profile_path, own: true, person: true })

    cast.slice(0, 4).forEach(p => {
        if(p.character) out.push({ label: 'В ролях', text: p.name, sub: p.character, face: p.profile_path, own: true, person: true })
    })

    if(!tv && info.runtime > 60) add('Хронометраж', human(info.runtime * 60) + ' — это ' + spaced(info.runtime * 60 * 24) + ' кадров при 24 кадрах в секунду.')

    if(tv && info.number_of_episodes > 1){
        let one = runtime(info)

        add('Марафон', info.number_of_seasons + ' ' + plural(info.number_of_seasons, 'сезон', 'сезона', 'сезонов') + ', ' +
            info.number_of_episodes + ' ' + plural(info.number_of_episodes, 'серия', 'серии', 'серий') +
            (one ? '. Подряд — около ' + human(one * info.number_of_episodes) + '.' : '.'))
    }

    if(info.vote_count > 500) add('Оценка зрителей', (info.vote_average || 0).toFixed(1).replace('.', ',') + ' из 10. Проголосовали ' + spaced(info.vote_count) + ' ' + plural(info.vote_count, 'человек', 'человека', 'человек') + ' на TMDB.')

    let companies = (info.production_companies || []).slice(0, 3).map(c => c.name)

    if(companies.length > 1) add('Снимали', companies.join(', ') + '.')

    return out
}

/** Текст фактов CUB приходит в markdown: берём пункты списка или абзацы */
export function splitText(text){
    let lines = (text || '').split(/\n+/)
        .filter(l => !/^\s*#/.test(l))
        .map(l => clean(l.replace(/^\s*([-*•]|\d+[.)])\s+/, '').replace(/[*_`]+/g, '')))
        .filter(l => l.length > 30)

    return lines.filter(l => l.length < 330).slice(0, 12)
}

/**
 * «Интересные факты» — функция подписки CUB. Берём из того же кэша, что и сама Lampa,
 * и запрашиваем один раз на фильм, если есть Premium и это разрешено в настройках
 */
export function cubFacts(card, done){
    let type = card && (card.name ? 'tv' : 'movie')
    let key  = card && ['facts', card.id, type].join('_')

    if(!card || !card.id || !Lampa.Cache) return done([])

    let ready = text => done(splitText(text).map(t => ({ label: 'Интересный факт', text: t, own: true })))

    let ask = () => {
        if(!opt('ai') || !Lampa.Account.hasPremium() || !Lampa.Account.Api || !Lampa.Account.Api.load) return done([])

        Lampa.Account.Api.load('ai/generate/facts/' + card.id + '/' + type, { timeout: 60000 }).then(r => {
            if(!r || !r.text) return done([])

            try{ Lampa.Cache.rewriteData('other', key, r.text).catch(() => {}) } catch(e){}

            ready(r.text)
        }).catch(() => done([]))
    }

    Lampa.Cache.getData('other', key).then(text => text ? ready(text) : ask()).catch(ask)
}
