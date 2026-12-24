/* Быстрое меню. Дома: продолжить, телефон, погода, подписка. Поверх фильма: звук, субтитры, качество, запас загрузки, таймер сна */
import { opt, isTv, now, clock, dateLine, dom, esc, plural, shuffle } from './env'
import { weather, onWeather, refresh } from './weather'
import { newYearLine } from './season'
import { showRoute, routeText, onRoute } from './route'
import { chooseSleep, sleepText, sleepOn, onSleep, onDark } from './sleep'
import { quickValues, quickRun } from './quick'
import { lastPlan, go } from './go'
import { showPhone, phoneReady } from './phone'
import { glass, refreshLens } from './glass'
import { kind } from './details'
import { icon } from './ui'
import { light } from './light'
import { showDevice } from './device'
import { subscription, renew } from './subscription'

let html, opened = false, back = 'content', ticker, last

function tile(name, ico, title){
    return `<div class="lg-tile lg-tile--${name} selector" data-name="${name}"><div class="lg-tile__ico">${icon(ico)}</div><div class="lg-tile__body"><div class="lg-tile__title">${title}</div><div class="lg-tile__value"></div></div></div>`
}

function build(){
    html = dom(`<div class="lg-control">
        <div class="lg-control__shade"></div>
        <div class="lg-control__panel">
            <div class="lg-control__head">
                <div><div class="lg-control__date"></div><div class="lg-clock"></div></div>
                <div class="lg-control__ends"></div>
            </div>
            <div class="lg-tile lg-tile--cub selector" data-name="cub">
                <div class="lg-tile__face"></div>
                <div class="lg-tile__body"><div class="lg-tile__title"></div><div class="lg-tile__value"></div></div>
                <div class="lg-tile__badge"></div>
            </div>
            <div class="lg-tile lg-tile--weather selector" data-name="weather"><div class="lg-control__weather"></div></div>
            <div class="lg-tile lg-tile--go selector" data-name="go"><div class="lg-tile__ico">${icon('go')}</div><div class="lg-tile__body"><div class="lg-tile__title"></div><div class="lg-tile__value"></div></div></div>
            <div class="lg-control__grid">
                ${tile('sound', 'sound', 'Звук')}
                ${tile('subs', 'subs', 'Субтитры')}
                ${tile('quality', 'quality', 'Качество')}
                ${tile('episodes', 'list', 'Серии')}
                ${tile('buffer', 'buffer', 'Запас загрузки')}
                ${tile('speed', 'speed', 'Скорость')}
                ${tile('size', 'size', 'Размер кадра')}
                ${tile('sleep', 'moon', 'Таймер сна')}
                ${tile('phone', 'phone', 'Телефон')}
                ${tile('net', 'net', 'Связь')}
                ${tile('random', 'dice', 'Что посмотреть')}
                ${tile('youtube', 'play', 'YouTube')}
                ${tile('device', 'screen', 'Телевизор')}
            </div>
        </div>
    </div>`)

    glass(html.querySelector('.lg-control__panel'), { bezel: 34, blur: 0.85 })

    html.querySelector('.lg-control__shade').addEventListener('click', close)

    let tiles = html.querySelectorAll('.lg-tile')

    for(let i = 0; i < tiles.length; i++){
        tiles[i].addEventListener('hover:enter', () => run(tiles[i].getAttribute('data-name')))
        tiles[i].addEventListener('hover:focus', () => {
            last = tiles[i]

            // на невысоком экране меню длиннее, чем помещается
            let panel = html.querySelector('.lg-control__panel')

            if(panel.scrollHeight > panel.clientHeight + 4) panel.scrollTop = Math.max(0, tiles[i].getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop - panel.clientHeight / 2)
        })
    }

    onWeather(drawWeather)
    onSleep(() => opened && draw())
    onRoute(() => opened && draw())
    onDark(() => opened && close())
}

