/* Настройки, время и форматирование */

export const PREFIX = 'lg_'

export function opt(name){
    let value = Lampa.Storage.field(PREFIX + name)

    if(value === 'true')  return true
    if(value === 'false') return false

    return value
}

/** gtv — как Google TV, kino — онлайн-кинотеатр, glass — жидкое стекло, classic — обычная Lampa */
export function look(){
    return opt('style') || 'gtv'
}

/** Плоские оформления: без размытия и преломления */
export function kino(){
    return look() != 'glass'
}

export function classic(){
    return look() == 'classic'
}

/** Слабый телевизор: кадры поменьше, ничего не грузим заранее */
export function weak(){
    let ua     = navigator.userAgent
    let tizen  = ua.match(/Tizen (\d+)/)
    let chrome = ua.match(/Chrom(?:e|ium)\/(\d+)/)

    return Boolean(Lampa.Storage.get('lg_slow', 'false')) || Boolean(tizen && tizen[1] < 6) || Boolean(Lampa.Platform.tv() && chrome && chrome[1] < 80)
}

export function isTv(){
    return Lampa.Platform.screen('tv') && !document.body.classList.contains('true--mobile') && !document.body.classList.contains('light--version')
}

/** Время с учётом сдвига из настроек Lampa: на части телевизоров часы стоят неверно */
export function now(plus){
    let shift = parseInt((Lampa.Storage.field('time_offset') || 'n0').toString().replace('n', '')) || 0

    return new Date(Date.now() + shift * 3600000 + (plus || 0) * 1000)
}

export function two(n){
    return (n < 10 ? '0' : '') + n
}

export function clock(date){
    return two(date.getHours()) + ':' + two(date.getMinutes())
}

const DAYS   = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота']
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']

export function dateLine(date){
    return DAYS[date.getDay()] + ', ' + date.getDate() + ' ' + MONTHS[date.getMonth()]
}

export function dateFull(date){
    return date.getDate() + ' ' + MONTHS[date.getMonth()] + ' ' + date.getFullYear()
}

export function dayShort(date){
    return ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][date.getDay()]
}

export function plural(n, one, few, many){
    let a = Math.abs(n) % 100
    let b = a % 10

    if(a > 10 && a < 20) return many
    if(b > 1 && b < 5)   return few
    if(b == 1)           return one

    return many
}

/** 5400 -> «1 ч 30 мин» */
export function human(seconds){
    let total = Math.max(1, Math.round(seconds / 60))
    let h = Math.floor(total / 60)
    let m = total % 60

    return (h ? h + ' ч' : '') + (h && m ? ' ' : '') + (m || !h ? m + ' мин' : '')
}

/** 3725 -> «1:02:05» */
export function timer(seconds){
    let s = Math.max(0, Math.floor(seconds || 0))
    let h = Math.floor(s / 3600)
    let m = Math.floor(s % 3600 / 60)

    return (h ? h + ':' + two(m) : m) + ':' + two(s % 60)
}

export function spaced(n){
    return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
}

export function money(n){
    if(n >= 1e9) return '$' + (n / 1e9).toFixed(n >= 1e10 ? 1 : 2).replace(/\.?0+$/, '').replace('.', ',') + ' млрд'
    if(n >= 1e6) return '$' + (n / 1e6).toFixed(n >= 1e8 ? 0 : 1).replace(/\.0$/, '').replace('.', ',') + ' млн'

    return '$' + spaced(n)
}

export function esc(text){
    return (text === undefined || text === null ? '' : text + '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Элемент из HTML-строки */
export function dom(html){
    let box = document.createElement('div')

    box.innerHTML = html.trim()

    return box.firstChild
}

export function shuffle(list){
    let out = list.slice()

    for(let i = out.length - 1; i > 0; i--){
        let j = Math.floor(Math.random() * (i + 1))
        let t = out[i]

        out[i] = out[j]
        out[j] = t
    }

    return out
}

export function clean(text){
    return (text || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
}
