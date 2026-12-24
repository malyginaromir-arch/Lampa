/* Подписка CUB: до какого числа, сколько осталось, и напоминание, когда она подходит к концу */
import { now, dateFull, plural } from './env'

const DAY  = 86400000
const SOON = 7

let asked = 0

/** Срок приходит числом, строкой с числом или датой */
function moment(value){
    let n = /^\d+(\.\d+)?$/.test(value + '') ? parseFloat(value) : Date.parse(value)

    if(!n || isNaN(n)) return 0

    return n < 1e11 ? n * 1000 : n
}

/** { signed, title, text, badge, soon, unknown, days } */
export function subscription(){
    let permit = (Lampa.Account && Lampa.Account.Permit) || {}
    let user   = permit.user || {}

    if(!permit.token) return { signed: false, title: 'Аккаунт CUB', text: 'Войти в аккаунт' }

    // данных о человеке ещё нет: не говорим, что подписки нет
    if(!user.id) return { signed: true, unknown: true, title: 'Подписка CUB', text: 'CUB не ответил. Нажмите, чтобы узнать срок' }

    let end  = moment(user.premium)
    let left = end - now().getTime()

    if(!end) return { signed: true, title: 'CUB Premium не подключён', days: 0 }
    if(left <= 0) return { signed: true, title: 'CUB Premium закончился ' + dateFull(new Date(end)).replace(' ' + now().getFullYear(), ''), days: 0, soon: true, badge: 'Продлить' }

    // по числам календаря, чтобы остаток сходился с датой
    let midnight = time => new Date(new Date(time).setHours(0, 0, 0, 0)).getTime()
    let days     = Math.round((midnight(end) - midnight(now().getTime())) / DAY)

    return {
        signed: true,
        days: days,
        soon: days < SOON,
        title: 'CUB Premium до ' + dateFull(new Date(end)),
        badge: days ? days + ' ' + plural(days, 'день', 'дня', 'дней') : 'Последний день'
    }
}

/** Свежие данные: продлили на сайте — телевизор узнает, когда откроют меню */
export function renew(loud){
    if(!Lampa.Account || !Lampa.Account.updateUser || !(Lampa.Account.Permit || {}).token) return
    if(!loud && Date.now() - asked < 600000) return

    asked = Date.now()

    Lampa.Account.updateUser()

    if(!loud) return

    Lampa.Noty.show('Спрашиваю у CUB')

    setTimeout(() => { if(subscription().unknown) Lampa.Noty.show('CUB не отвечает. Попробуйте позже') }, 9000)
}

/** За неделю до конца напоминаем раз в день */
export function initSubscription(){
    let tries = 0
    let wait  = setInterval(() => {
        if(++tries > 40) return clearInterval(wait)
        if(Lampa.Player.opened() || document.querySelector('.modal,.lg-greet,.lg-guide,.lg-year,.activity--load,.noty--visible')) return

        let plan = subscription()

        if(plan.unknown) return

        clearInterval(wait)

        if(!plan.soon || !plan.days && plan.badge == 'Продлить' && Lampa.Storage.get('lg_sub_over', '') == plan.title) return

        let today = dateFull(now())

        if(Lampa.Storage.get('lg_sub_told', '') == today) return

        Lampa.Storage.set('lg_sub_told', today)

        // о закончившейся говорим один раз
        if(plan.badge == 'Продлить') Lampa.Storage.set('lg_sub_over', plan.title)

        Lampa.Noty.show(plan.title + (plan.badge == 'Продлить' ? '' : plan.days ? '. Осталось: ' + plan.badge : '. Сегодня последний день'), { time: 8000 })
    }, 3000)
}
