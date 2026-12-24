/* Телевидение: открытый эфир каналов, сетка по странам, переключение пультом */
import { esc } from './env'
import LIST from './channels'
import icons from './icons'

let flat = []

LIST.forEach(group => group[1].forEach(row => {
    flat.push({ id: row[0], name: row[0], group: group[0], urls: row.slice(1), url: row[1], icons: [], pos: flat.length })
}))

function recent(){
    let list = Lampa.Storage.get('lg_tv', '[]')

    return (Array.isArray(list) ? list : []).map(name => flat.filter(c => c.name == name)[0]).filter(Boolean)
}

function remember(channel){
    let list = recent().map(c => c.name).filter(name => name != channel.name)

    Lampa.Storage.set('lg_tv', [channel.name].concat(list).slice(0, 5))
}

/** Запасной адрес канала. null — адреса кончились */
export function spare(url){
    let channel = flat.filter(c => c.urls.indexOf(url) >= 0)[0]

    return channel ? channel.urls[channel.urls.indexOf(url) + 1] || null : null
}

function play(channel){
    Lampa.Player.iptv({
        title: channel.name,
        url: channel.url,
        position: channel.pos,
        total: flat.length,
        onGetChannel: pos => {
            let c = flat[pos]

            setTimeout(() => Lampa.PlayerIPTV.programReady({ channel: c, position: 0, total: 0 }), 0)

            return c
        },
        onPlay: remember,
        onGetProgram: (c, pos, box) => $(box).empty().append('<div class="player-panel-iptv-item__prog-load">Прямой эфир. Каналы: вверх и вниз</div>')
    })
}

function Component(){
    let scroll = new Lampa.Scroll({ mask: true, over: true })
    let html   = $('<div class="lg-tv"></div>')
    let last   = null

    let section = (title, list) => {
        if(!list.length) return

        let box = $('<div class="lg-tv__group"><div class="lg-tv__title">' + title + '</div><div class="lg-tv__grid"></div></div>')

        list.forEach(channel => {
            let item = $('<div class="lg-tv__item selector"><div>' + esc(channel.name) + '</div></div>')

            item.on('hover:focus', () => {
                last = item[0]

                scroll.update(item, true)
            })

            item.on('hover:enter', () => play(channel))

            box.find('.lg-tv__grid').append(item)
        })

        scroll.append(box)
    }

    let fill = () => {
        scroll.clear()

        section('Недавние', recent())

        LIST.forEach(group => section(group[0], flat.filter(c => c.group == group[0])))

        scroll.append($('<div class="lg-tv__note">Это прямой эфир с сайтов самих каналов. Часть каналов показывает только в своей стране.</div>'))
    }

    this.create = () => {
        scroll.minus()

        fill()

        html.append(scroll.render())

        this.activity.loader(false)

        return this.render()
    }

    this.start = () => {
        if(Lampa.Activity.active().activity !== this.activity) return

        Lampa.Controller.add('content', {
            toggle: () => {
                Lampa.Controller.collectionSet(scroll.render())
                Lampa.Controller.collectionFocus(last || false, scroll.render())
            },
            left: () => Navigator.canmove('left') ? Navigator.move('left') : Lampa.Controller.toggle('menu'),
            right: () => Navigator.move('right'),
            up: () => Navigator.canmove('up') ? Navigator.move('up') : Lampa.Controller.toggle('head'),
            down: () => Navigator.canmove('down') && Navigator.move('down'),
            back: () => Lampa.Activity.backward()
        })

        Lampa.Controller.toggle('content')
    }

    this.pause   = () => {}
    this.stop    = () => {}
    this.render  = () => html
    this.destroy = () => {
        scroll.destroy()
        html.remove()
    }
}

export function initTv(){
    Lampa.Component.add('lg_tv', Component)

    let button = Lampa.Menu.addButton(icons.tv, 'Телевидение', () => Lampa.Activity.push({ url: '', title: 'Телевидение', component: 'lg_tv', page: 1 }))
    let near   = $('.menu .menu__item[data-action="tv"]')

    // рядом с сериалами, если человек не раскладывал меню сам
    if(near.length && !Lampa.Storage.get('menu_sort', '[]').length) near.after(button)
}
