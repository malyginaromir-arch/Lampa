/*
 * «Телевизор»: что он умеет, кнопки пульта, клавиатура с голосом и запуск приложений Samsung.
 * Lampa здесь обычная страница, поэтому к закрытым функциям телевизора доступа нет. Берём только то, что он сам разрешает страницам.
 */
import { esc } from './env'
import { light, askLight } from './light'

const YEARS = { '2.3': 2015, '2.4': 2016, '3.0': 2017, '4.0': 2018, '5.0': 2019, '5.5': 2020, '6.0': 2021, '6.5': 2022, '7.0': 2023, '8.0': 2024, '9.0': 2025, '10.0': 2026 }

// служба самого телевизора, наружу запросы не уходят
const HOST = 'http://127.0.0.1:8001/api/v2/applications/'

// номера менялись от года к году, поэтому спрашиваем все и показываем только то, что телевизор подтвердил
const APPS = ['111299001912', '3201907018807', '11101200001', '111399000037', '111199000746', '3201506002941', '3201606009684', 'org.tizen.browser', '3201907018784', '3202010022079']

function tizen(){
    let m = navigator.userAgent.match(/Tizen (\d+\.\d+)/)

    return m ? m[1] : ''
}

function plays(type){
    try{
        return Boolean(document.createElement('video').canPlayType(type)) || Boolean(window.MediaSource && MediaSource.isTypeSupported(type))
    }
    catch(e){
        return false
    }
}

function row(name, note, value, ok){
    return `<div class="lg-net__row"><i class="lg-dot${ok ? ' lg-dot--on' : ''}"></i><div><b>${name}</b><span>${note}</span></div><em>${value}</em></div>`
}

function window_(title, html){
    let from  = Lampa.Controller.enabled().name
    let close = () => {
        Lampa.Modal.close()
        Lampa.Controller.toggle(from)
    }

    let box = $('<div class="lg-net">' + html + '</div>')

    Lampa.Modal.open({ title: title, html: box, size: 'medium', onBack: close, buttons: [{ name: 'Закрыть', onSelect: close }] })

    box.parents('.modal').addClass('lg-modal-net')
}

function abilities(){
    let version = tizen()
    let chrome  = (navigator.userAgent.match(/Chrom(?:e|ium)\/(\d+)/) || [])[1]
    let say     = ok => ok ? 'Да' : 'Нет'
    let dts     = plays('video/mp4; codecs="dtsc"') || plays('video/mp4; codecs="dts+"')
    let dolby   = plays('video/mp4; codecs="ac-3"') || plays('video/mp4; codecs="ec-3"')

    let list = [
        ['4K в HEVC', 'большинство фильмов в 4K', plays('video/mp4; codecs="hvc1.1.6.L153.B0"')],
        ['HDR, 10 бит', 'яркие фильмы в 4K', plays('video/mp4; codecs="hvc1.2.4.L153.B0"')],
        ['AV1', 'новый экономный формат', plays('video/mp4; codecs="av01.0.12M.08"')],
        ['Звук Dolby', 'AC3 и E-AC3', dolby],
        ['Звук DTS', 'встречается в больших файлах', dts]
    ]

    window_('Что умеет телевизор', '<div class="lg-device">' +
        (version ? 'Samsung' + (YEARS[version] ? ' примерно ' + YEARS[version] + ' года' : '') + ', Tizen ' + version : 'Это не Samsung') + (chrome ? ', браузер ' + chrome : '') + '</div>' +
        list.map(a => row(a[0], a[1], say(a[2]), a[2])).join('') +
        '<div class="lg-net__note">Так отвечает сам телевизор, иногда он ошибается. ' + (dts ? '' : 'Если фильм идёт без звука, возможно, в файле DTS: выберите другую озвучку или другой файл.') + '</div>')
}

