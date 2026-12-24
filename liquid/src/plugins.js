/*
 * Вместо непонятного «часть плагинов не удалось загрузить»: спокойно пробуем ещё раз,
 * и только если расширение так и не ответило, говорим, какое именно и что с этим делать.
 */
let quiet = false
let waiting = null       // ждём ответа о повторном подключении

function site(url){
    let m = /^(?:https?:)?\/\/([^\/]+)/.exec(url)

    return m ? m[1] : url
}

/** Копия расширения с прошлого раза: Lampa подключает её сама, если сайт не ответил */
function saved(url){
    return new Promise(done => {
        try{
            Lampa.Cache.getData('plugins', url).then(code => done(Boolean(code)), () => done(false))
        }
        catch(e){
            done(false)
        }
    })
}

/** Lampa подключит расширение сама, со всеми нужными ему параметрами. Ответ придёт её же уведомлением */
function again(url){
    return new Promise(done => {
        let stop = setTimeout(() => waiting && waiting(false), 65000)

        waiting = ok => {
            clearTimeout(stop)

            waiting = null

            done(ok)
        }

        Lampa.Plugins.push({ url: url, status: 1 })
    })
}

function rescue(){
    let list = Lampa.Plugins.errors().filter(url => url && url.indexOf('./') != 0)

    list = list.filter((url, i) => list.indexOf(url) == i)

    Promise.all(list.map(saved)).then(have => {
        let need = list.filter((url, i) => !have[i])
        let fail = []

        let next = () => {
            let url = need.shift()

            if(!url) return fail.length ? tell(fail) : null

            again(url).then(ok => {
                if(!ok) fail.push(url)

                next()
            })
        }

        setTimeout(next, 8000)
    })
}

function tell(list){
    let day = new Date().toDateString()

    // об одном и том же напоминаем не чаще раза в день
    if(Lampa.Player.opened() || Lampa.Storage.get('lg_plug_told', '') == day) return

    Lampa.Storage.set('lg_plug_told', day)

    let names = list.map(site)

    names = names.filter((n, i) => names.indexOf(n) == i)

    Lampa.Noty.show((names.length > 1 ? 'Не отвечают расширения: ' : 'Не отвечает расширение: ') + names.slice(0, 3).join(', ') +
        '. Остальное работает. Если повторяется, выключите его: Настройки, Расширения', { time: 9000 })
}

export function initPlugins(){
    let show  = Lampa.Noty.show
    let start = Lampa.Lang.translate('plugins_no_loaded')
    let good  = Lampa.Lang.translate('plugins_add_success')
    let bad   = [Lampa.Lang.translate('plugins_check_fail'), Lampa.Lang.translate('torrent_error_connect')]

    Lampa.Noty.show = function(text){
        if(waiting && text == good) return waiting(true)
        if(waiting && bad.indexOf(text) >= 0) return waiting(false)

        if(!start || typeof text != 'string' || text.indexOf(start) != 0) return show.apply(this, arguments)

        if(quiet) return

        quiet = true

        rescue()
    }
}