function drawWeather(){
    let w   = weather()
    let box = html.querySelector('.lg-control__weather')

    html.querySelector('.lg-tile--weather').classList.toggle('hide', !opt('weather') || Lampa.Player.opened())

    if(!w){
        box.innerHTML = '<div class="lg-control__empty">Погоды пока нет. Город можно указать в настройках Liquid Glass.</div>'

        return
    }

    box.innerHTML = `<div class="lg-now">${icon(w.icon)}<b>${w.temp}</b>
        <div><div>${w.city ? esc(w.city) + ', ' : ''}${esc(w.text)}</div><span>Ощущается ${w.feels}, ветер ${w.wind} м/с</span></div></div>
        <div class="lg-hours">${w.hours.map(h => `<div><span>${h.time}</span>${icon(h.icon)}<b>${h.temp}</b></div>`).join('')}</div>`
}

function value(name, text, on){
    let elem = html.querySelector('.lg-tile--' + name)

    elem.querySelector('.lg-tile__value').textContent = text
    elem.classList.toggle('lg-tile--on', Boolean(on))
}

function draw(){
    let d = now()

    html.querySelector('.lg-clock').textContent         = clock(d)
    html.querySelector('.lg-control__date').textContent = dateLine(d)

    let v    = Lampa.Player.opened() && Lampa.PlayerVideo.video()
    let ends = html.querySelector('.lg-control__ends')

    if(v && v.duration && isFinite(v.duration)) ends.innerHTML = '<span>Фильм закончится в</span><b>' + clock(now((v.duration - v.currentTime) / (v.playbackRate || 1))) + '</b>'
    else ends.innerHTML = newYearLine() ? '<span>' + newYearLine() + '</span>' : ''

    value('sleep', sleepText(), sleepOn())
    value('net', routeText(), false)
    value('youtube', 'Открыть на экране', false)
    value('random', 'Выбрать наугад', false)

    value('device', light() ? 'Облегчён' : 'Если подвисает', false)
    value('phone', 'Поиск без пульта', false)

    let film  = Lampa.Player.opened()
    let quick = film ? quickValues() : {}

    ;['sound', 'subs', 'quality', 'episodes', 'buffer', 'speed', 'size'].forEach(name => {
        let text = quick[name]

        html.querySelector('.lg-tile--' + name).classList.toggle('hide', !text)

        if(text) value(name, text, false)
    })

    let plan = film ? null : lastPlan()
    let next = html.querySelector('.lg-tile--go')

    next.classList.toggle('hide', !plan)
    html.classList.toggle('lg-control--go', Boolean(plan))

    if(plan){
        next.querySelector('.lg-tile__title').textContent = 'Продолжить: ' + (plan.record.card.title || plan.record.card.name)
        next.querySelector('.lg-tile__value').textContent = plan.text ? plan.text.charAt(0).toUpperCase() + plan.text.slice(1) : 'С того же места'
    }

    html.querySelector('.lg-tile--phone').classList.toggle('hide', film || !phoneReady())
    html.querySelector('.lg-tile--device').classList.toggle('hide', film || !isTv())
    html.querySelector('.lg-tile--net').classList.toggle('hide', Lampa.Player.opened())
    html.querySelector('.lg-tile--random').classList.toggle('hide', Lampa.Player.opened())
    html.querySelector('.lg-tile--youtube').classList.toggle('hide', Lampa.Player.opened() || Lampa.Platform.is('android'))

    account()
}

/** Подписка CUB стоит первой, чтобы срок было видно сразу */
function account(){
    let box    = html.querySelector('.lg-tile--cub')
    let plan   = subscription()
    let face   = document.querySelector('.head .open--profile img')
    let online = Boolean(document.querySelector('.head .item--socket.status--live'))
    let name   = plan.signed && Lampa.Account.Permit.profile && Lampa.Account.Permit.profile.name

    box.querySelector('.lg-tile__face').innerHTML    = plan.signed && face ? '<img src="' + esc(face.src) + '">' : icon('person')
    box.querySelector('.lg-tile__title').textContent = plan.title
    box.querySelector('.lg-tile__value').textContent = plan.text || [name, online ? 'синхронизация работает' : 'нет связи с CUB'].filter(a => a).join(', ')

    let badge = box.querySelector('.lg-tile__badge')

    badge.classList.toggle('hide', !plan.badge)
    badge.classList.toggle('lg-tile__badge--soon', Boolean(plan.soon))
    badge.textContent = plan.badge || ''
}

