/*
 * Общая оценка: одна цифра из всех известных и ответ, смотреть или нет.
 * Десять значков меняются по праздникам: снежинки, маски, сердечки. В обычные дни звёзды.
 */
import { opt, now } from './env'

// Кинопоиску и IMDb верим больше: там голосов больше, чем на Иви
const WEIGHT = { kp: 3, imdb: 3, tmdb: 2, ivi: 1 }

/* Рисунки 24×24. {c} — цвет значка; у пустых тот же рисунок, но блёклый */
const ART = {
    star: '<path fill="{c}" d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3 1.8 9.3l7.1-.9z"/>',
    snow: '<g fill="none" stroke="{c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17M9.3 3.6L12 6.2l2.7-2.6M9.3 20.4l2.7-2.6 2.7 2.6M3.2 11l3.6-1-1-3.6M20.8 13l-3.6 1 1 3.6M20.8 11l-3.6-1 1-3.6M3.2 13l3.6 1-1 3.6"/></g>',
    mask: '<path fill="{c}" fill-rule="evenodd" d="M12 1.2c4.7 0 7.2 3.3 7.2 7.8 0 4.2-1.9 6.4-2.8 9.5-.7 2.5-2 4.3-4.4 4.3s-3.7-1.8-4.4-4.3C6.700 15.400 4.800 13.200 4.800 9c0-4.500 2.500-7.800 7.200-7.800zM10.900 8.300c.4 2-.5 4-2 4.200-1.500.2-2.200-1.300-1.900-2.900.3-1.800 1.400-3.200 2.600-3.200.7 0 1.100.7 1.300 1.900zM13.100 8.300c-.4 2 .5 4 2 4.200 1.500.2 2.200-1.300 1.900-2.900-.3-1.800-1.400-3.200-2.600-3.200-.7 0-1.100.7-1.300 1.900zM12 13.800c-1.500 0-2.100 1.600-2.100 3.200s.8 3.300 2.100 3.300 2.100-1.700 2.100-3.300-.6-3.200-2.100-3.200z"/>',
    heart: '<path fill="{c}" d="M12 21.300C5.500 16.200 2 12.800 2 8.700 2 5.600 4.400 3.300 7.300 3.300c1.900 0 3.600 1 4.700 2.600 1.100-1.600 2.800-2.600 4.700-2.600C19.600 3.300 22 5.600 22 8.700c0 4.100-3.500 7.500-10 12.600z"/>',
    tulip: '<path fill="{c}" d="M6.200 3.200c1.700.5 2.900 1.500 3.600 2.700L12 2.200l2.200 3.700c.7-1.200 1.900-2.200 3.600-2.700.6 5.600-.7 9.800-4.800 10.600v3.400c1.200-2 3.100-3.100 5.900-3.200-.4 3.800-2.700 6.200-5.900 6.700v1.500h-2v-1.500c-3.200-.5-5.500-2.900-5.900-6.700 2.800.1 4.700 1.200 5.900 3.200v-3.400C6.900 13 5.600 8.800 6.200 3.200z"/>',
    rocket: '<path fill="{c}" fill-rule="evenodd" d="M12 1.200c3.300 2.700 4.800 6.200 4.700 10.400l3.100 3.500v4.700l-4.500-2.300H8.700l-4.500 2.300v-4.700l3.100-3.500C7.200 7.400 8.700 3.900 12 1.200zM12 7a2.300 2.300 0 1 0 0 4.600A2.300 2.300 0 0 0 12 7zM9.700 18.900h4.600L12 23z"/>',
    egg: '<path fill="{c}" fill-rule="evenodd" d="M12 1.500c4 0 7.500 6.600 7.500 11.800 0 5.300-3.200 9.200-7.500 9.200s-7.500-3.900-7.500-9.200C4.500 8.100 8 1.500 12 1.500zM5.900 11.400l3 2.200 3.100-2.200 3.100 2.200 3-2.200.3 2.300-3.300 2.400-3.100-2.200-3.100 2.200-3.300-2.400z"/>',
    daisy: '<g fill="{c}"><path fill-rule="evenodd" d="M12 1.500c2 0 3.200 1.800 2.900 4.100 1.800-1.400 4-1.300 5 .4 1 1.700 0 3.700-2.100 4.500v3c2.100.8 3.100 2.800 2.100 4.500-1 1.700-3.200 1.800-5 .4.300 2.300-.9 4.100-2.900 4.100s-3.200-1.800-2.900-4.100c-1.800 1.400-4 1.300-5-.4-1-1.700 0-3.700 2.100-4.500v-3C4.100 9.700 3.100 7.700 4.100 6c1-1.700 3.200-1.800 5-.4C8.800 3.300 10 1.500 12 1.500zm0 7.200a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600z"/></g>',
    balloon: '<path fill="{c}" d="M12 1.500c4.200 0 7.300 3.200 7.300 7.400 0 4-3 7.700-6.300 8.500l1 1.800h-1.200c-.1 1.300.7 1.800.4 3.300h-1.700c.4-1.500-.4-1.900-.3-3.300H10l1-1.800C7.700 16.600 4.700 12.900 4.700 8.900c0-4.200 3.100-7.400 7.300-7.400z"/>',
    bell: '<path fill="{c}" d="M12 1.500c.9 0 1.600.7 1.600 1.600v.6c2.900.7 4.700 3.100 4.700 6.300 0 5 1.900 6.400 2.700 7.800H3c.8-1.400 2.700-2.800 2.700-7.800 0-3.200 1.800-5.600 4.700-6.300v-.6c0-.9.7-1.600 1.600-1.600zM9.300 19.300h5.400c0 1.800-1.200 3.200-2.700 3.200s-2.700-1.400-2.700-3.200z"/>'
}

