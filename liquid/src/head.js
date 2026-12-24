/* Шапка: стеклянные капсулы, погода рядом с часами, кнопка пункта управления */
import { glass } from './glass'
import { dom } from './env'
import { weather, onWeather } from './weather'
import { open } from './control'
import { icon } from './ui'

const NAMES = { 'open--search': 'Поиск', 'open--settings': 'Настройки', 'open--profile': 'Профиль', 'open--notice': 'Уведомления', 'notice--icon': 'Уведомления', 'open--broadcast': 'На другой экран', 'open--feed': 'Лента', 'open--friends': 'Друзья', 'open--premium': 'Premium', 'full--screen': 'Во весь экран', 'lg-open-control': 'Быстрое меню' }

/** Подписи под значками: видны, когда значок в фокусе */
function names(actions){
    for(let c in NAMES){
        let list = actions.querySelectorAll('.' + c)

        for(let i = 0; i < list.length; i++) list[i].setAttribute('data-lg-name', NAMES[c])
    }
}

export function initHead(){
    let head    = Lampa.Head.render(true)
    let actions = head.querySelector('.head__actions')
    let time    = head.querySelector('.head__time')

    if(!actions || !time) return

    glass(actions)
    glass(time)

    let button = $('<div class="head__action selector lg-open-control">' + icon('control') + '</div>')

    button.on('hover:enter', open)

    let anchor = actions.querySelector('.open--settings') || actions.querySelector('.full--screen')

    if(anchor) $(anchor).after(button)
    else $(actions).append(button)

    names(actions)

    // часть значков Lampa добавляет позже
    setTimeout(() => names(actions), 6000)

    let chip = dom('<div class="lg-chip"></div>')

    time.appendChild(chip)

    onWeather(() => {
        let w = weather()

        chip.innerHTML = w ? icon(w.icon) + '<span>' + w.temp + '</span>' : ''
        chip.classList.toggle('hide', !w)
    })

    if(!weather()) chip.classList.add('hide')

    // боковое меню — отдельная стеклянная панель
    let left = document.querySelector('.wrap__left')

    if(left){
        let pane = dom('<div class="lg-side"></div>')

        left.insertBefore(pane, left.firstChild)

        glass(pane, { bezel: 26, blur: 0.6 })
    }
}