function run(name){
    if(name == 'sleep') chooseSleep(draw)
    if(name == 'go'){
        close()

        go(lastPlan())
    }
    if(name == 'phone'){
        close()

        showPhone()
    }

    quickRun(name, close)

    if(name == 'net'){
        close()

        showRoute()
    }
    if(name == 'youtube'){
        close()

        youtube()
    }
    if(name == 'device'){
        close()

        showDevice()
    }
    if(name == 'weather') refresh(true)
    if(name == 'random') random()
    if(name == 'cub'){
        // поверх фильма настройки не открыть, поэтому говорим словами
        if(Lampa.Player.opened()) return Lampa.Noty.show(subscription().title)

        if(subscription().unknown) return renew(true)

        close()

        Lampa.Controller.toggle('settings')

        setTimeout(() => Lampa.Settings.create('account'), 60)
    }
}

/** Обычный YouTube для телевизоров: та же страница, что и у приложения. Встроить её внутрь Lampa сайт не разрешает */
function youtube(){
    let from = Lampa.Controller.enabled().name

    let stay = () => {
        Lampa.Modal.close()
        Lampa.Controller.toggle(from)
    }

    Lampa.Modal.open({
        title: 'YouTube',
        html: $('<div class="about">Откроется YouTube для телевизора, Lampa при этом закроется. Чтобы вернуться, нажмите «Назад» или запустите Lampa заново.</div>'),
        size: 'small',
        onBack: stay,
        buttons: [
            { name: 'Остаться', onSelect: stay },
            { name: 'Открыть', onSelect: () => { window.location.href = 'https://www.youtube.com/tv' } }
        ]
    })
}

function random(){
    let list = []

    ;['wath', 'book', 'like'].forEach(type => {
        try{ list = list.concat(Lampa.Favorite.get({ type: type }) || []) } catch(e){}
    })

    // в закладках пусто — выбираем из того, что сейчас на экране
    if(list.length < 3){
        let cards = document.querySelectorAll('.activity--active .card')

        for(let i = 0; i < cards.length; i++) if(cards[i].card_data && cards[i].card_data.id) list.push(cards[i].card_data)
    }

    let card = shuffle(list.filter(c => c.id && (c.title || c.name)))[0]

    if(!card) return Lampa.Noty.show('Добавьте что-нибудь в закладки, и я выберу')

    close()

    Lampa.Activity.push({ url: '', component: 'full', id: card.id, method: kind(card), card: card, source: card.source || 'tmdb' })
}

function first(){
    let tiles = html.querySelectorAll('.lg-tile--go, .lg-control__grid .lg-tile')

    for(let i = 0; i < tiles.length; i++) if(!tiles[i].classList.contains('hide')) return tiles[i]

    return false
}

export function open(){
    if(opened) return

    if(!html) build()

    opened = true
    last   = null
    back   = Lampa.Controller.enabled().name

    refresh()
    renew()
    draw()
    drawWeather()

    document.body.appendChild(html)
    document.body.classList.add('lg-control--open')

    // не помещается по высоте: прогноз по часам убираем, остальное прокручивается
    let panel = html.querySelector('.lg-control__panel')

    html.classList.remove('lg-control--low')
    html.classList.toggle('lg-control--low', panel.scrollHeight > panel.clientHeight + 4)
    panel.scrollTop = 0

    setTimeout(() => {
        html.classList.add('lg-control--show')

        refreshLens()
    }, 30)

    ticker = setInterval(draw, 1000)

    let move = dir => () => { if(Navigator.canmove(dir)) Navigator.move(dir) }

    Lampa.Controller.add('lg_control', {
        toggle: () => {
            Lampa.Controller.collectionSet(html, false, true)
            Lampa.Controller.collectionFocus(last && last.offsetParent ? last : first(), html, true)
        },
        up: move('up'),
        down: move('down'),
        right: move('right'),
        left: () => Navigator.canmove('left') ? Navigator.move('left') : close(),
        back: close
    })

    Lampa.Controller.toggle('lg_control')
}

export function close(){
    if(!opened) return

    opened = false

    clearInterval(ticker)

    html.classList.remove('lg-control--show')
    document.body.classList.remove('lg-control--open')

    setTimeout(() => {
        if(!opened && html.parentNode) html.parentNode.removeChild(html)
    }, 380)

    Lampa.Controller.toggle(back && back != 'lg_control' ? back : 'content')
}

export function initControl(){
    Lampa.Player.listener.follow('destroy', close)
}
