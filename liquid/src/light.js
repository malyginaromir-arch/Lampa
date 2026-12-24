/*
 * «Облегчить систему»: убирает накопленный мусор и всё необязательное, чтобы слабый телевизор не подвисал.
 * Прежние настройки сначала записываются в копию, «Вернуть как было» восстанавливает их одной кнопкой.
 * Закладки, история, места остановки, аккаунт, расширения и анимации не трогаются.
 */

const COPY = 'lg_light_copy'
const DONE = 'lg_light_done'

/** Что меняется. Всё это обычные настройки: любую можно включить обратно и по отдельности */
const LIGHT = {
    // Liquid Glass
    lg_slow: 'true',
    lg_glass: 'lite',
    lg_hero: false,
    lg_foryou: false,
    lg_weather: false,
    lg_facts: false,
    lg_ai: false,
    lg_snow: false,
    lg_greet: false,
    lg_buffer: 'normal',

    // сама Lampa
    background: false,
    mask: false,
    glass_style: false,
    advanced_animation: false,
    card_interfice_reactions: false,
    card_interfice_cover: false,
    interface_sound_play: false,
    helper: false,
    poster_size: 'w200',
    pages_save_total: '2'
}

/** Временное: Lampa и расширение соберут это заново, когда понадобится */
const JUNK_KEYS   = ['lg_rates_data', 'lg_weather_data', 'lg_tv_ok', 'lg_pic_down', 'lg_line', 'lg_route_time']
const JUNK_TABLES = ['screensavers', 'backgrounds', 'images', 'themes']

/** В таблице other вместе с ответами серверов лежат закладки и уведомления CUB */
const KEEP = /^account_|bookmark|notice/i

export function light(){
    return Boolean(localStorage.getItem(COPY))
}

function raw(name){
    let value = localStorage.getItem(name)

    // что не поместилось в память браузера, Lampa держит в своей базе
    return value === null ? Lampa.Storage.value(name, '') || null : value
}

/** Копия должна точно записаться: без неё ничего не меняем */
function remember(){
    let copy = {}

    for(let name in LIGHT) copy[name] = raw(name)

    let text = JSON.stringify(copy)

    try{
        localStorage.setItem(COPY, text)
    }
    catch(e){}

    return localStorage.getItem(COPY) === text
}

function used(){
    return new Promise(done => {
        if(!navigator.storage || !navigator.storage.estimate) return done(0)

        navigator.storage.estimate().then(e => done(e.usage || 0), () => done(0))
    })
}

function sweepOther(){
    return new Promise(done => {
        let action = Lampa.Cache.db.transaction(['other'], 'readwrite')
        let store  = action.objectStore('other')

        action.oncomplete = action.onerror = action.onabort = () => done()

        store.openCursor().onsuccess = e => {
            let cursor = e.target.result

            if(!cursor) return
            if(!KEEP.test(cursor.key + '')) cursor.delete()

            cursor.continue()
        }
    })
}

function sweep(){
    JUNK_KEYS.forEach(name => localStorage.removeItem(name))

    let work = []

    try{
        work = JUNK_TABLES.map(name => Lampa.Cache.clearTable(name).catch(() => {})).concat(sweepOther())
    }
    catch(e){
        console.log('LiquidGlass', 'light', e.message)
    }

    // база может не ответить: ждать её вечно незачем
    return Promise.race([Promise.all(work), new Promise(done => setTimeout(done, 8000))])
}

function restart(text){
    localStorage.setItem(DONE, text)

    // это не вылет: счётчик неудачных запусков такой перезапуск не считает
    localStorage.setItem('lg_boot', 0)

    window.location.reload()
}

function lighten(){
    Lampa.Noty.show('Убираю лишнее, Lampa перезапустится')

    let before = 0

    return used().then(size => {
        before = size

        return sweep()
    }).then(() => {
        if(!light() && !remember()) return Lampa.Noty.show('Не удалось сохранить копию настроек, поэтому ничего не менял')

        for(let name in LIGHT) Lampa.Storage.set(name, LIGHT[name], true)

        return used().then(size => {
            let freed = Math.round((before - size) / 1048576)

            restart('Система облегчена' + (freed > 0 ? ', освобождено ' + freed + ' МБ' : '') + '. Вернуть: Настройки, Liquid Glass, «Вернуть как было»')
        })
    })
}

function restore(){
    let copy

    try{
        copy = JSON.parse(localStorage.getItem(COPY))
    }
    catch(e){}

    if(!copy) return Lampa.Noty.show('Копия настроек не найдена')

    for(let name in copy){
        if(copy[name] === null) localStorage.removeItem(name)
        else Lampa.Storage.set(name, copy[name], true)
    }

    localStorage.removeItem(COPY)

    restart('Всё вернулось как было')
}

/** Спрашиваем всегда. Первой в фокусе стоит отмена */
export function askLight(){
    let from = Lampa.Controller.enabled().name
    let on   = light()

    let close = () => {
        Lampa.Modal.close()
        Lampa.Controller.toggle(from)
    }

    let html = on
        ? '<p>Вернутся витрина, погода, факты, советы и все ваши прежние настройки. Lampa перезапустится.</p>'
        : `<p><b>Уберу:</b> накопленные временные файлы, большую витрину и фон, погоду, факты, советы на главной, снег, реакции и звуки меню. Постеры станут полегче.</p>
           <p><b>Останется:</b> фильмы, сериалы, «Продолжить», закладки, история, CUB и подписка, расширения, телевидение и плавные анимации.</p>
           <p>Вернуть всё можно в любой момент этой же кнопкой.</p>`

    Lampa.Modal.open({
        title: on ? 'Вернуть как было?' : 'Облегчить систему?',
        html: $('<div class="about lg-light">' + html + '</div>'),
        size: 'medium',
        onBack: close,
        buttons: [
            { name: 'Отмена', onSelect: close },
            { name: on ? 'Да, вернуть' : 'Да, облегчить', onSelect: () => {
                close()

                on ? restore() : lighten()
            } }
        ]
    })
}

/** Телевизор заметно не успевает: подсказываем, где кнопка. Не чаще раза в месяц */
export function hintLight(){
    let last = parseInt(Lampa.Storage.get('lg_light_hint', '0')) || 0

    if(light() || Date.now() - last < 30 * 86400000) return

    Lampa.Storage.set('lg_light_hint', Date.now() + '')
    Lampa.Noty.show('Телевизору тяжело. Помогут Настройки, Liquid Glass, «Облегчить систему»', { time: 8000 })
}

export function initLight(){
    let text = localStorage.getItem(DONE)

    if(!text) return

    localStorage.removeItem(DONE)

    setTimeout(() => Lampa.Noty.show(text, { time: 9000 }), 2500)
}