/* one — «8.4 снежинки», many — «8 снежинок» */
const LOOK = {
    star:    { art: 'star',    color: '#ffc83d', one: 'звезды',    many: 'звёзд' },
    snow:    { art: 'snow',    color: '#a9dcff', one: 'снежинки',  many: 'снежинок' },
    mask:    { art: 'mask',    color: '#ffffff', one: 'маски',     many: 'масок' },
    heart:   { art: 'heart',   color: '#ff5d7a', one: 'сердечка',  many: 'сердечек' },
    tulip:   { art: 'tulip',   color: '#ff8fb8', one: 'тюльпана',  many: 'тюльпанов' },
    rocket:  { art: 'rocket',  color: '#8fc2ff', one: 'ракеты',    many: 'ракет' },
    egg:     { art: 'egg',     color: '#ffb45e', one: 'яйца',      many: 'яиц' },
    blossom: { art: 'daisy',   color: '#ffb3d1', one: 'цветка',    many: 'цветков' },
    balloon: { art: 'balloon', color: '#ff7a59', one: 'шарика',    many: 'шариков' },
    daisy:   { art: 'daisy',   color: '#ffe27a', one: 'ромашки',   many: 'ромашек' },
    bell:    { art: 'bell',    color: '#ffd25e', one: 'звонка',    many: 'звонков' }
}

/** Православная Пасха по новому календарю */
function easter(year){
    let d = (19 * (year % 19) + 15) % 30
    let e = (2 * (year % 4) + 4 * (year % 7) - d + 34) % 7
    let n = d + e + 114

    // по старому календарю, в этом веке разница 13 дней
    return new Date(year, Math.floor(n / 31) - 1, n % 31 + 1 + 13)
}

/** Какие значки сегодня */
export function festive(date){
    let d    = date || now()
    let day  = (d.getMonth() + 1) * 100 + d.getDate()
    let from = (a, b) => day >= a && day <= b

    if(day >= 1210 || day <= 114) return 'snow'
    if(from(1020, 1101)) return 'mask'
    if(from(210, 214))   return 'heart'
    if(from(301, 309))   return 'tulip'

    let left = (easter(d.getFullYear()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000

    if(left > -1.5 && left < 6.5) return 'egg'

    if(from(410, 412)) return 'rocket'
    if(from(501, 510)) return 'blossom'
    if(from(601, 602)) return 'balloon'
    if(from(620, 625)) return 'daisy'
    if(from(831, 903)) return 'bell'

    return 'star'
}

function look(){
    return LOOK[opt('score') == 'star' ? 'star' : festive()]
}

/** 0 — оценок пока нет или их слишком мало */
export function score(card, m){
    let sum  = 0
    let all  = 0
    let only = !m.kp && !m.imdb && !m.ivi

    if(only && card && card.vote_count !== undefined && card.vote_count < 10) return 0

    for(let name in WEIGHT) if(m[name]){
        sum += m[name] * WEIGHT[name]
        all += WEIGHT[name]
    }

    return all ? Math.round(sum / all * 10) / 10 : 0
}

export function verdict(value){
    return value >= 8 ? 'Обязательно смотреть' : value >= 7 ? 'Стоит посмотреть' : value >= 6 ? 'Можно посмотреть' : value >= 5 ? 'На любителя' : 'Можно пропустить'
}

function paint(art, color){
    return 'url(&quot;data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">' + ART[art].replace(/{c}/g, color) + '</svg>').replace(/'/g, '%27') + '&quot;)'
}

/** Десять значков, закрашенных на величину оценки */
export function icons10(value){
    let l = look()

    return '<span class="lg-ten"><i style="background-image:' + paint(l.art, 'rgba(255,255,255,.22)') + '"></i><i style="background-image:' + paint(l.art, l.color) + ';width:' + value * 10 + '%"></i></span>'
}

export function scoreHtml(card, m, full){
    let value = opt('score') == 'off' ? 0 : score(card, m)

    if(!value) return ''

    let l    = look()
    let text = value % 1 ? value.toFixed(1) + ' ' + l.one : value + ' ' + l.many

    return icons10(value) + (full ? '<b>' + text + ' из 10</b>' : '<b>' + value.toFixed(1) + '</b>') + '<span>' + verdict(value) + '</span>'
}
