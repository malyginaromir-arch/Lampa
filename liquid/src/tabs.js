/* Вкладки сверху, как в Google TV. Меню слева остаётся прежним: вкладки только сокращают путь */
import { opt, isTv, classic } from './env'
import { lastPlan, go } from './go'
import { icon } from './ui'

let html, now = ''

const TABS = [
    ['go', 'Продолжить'],
    ['main', 'Для вас'],
    ['movie', 'Фильмы'],
    ['tv', 'Сериалы'],
    ['picks', 'Подборки'],
    ['live', 'Телевидение']
]

function where(object){
    if(!object) return ''
    if(object.component == 'main') return 'main'
    if(object.component == 'lg_tv') return 'live'
    if(object.component == 'lg_picks') return 'picks'
    if(object.component == 'category') return object.genres ? 'other' : object.url == 'movie' || object.url == 'tv' ? object.url : 'other'

    return ''
}

function press(name){
    if(name == 'go') return go(lastPlan())
    if(name == now)  return Lampa.Controller.toggle('content')

    if(name == 'live')  return Lampa.Activity.push({ url: '', title: 'Телевидение', component: 'lg_tv', page: 1 })
    if(name == 'picks') return Lampa.Activity.push({ url: '', title: 'Подборки', component: 'lg_picks', page: 1 })

    // те же пункты, что и в меню слева
    let item = $('.menu .menu__item[data-action="' + name + '"]')

    if(item.length) return item.eq(0).trigger('hover:enter')

    let source = Lampa.Storage.field('source')

    Lampa.Activity.push(name == 'main' ? { url: '', title: 'Главная', component: 'main', source: source, page: 1 } : { url: name, title: name == 'tv' ? 'Сериалы' : 'Фильмы', component: 'category', source: source, page: 1 })
}

export function tabs(object){
    if(!html) return

    now = opt('tabs') && isTv() && !classic() ? where(object) : ''

    document.body.classList.toggle('lg-tabbed', Boolean(now))

    let list = html.children

    for(let i = 0; i < list.length; i++){
        let name = list[i].getAttribute('data-name')

        list[i].classList.toggle('lg-tab--on', name == now)

        if(name == 'go'){
            let empty = !now || !lastPlan()

            list[i].classList.toggle('hide', empty)
            document.body.classList.toggle('lg-tabbed--go', !empty)
        }
    }
}

export function initTabs(){
    let title = Lampa.Head.render(true).querySelector('.head__title')

    if(!title) return

    html = document.createElement('div')

    html.className = 'lg-tabs'
    html.innerHTML = TABS.map(t => '<div class="lg-tab selector" data-name="' + t[0] + '">' + (t[0] == 'go' ? icon('go') : '') + '<span>' + t[1] + '</span></div>').join('')

    title.parentNode.insertBefore(html, title.nextSibling)

    for(let i = 0; i < html.children.length; i++) $(html.children[i]).on('hover:enter', () => press(html.children[i].getAttribute('data-name')))

    tabs(Lampa.Activity.active())
}
