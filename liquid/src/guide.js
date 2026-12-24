/* Один раз после обновления: где что лежит. И кнопка, которая возвращает привычный вид */
import { dom, classic, isTv } from './env'
import { glass, refreshLens } from './glass'
import { icon } from './ui'

const EDITION = 'gtv1'

let opened = false

export function setStyle(name){
    Lampa.Storage.set('lg_style', name)

    // обычный вид Lampa собирается только при запуске
    setTimeout(() => {
        localStorage.setItem('lg_boot', 0)

        window.location.reload()
    }, 300)
}

export function guide(){
    if(opened) return

    let row = (ico, title, text) => `<div class="lg-guide__row">${icon(ico)}<div><b>${title}</b><span>${text}</span></div></div>`

    let html = dom(`<div class="lg-guide">
        <div class="lg-guide__card">
            <div class="lg-guide__title">Lampa обновилась, всё на своих местах</div>
            ${row('go', 'Продолжить просмотр', 'Первая строка на главной и первая кнопка на странице фильма. Включает ту же серию с того же места.')}
            ${row('menu', 'Меню слева стало короче', 'Нажимайте влево, пока не откроется. Избранное, история и настройки на месте, остальное в пункте «Ещё».')}
            ${row('picks', 'Сверху появились вкладки', 'Нажмите вверх: фильмы, сериалы, подборки, телевидение и поиск.')}
            ${row('control', 'Во время фильма', 'Поставьте на паузу и нажмите вниз: звук, субтитры, качество, запас загрузки, таймер сна.')}
            <div class="lg-guide__buttons">
                <div class="lg-guide__button selector" data-name="ok">Понятно</div>
                <div class="lg-guide__button selector" data-name="old">Вернуть привычный вид</div>
            </div>
            <div class="lg-guide__note">Вид всегда можно поменять: Настройки, Liquid Glass, Оформление</div>
        </div>
    </div>`)

    glass(html.querySelector('.lg-guide__card'), { bezel: 30, blur: 0.6 })

    let back = Lampa.Controller.enabled().name

    let close = () => {
        if(!opened) return

        opened = false

        clearInterval(guard)

        Lampa.Storage.set('lg_guide_seen', EDITION)

        html.classList.remove('lg-guide--show')

        Lampa.Controller.toggle(back && back != 'lg_guide' ? back : 'content')

        setTimeout(() => { if(html.parentNode) html.parentNode.removeChild(html) }, 400)
    }

    $(html).find('[data-name="ok"]').on('hover:enter', close)
    $(html).find('[data-name="old"]').on('hover:enter', () => {
        close()
        setStyle('classic')
    })

    // страница под подсказкой может догрузиться и забрать пульт себе
    let guard = setInterval(() => {
        let name = Lampa.Controller.enabled().name

        if(name == 'lg_guide') return

        back = name

        Lampa.Controller.toggle('lg_guide')
    }, 400)

    opened = true

    document.body.appendChild(html)

    setTimeout(() => {
        html.classList.add('lg-guide--show')

        refreshLens()
    }, 40)

    Lampa.Controller.add('lg_guide', {
        toggle: () => {
            Lampa.Controller.collectionSet(html)
            Lampa.Controller.collectionFocus(html.querySelector('.selector'), html)
        },
        left: () => Navigator.canmove('left') && Navigator.move('left'),
        right: () => Navigator.canmove('right') && Navigator.move('right'),
        back: close
    })

    Lampa.Controller.toggle('lg_guide')
}

export function guideOpened(){
    return opened
}

export function initGuide(){
    if(classic() || !isTv() || Lampa.Storage.get('lg_guide_seen', '') == EDITION) return

    let tries = 0
    let wait  = setInterval(() => {
        if(++tries > 90) return clearInterval(wait)

        // поверх поздравления, плеера и окон не вылезаем
        if(Lampa.Player.opened() || document.querySelector('.modal,.lg-greet,.activity--load,.selectbox--open') || ['content', 'items_line', 'main'].indexOf(Lampa.Controller.enabled().name) < 0) return

        clearInterval(wait)

        guide()
    }, 700)
}
