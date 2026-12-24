/* Короткое меню слева: только нужное. Остальное лежит в пункте «Ещё», ничего не удаляется */
import { opt, classic } from './env'
import icons from './icons'
import { yearSeason } from './year'

const MAIN = ['main', 'movie', 'tv', 'cartoon', 'lg_picks', 'lg_tv', 'favorite', 'history', 'lg_year', 'lg_more', 'settings']

// ни в меню, ни в «Ещё»
const GONE = ['anime', 'console', 'edit']

let more, timer

function items(){
    return $('.menu .menu__item').toArray()
}

function action(item){
    return item.getAttribute('data-action') || ''
}

/** Место пункта в коротком меню, -1 — в «Ещё» */
function spot(item){
    let name = action(item)

    return name == 'lg_year' && !yearSeason() ? -1 : MAIN.indexOf(name)
}

export function menu(){
    let on = opt('shortmenu') && !classic()

    document.body.classList.toggle('lg-shortmenu', Boolean(on))

    items().forEach(item => {
        let place = spot(item)

        item.classList.toggle('lg-menu-off', place < 0)
        item.style.order = place < 0 ? '' : place
    })
}

function full(){
    Lampa.Storage.set('lg_shortmenu', false)

    menu()

    Lampa.Noty.show('Показано полное меню. Вернуть короткое: Настройки, Liquid Glass, Короткое меню', { time: 7000 })
    Lampa.Controller.toggle('menu')
}

function open(){
    let list = items().filter(item => spot(item) < 0 && GONE.indexOf(action(item)) < 0 && !item.classList.contains('hidden'))

    Lampa.Select.show({
        title: 'Ещё',
        items: list.map(item => ({ title: item.querySelector('.menu__text').textContent.trim(), item: item }))
            .concat({ title: 'Показать полное меню', subtitle: 'Все разделы, как в обычной Lampa', full: true }),
        onSelect: a => {
            if(a.full) return full()

            Lampa.Controller.toggle('content')

            $(a.item).trigger('hover:enter')
        },
        onBack: () => Lampa.Controller.toggle('menu')
    })
}

export function initMenu(){
    more = Lampa.Menu.addButton(icons.more, 'Ещё', open)

    more.attr('data-action', 'lg_more')

    menu()

    let list = document.querySelector('.menu .menu__list')

    // расширения добавляют свои пункты позже
    if(list && window.MutationObserver) new MutationObserver(() => {
        clearTimeout(timer)

        timer = setTimeout(menu, 100)
    }).observe(list, { childList: true })
}
