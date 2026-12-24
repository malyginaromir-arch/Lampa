/* Быстрые кнопки при просмотре: звук, субтитры, качество, скорость, размер кадра, серии и запас загрузки */
import { opt, dom, human } from './env'
import { icon } from './ui'

const GOAL = 90       // столько секунд хотим иметь в запасе

function video(){
    return Lampa.PlayerVideo.video()
}

function button(name){
    return Lampa.PlayerPanel.render().find('.player-panel__' + name)
}

function there(name){
    let b = button(name)

    return b.length && !b.hasClass('hide')
}

function say(name){
    return Lampa.Lang.translate(name)
}

/** Сколько секунд уже загружено вперёд. -1 — плеер этого не сообщает */
export function ahead(){
    let v = video()

    try{
        if(!v || !v.buffered || !v.duration || !isFinite(v.duration)) return -1

        for(let i = 0; i < v.buffered.length; i++){
            if(v.buffered.start(i) <= v.currentTime + 0.5 && v.buffered.end(i) >= v.currentTime) return v.buffered.end(i) - v.currentTime
        }

        return 0
    }
    catch(e){
        return -1
    }
}

function seconds(n){
    return n < 90 ? Math.floor(n) + ' с' : human(n)
}

function native(){
    let p = Lampa.Storage.field('player')

    return Lampa.Platform.is('tizen') && p == 'tizen' || Lampa.Platform.is('orsay') && p == 'orsay'
}

const SIZES  = ['default', 'cover', 'fill', 's115', 's130', 'v115', 'v130']
const SPEEDS = ['0.75', 'default', '1.25', '1.50', '1.75', '2']

/** Подписи плиток: null — плитка сейчас не нужна */
export function quickValues(){
    let iptv  = (Lampa.Player.playdata() || {}).iptv
    let speed = Lampa.Storage.get('player_speed', 'default') + ''
    let size  = Lampa.Storage.get('player_size', 'default')
    let left  = ahead()
    let v     = video()
    let full  = v && v.duration && left > 0 && v.currentTime + left > v.duration - 5
    let list  = (Lampa.PlayerPlaylist && Lampa.PlayerPlaylist.get()) || []

    return {
        sound: there('tracks') ? 'Озвучка и язык' : null,
        subs: there('subs') ? (Lampa.PlayerVideo.subsShown && Lampa.PlayerVideo.subsShown() ? 'Включены' : 'Выключены') : null,
        quality: iptv ? null : there('quality') && (Lampa.Player.playdata() || {}).quality ? button('quality').text().replace(/^auto$/i, 'Авто') : null,
        episodes: !iptv && list.length > 1 ? list.length + ' в списке' : null,
        buffer: iptv || left < 0 ? null : full ? 'Загружено до конца' : 'Вперёд загружено ' + seconds(left),
        speed: iptv ? null : speed == 'default' ? 'Обычная' : speed + '×',
        size: iptv ? null : say('player_size_' + size + '_title')
    }
}

function choose(title, items, done){
    let from = Lampa.Controller.enabled().name

    Lampa.Select.show({
        title: title,
        items: items,
        onSelect: a => {
            Lampa.Controller.toggle(from)

            done(a.value)
        },
        onBack: () => Lampa.Controller.toggle(from)
    })
}

/** close — закрыть пункт управления, если дальше нужен экран фильма */
export function quickRun(name, close){
    if(name == 'sound')   button('tracks').trigger('hover:enter')
    if(name == 'subs')    button('subs').trigger('hover:enter')
    if(name == 'quality') button('quality').trigger('hover:enter')

    if(name == 'episodes'){
        close()

        button('playlist').trigger('hover:enter')
    }

    if(name == 'speed'){
        let now  = Lampa.Storage.get('player_speed', 'default') + ''
        let list = native() ? ['default', '2'] : SPEEDS

        choose('Скорость', list.map(s => ({ title: s == 'default' ? 'Обычная' : s + '×', value: s, selected: s == now })), s => Lampa.PlayerPanel.listener.send('speed', { speed: s }))
    }

    if(name == 'size'){
        let now  = Lampa.Storage.get('player_size', 'default')
        let list = native() ? SIZES.slice(0, 2) : SIZES

        choose('Размер кадра', list.map(s => ({ title: say('player_size_' + s + '_title'), subtitle: say('player_size_' + s + '_descr'), value: s, selected: s == now })), s => Lampa.PlayerPanel.listener.send('size', { size: s }))
    }

    if(name == 'buffer'){
        close()

        store()
    }
}

let saving = null

/** Пауза, пока не накопится запас: дальше фильм пойдёт сам */
export function store(auto){
    let v = video()

    if(saving || !v || ahead() < 0) return

    if(ahead() >= GOAL || v.currentTime + ahead() > v.duration - 5){
        if(!auto) Lampa.Noty.show('Запас уже есть: ' + seconds(ahead()))

        return
    }

    let box  = dom('<div class="lg-store">' + icon('buffer') + '<div><b>Коплю запас, чтобы не прерывалось</b><span class="lg-store__n"></span><div class="lg-store__bar"><div></div></div></div><em>ОК — смотреть сразу</em></div>')
    let best = ahead()
    let calm = 0
    let from = v.currentTime

    let draw = () => {
        let have = Math.max(0, ahead())

        box.querySelector('.lg-store__n').textContent = 'Загружено вперёд ' + Math.floor(have) + ' с из ' + GOAL
        box.querySelector('.lg-store__bar').firstChild.style.width = Math.min(100, have / GOAL * 100) + '%'

        // телевизор больше не принимает — значит, запас полный
        if(have > best + 0.5) best = have, calm = 0
        else calm++

        if(have >= GOAL || calm > 12 || Math.abs(v.currentTime - from) > 5) finish(true)
    }

    let finish = play => {
        if(!saving) return

        clearInterval(saving)

        saving = null

        if(box.parentNode) box.parentNode.removeChild(box)

        if(!Lampa.Player.opened()) return

        if(Lampa.Controller.enabled().name == 'lg_store') Lampa.Controller.toggle('player')
        if(play) Lampa.PlayerVideo.play()
    }

    Lampa.PlayerVideo.pause()
    Lampa.Player.render().append(box)

    saving = setInterval(draw, 1000)

    store.finish = finish

    draw()

    if(!saving) return

    Lampa.Controller.add('lg_store', {
        invisible: true,
        toggle: () => {
            Lampa.Controller.clear()
            Lampa.PlayerPanel.hide()
        },
        enter: () => finish(true),
        play: () => finish(true),
        playpause: () => finish(true),
        back: () => finish(true),
        up: () => finish(true),
        down: () => finish(true),
        left: () => finish(true),
        right: () => finish(true)
    })

    Lampa.Controller.toggle('lg_store')
}

export function initQuick(){
    Lampa.Player.listener.follow('destroy', () => { if(saving) store.finish(false) })

    // запас больше обычного просят у того же загрузчика, что и в Lampa
    Lampa.Player.listener.follow('create', () => {
        let config = window.Hls && window.Hls.DefaultConfig

        if(!config) return

        if(!config.lg_length) config.lg_length = config.maxBufferLength

        config.maxBufferLength = opt('buffer') == 'big' ? 90 : config.lg_length
    })
}