function buttons(){
    let line = (name, text) => `<div class="lg-net__row"><div><b>${name}</b><span>${text}</span></div></div>`

    window_('Кнопки пульта', line('Цифры 1–9 во время фильма', 'Перейти на 10–90% фильма') +
        line('Канал вверх и вниз', 'Следующая и предыдущая серия') +
        line('Цветные во время фильма', 'Красная: субтитры, зелёная: звук, жёлтая: качество, синяя: таймер сна') +
        line('Цветные в каталоге', 'Красная: закладки, зелёная: нравится, жёлтая: позже, синяя: история') +
        '<div class="lg-net__note">На маленьком пульте Samsung цифры и цветные кнопки открывает кнопка «123». Какие кнопки дойдут до Lampa, решает телевизор.</div>')
}

function ask(id, method){
    return new Promise(done => {
        let stop = setTimeout(() => done(null), 4000)
        let give = value => {
            clearTimeout(stop)

            done(value)
        }

        try{
            fetch(HOST + id, { method: method }).then(r => r.ok ? r.json().then(give, () => give(method == 'POST' ? {} : null)) : give(null), () => give(null))
        }
        catch(e){
            give(null)
        }
    })
}

function apps(from){
    Lampa.Noty.show('Спрашиваю у телевизора')

    Promise.all(APPS.map(id => ask(id, 'GET'))).then(list => {
        // за это время могли уйти в другой раздел или включить фильм
        if(Lampa.Player.opened() || Lampa.Controller.enabled().name != from) return

        let seen = {}

        list = list.map((a, i) => a && a.name ? { title: esc(a.name), id: APPS[i] } : null).filter(a => a && !seen[a.title] && (seen[a.title] = true))

        if(!list.length) return Lampa.Noty.show('Этот телевизор не разрешает открывать приложения отсюда. Их можно открыть кнопкой «Домой»', { time: 7000 })

        Lampa.Select.show({
            title: 'Приложения',
            items: list,
            onSelect: a => {
                Lampa.Controller.toggle(from)

                ask(a.id, 'POST').then(() => setTimeout(() => {
                    if(!document.hidden) Lampa.Noty.show('Телевизор не открыл приложение. Попробуйте кнопкой «Домой»')
                }, 5000))
            },
            onBack: () => Lampa.Controller.toggle(from)
        })
    })
}

export function showDevice(){
    let from  = Lampa.Controller.enabled().name
    let voice = Lampa.Storage.field('keyboard_type') == 'integrate'

    let items = [
        { title: light() ? 'Вернуть как было' : 'Облегчить систему', subtitle: light() ? 'Сейчас включён облегчённый режим' : 'Если телевизор подвисает', run: askLight },
        { title: 'Что умеет телевизор', subtitle: '4K, HDR и звук', run: abilities },
        { title: 'Кнопки пульта', subtitle: 'Цифры, каналы и цветные кнопки', run: buttons },
        { title: 'Клавиатура: ' + (voice ? 'телевизора' : 'Lampa'), subtitle: voice ? 'Нажмите, чтобы вернуть клавиатуру Lampa' : 'Нажмите, чтобы включить клавиатуру телевизора. На новых моделях в неё можно диктовать', run: () => {
            Lampa.Storage.set('keyboard_type', voice ? 'lampa' : 'integrate')
            Lampa.Noty.show(voice ? 'Включена клавиатура Lampa' : 'Включена клавиатура телевизора. Если неудобно, верните в этом же меню')
        } }
    ]

    if(tizen() && window.fetch) items.push({ title: 'Приложения', subtitle: 'YouTube и другие, если телевизор разрешит', run: () => apps(from) })

    Lampa.Select.show({
        title: 'Телевизор',
        items: items,
        onSelect: a => {
            Lampa.Controller.toggle(from)

            a.run()
        },
        onBack: () => Lampa.Controller.toggle(from)
    })
}

/** Просим не стирать вход и закладки, когда телевизору не хватает места */
export function initDevice(){
    if(Lampa.Platform.tv() && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {})
}
