/* Кнопки пульта во время фильма: цифры, каналы и цветные */
import { quickValues, quickRun } from './quick'
import { chooseSleep } from './sleep'
import { timer } from './env'

const COLORS = { 403: 'subs', 404: 'sound', 405: 'quality', 406: 'sleep' }
const NONE   = { subs: 'У этого видео нет отдельных субтитров', sound: 'У этого видео одна озвучка', quality: 'У этого видео одно качество' }

function jump(part){
    let v = Lampa.PlayerVideo.video()

    if(!v || !v.duration || !isFinite(v.duration)) return

    let place = v.duration * part / 10

    Lampa.PlayerVideo.to(place)
    Lampa.Noty.show('Перешёл на ' + timer(place))
}

function episode(step){
    let list  = Lampa.PlayerPlaylist
    let count = list.get().length

    if(count < 2) return

    if(step > 0 ? !list.canNext() : list.position() < 1) return Lampa.Noty.show(step > 0 ? 'Это последняя серия в списке' : 'Это первая серия в списке')

    step > 0 ? list.next() : list.prev()
}

export function initRemote(){
    // у LG цветные кнопки уже заняты самой Lampa
    let colors = !Lampa.Platform.is('webos')

    Lampa.Keypad.listener.follow('keydown', e => {
        if(!Lampa.Player.opened() || (Lampa.Player.playdata() || {}).iptv) return

        // открыт список, окно или меню: кнопки относятся к ним
        if(['player', 'player_rewind', 'player_panel'].indexOf(Lampa.Controller.enabled().name) < 0) return

        if(e.code > 48 && e.code < 58) return jump(e.code - 48)
        if(e.code == 427) return episode(1)
        if(e.code == 428) return episode(-1)

        let name = colors && COLORS[e.code]

        if(!name) return

        if(name == 'sleep') return chooseSleep()
        if(!quickValues()[name]) return Lampa.Noty.show(NONE[name])

        quickRun(name)
    })
}
