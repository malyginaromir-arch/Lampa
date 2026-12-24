/* Курсор не теряется: если после нажатий его нигде не видно, возвращаем на место */
import { isTv } from './env'

const PLACES = ['content', 'items_line', 'menu', 'head', 'full_start', 'full_descr']

let timer, tries = 0

function seen(elem){
    let r = elem.getBoundingClientRect()

    if(!r.width || !r.height || r.right < 4 || r.bottom < 4 || r.left > window.innerWidth - 4 || r.top > window.innerHeight - 4) return false

    return window.getComputedStyle(elem).visibility != 'hidden'
}

function lost(){
    let list = document.querySelectorAll('.focus')

    for(let i = 0; i < list.length; i++) if(seen(list[i])) return false

    return true
}

function slide(){
    let object = Lampa.Activity.active()

    return object && object.activity ? object.activity.render(true) : null
}

function check(){
    if(document.hidden || Lampa.Player.opened() || PLACES.indexOf(Lampa.Controller.enabled().name) < 0 || !lost()) return

    let page = slide()

    if(!page) return

    tries++

    // строка могла остаться спрятанной после быстрой прокрутки
    Lampa.Layer.visible(page)

    if(!lost()) return

    // сначала тот же раздел, потом страница целиком
    if(tries < 3) Lampa.Controller.toggle(Lampa.Controller.enabled().name)
    else Lampa.Controller.toggle('content')

    if(lost() && tries > 2){
        let any = [].filter.call(page.querySelectorAll('.selector'), seen)[0]

        if(any) Lampa.Controller.collectionFocus(any, page)
    }

    // страница ещё грузится — проверим ещё несколько раз
    if(tries < 12) timer = setTimeout(check, 900)
}

function later(){
    tries = 0

    clearTimeout(timer)

    timer = setTimeout(check, 600)
}

export function initCursor(){
    if(!isTv()) return

    document.addEventListener('keydown', later, true)

    Lampa.Listener.follow('activity', e => {
        if(e.type == 'start') later()
    })
}
