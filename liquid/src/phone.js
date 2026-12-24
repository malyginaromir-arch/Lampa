/*
 * Телефон вместо клавиатуры: на телевизоре QR-код, на телефоне открывается страница phone.html.
 * Телевизор и телефон видят друг друга через открытую службу сообщений ntfy.sh. Адрес комнаты случайный,
 * телевизор понимает только несколько команд из списка ниже.
 */
import { opt, dom, esc, isTv } from './env'
import { go, lastPlan } from './go'

const SITE  = 'https://malyginaromir-arch.github.io/Lampa/phone.html'
const RELAY = 'https://ntfy.sh/'

let line = null, retry, shown = null, heard = 0

function room(fresh){
    let id = Lampa.Storage.get('lg_phone_room', '') + ''

    if(!fresh && /^[a-z0-9]{24}$/.test(id)) return id

    let box  = new Uint8Array(24)
    let abc  = 'abcdefghijkmnpqrstuvwxyz23456789'

    window.crypto.getRandomValues(box)

    id = ''

    for(let i = 0; i < box.length; i++) id += abc.charAt(box[i] % 32)

    Lampa.Storage.set('lg_phone_room', id)

    return id
}

function tell(data){
    let xhr = new XMLHttpRequest()

    xhr.open('POST', RELAY + 'lampa-' + room() + '-tv?cache=no&firebase=no')
    xhr.send(JSON.stringify(data))
}

function state(){
    let play = Lampa.Player.opened() && (Lampa.Player.playdata() || {})
    let v    = play && Lampa.PlayerVideo.video()
    let last = lastPlan()

    return {
        a: 'state',
        film: play ? (Lampa.Utils.clearHtmlTags ? Lampa.Utils.clearHtmlTags(play.title || '') : play.title || '').slice(0, 120) : '',
        paused: Boolean(v && v.paused),
        last: !play && last ? ((last.record.card.title || last.record.card.name || '') + (last.part ? ', ' + last.part : '')).slice(0, 120) : ''
    }
}

/** Вернуться на обычный экран из окон и списков, чтобы поиск открылся поверх главной */
function calm(){
    if(document.querySelector('.modal') && Lampa.Modal.opened && Lampa.Modal.opened()) Lampa.Modal.close()
    if(document.body.classList.contains('selectbox--open') && Lampa.Select.hide) Lampa.Select.hide()
    if(/^(lg_control|select|modal|lg_guide|lg_greet|settings|settings_component|menu)$/.test(Lampa.Controller.enabled().name)) Lampa.Controller.toggle('content')
}

const ACTIONS = {
    hello: () => {},
    search: data => {
        let text = (data.q + '').replace(/<[^>]*>|[<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)

        if(!text) return
        if(Lampa.Player.opened()) return Lampa.Noty.show('С телефона ищут «' + esc(text) + '». Остановите фильм, чтобы открыть поиск')

        calm()

        // поиск уже открыт — просто меняем запрос
        if(document.body.classList.contains('search--open')) Lampa.Controller.back()

        setTimeout(() => Lampa.Search.open({ input: text }), 250)
    },
    go: () => {
        if(Lampa.Player.opened()) return

        calm()
        go(lastPlan())
    },
    pause: () => {
        let v = Lampa.Player.opened() && Lampa.PlayerVideo.video()

        if(v) v.paused ? Lampa.PlayerVideo.play() : Lampa.PlayerVideo.pause()
    },
    jump: data => {
        let v = Lampa.Player.opened() && Lampa.PlayerVideo.video()
        let n = parseInt(data.s) || 0

        if(v && v.duration && isFinite(v.duration) && Math.abs(n) <= 600) v.currentTime = Math.max(0, Math.min(v.duration - 3, v.currentTime + n))
    },
    back: () => Lampa.Controller.back()
}

function message(e){
    let data

    try{
        let pack = JSON.parse(e.data)

        if(pack.event && pack.event != 'message') return

        data = JSON.parse(pack.message)
    }
    catch(e){
        return
    }

    if(!data || !Object.prototype.hasOwnProperty.call(ACTIONS, data.a)) return

    if(!heard){
        heard = 1

        Lampa.Storage.set('lg_phone_on', 'true')
        Lampa.Noty.show('Телефон подключён')
    }

    if(shown) shown()

    try{
        ACTIONS[data.a](data)
    }
    catch(e){
        console.log('LiquidGlass', 'phone', e.message)
    }

    setTimeout(() => tell(state()), 700)
}

function listen(){
    if(line || !window.EventSource) return

    clearTimeout(retry)

    line = new EventSource(RELAY + 'lampa-' + room() + '/sse')

    line.onmessage = message
    line.onerror   = () => {
        // сам он переподключается не всегда
        if(line && line.readyState == 2){
            hush()

            retry = setTimeout(listen, 60000)
        }
    }
}

function hush(){
    if(line) line.close()

    line = null

    clearTimeout(retry)
}

export function phoneReady(){
    return Boolean(opt('phone') && isTv() && window.EventSource && window.crypto && Lampa.Utils.qrcode)
}

export function showPhone(){
    let from = Lampa.Controller.enabled().name

    if(!phoneReady()) return Lampa.Noty.show('Этот телевизор не поддерживает связь с телефоном')

    hush()
    listen()

    let html = dom(`<div class="lg-phone">
        <div class="lg-phone__qr"></div>
        <div class="lg-phone__text">
            <div class="lg-phone__step"><b>1</b><span>Наведите камеру телефона на код и откройте страницу</span></div>
            <div class="lg-phone__step"><b>2</b><span>Напишите или продиктуйте название, поиск откроется на телевизоре</span></div>
            <div class="lg-phone__step"><b>3</b><span>Во время фильма с телефона можно ставить паузу и перематывать</span></div>
            <div class="lg-phone__state">Жду телефон…</div>
        </div>
    </div>`)

    Lampa.Utils.qrcode(SITE + '#' + room(), html.querySelector('.lg-phone__qr'), () => {
        html.querySelector('.lg-phone__qr').textContent = 'Код не получился'
    })

    let close = () => {
        shown = null

        Lampa.Modal.close()
        Lampa.Controller.toggle(from == 'lg_control' ? 'content' : from)

        // телефон так и не пришёл — связь не держим
        if(!Lampa.Storage.get('lg_phone_on', 'false')) hush()
    }

    heard = 0
    shown = () => {
        html.querySelector('.lg-phone__state').textContent = 'Телефон подключён'
        html.querySelector('.lg-phone__state').classList.add('lg-phone__state--on')
    }

    Lampa.Modal.open({
        title: 'Телефон вместо клавиатуры',
        html: $(html),
        size: 'medium',
        onBack: close,
        buttons: [
            { name: 'Готово', onSelect: close },
            { name: 'Новый код', onSelect: () => {
                close()

                Lampa.Storage.set('lg_phone_on', 'false')

                hush()
                room(true)

                setTimeout(showPhone, 300)
            } }
        ]
    })
}

export function togglePhone(){
    if(!opt('phone')) hush()
    else if(Lampa.Storage.get('lg_phone_on', 'false')) listen()
}

export function initPhone(){
    if(phoneReady() && Lampa.Storage.get('lg_phone_on', 'false')) setTimeout(() => {
        heard = 1

        listen()
    }, 4000)
}
