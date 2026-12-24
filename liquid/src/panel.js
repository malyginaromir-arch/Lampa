/* Плеер: стеклянная панель, время окончания с учётом скорости, кнопка таймера сна */
import { now, clock, dom } from './env'
import { glass } from './glass'
import { open } from './control'
import { sleepOn, onSleep } from './sleep'
import { icon } from './ui'

export function initPanel(){
    let panel = Lampa.PlayerPanel.render()
    let info  = Lampa.PlayerInfo.render()
    let body  = panel.find('.player-panel__body')[0]

    if(!body) return

    glass(body, { bezel: 26 })

    let button = $('<div class="player-panel__lg button selector">' + icon('control') + '<div class="tooltip">Звук, качество, сон</div></div>')

    button.on('hover:enter', open)

    panel.find('.player-panel__tv-visible .player-panel__settings').before(button)

    onSleep(() => button.toggleClass('lg-active', sleepOn()))

    // верхний правый угол: сколько времени сейчас и когда закончится
    let corner = dom('<div class="lg-corner"><div class="lg-clock"></div><div class="lg-corner__ends"></div></div>')

    info.find('.player-info__body').append(corner)

    glass(corner)

    let draw = () => {
        let v = Lampa.PlayerVideo.video()

        corner.querySelector('.lg-clock').textContent = clock(now())
        corner.querySelector('.lg-corner__ends').innerHTML = v && v.duration && isFinite(v.duration) ?
            '<span>закончится в</span><b>' + clock(now((v.duration - v.currentTime) / (v.playbackRate || 1))) + '</b>' : ''
    }

    Lampa.PlayerPanel.listener.follow('visible', e => e.status && draw())
    Lampa.PlayerVideo.listener.follow('timeupdate', () => Lampa.PlayerPanel.visibleStatus() && draw())
    Lampa.Player.listener.follow('start', draw)
}
