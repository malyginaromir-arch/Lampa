import css from './css/style.css'
import cyrillic from '../fonts/onest-cyrillic-400.woff2'
import cyrillicBold from '../fonts/onest-cyrillic-600.woff2'
import latin from '../fonts/onest-latin-400.woff2'
import latinBold from '../fonts/onest-latin-600.woff2'
import digits from '../fonts/clock.woff2'

import { initSettings } from './settings'
import { initGlass, watchSpeed } from './glass'
import { initWeather } from './weather'
import { initStage, stage, stageMode } from './stage'
import { initHero, heroStart } from './hero'
import { initFull, fullStart } from './full'
import { initHead } from './head'
import { initPanel } from './panel'
import { initPause } from './pause'
import { initSaver } from './screensaver'
import { initControl } from './control'
import { initSleep, initNight } from './sleep'
import { initSeason } from './season'
import { initRoute } from './route'
import { initTv } from './tv'
import { initGuard } from './guard'
import { initRates } from './rates'
import { initResume } from './resume'
import { initGo, goRow } from './go'
import { initTabs, tabs } from './tabs'
import { initPicks, pickRows } from './picks'
import { initQuick } from './quick'
import { initPhone } from './phone'
import { initGuide } from './guide'
import { initPictures } from './pictures'
import { initMenu } from './menu'
import { initYear } from './year'
import { initLight } from './light'
import { initDevice } from './device'
import { initRemote } from './remote'
import { initSubscription } from './subscription'
import { initCursor } from './cursor'
import { initPlugins } from './plugins'

function fonts(){
    let face = (name, src, range, weight) => '@font-face{font-family:"' + name + '";font-display:swap;font-weight:' + weight + ';src:url(' + src + ') format("woff2");unicode-range:' + range + '}'

    const CYR = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116'
    const LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215'

    // два обычных начертания вместо одного переменного: на Samsung 2020-2021 годов у переменного шрифта буквы налезают друг на друга
    return face('LG Onest', cyrillic, CYR, 400) + face('LG Onest', cyrillicBold, CYR, 600) +
        face('LG Onest', latin, LAT, 400) + face('LG Onest', latinBold, LAT, 600) +
        face('LG Clock', digits, 'U+0020-003A,U+00B0,U+2212', 400)
}

/** Каждый шаг отдельно: если одна часть не подошла к версии Lampa, остальные работают */
function step(name, call){
    try{
        call()
    }
    catch(e){
        console.log('LiquidGlass', 'step ' + name + ' failed:', e.message, e.stack)
    }
}

function screen(object){
    if(!object) return

    tabs(object)

    stageMode('hero', false)
    stageMode('full', false)
    stageMode('dim', false)

    if(object.component == 'full' ? fullStart(object) : heroStart(object)) return

    stage('')
}

/** Lampa дважды подряд закрылась сразу после запуска — включаем облегчённый режим */
function careful(){
    let fails = parseInt(localStorage.getItem('lg_boot')) || 0

    localStorage.setItem('lg_boot', fails + 1)

    setTimeout(() => localStorage.setItem('lg_boot', 0), 20000)

    if(fails < 2 || Lampa.Storage.get('lg_slow', 'false')) return

    Lampa.Storage.set('lg_slow', 'true')
    Lampa.Noty.show('Lampa закрывалась сразу после запуска. Включил облегчённый режим')
}

function start(){
    step('careful', careful)

    let style = document.createElement('style')

    style.id          = 'liquid-glass'
    style.textContent = fonts() + css

    document.head.appendChild(style)

    step('glass',    initGlass)
    step('pictures', initPictures)
    step('stage',    initStage)
    step('weather',  initWeather)
    step('sleep',    initSleep)
    step('night',    initNight)
    step('control',  initControl)
    step('head',     initHead)
    step('hero',     initHero)
    step('full',     initFull)
    step('panel',    initPanel)
    step('pause',    initPause)
    step('saver',    initSaver)
    step('season',   initSeason)
    step('rates',    initRates)
    step('resume',   initResume)
    step('route',    initRoute)
    step('picks',    initPicks)
    step('tv',       initTv)
    step('year',     initYear)
    step('subscription', initSubscription)
    step('menu',     initMenu)
    step('go',       initGo)
    step('tabs',     initTabs)
    step('quick',    initQuick)
    step('phone',    initPhone)
    step('light',    initLight)
    step('device',   initDevice)
    step('remote',   initRemote)
    step('guide',    initGuide)
    step('guard',    initGuard)
    step('cursor',   initCursor)
    step('speed',    watchSpeed)

    Lampa.Listener.follow('activity', e => {
        if(e.type == 'start') step('screen', () => screen(e.object))
    })

    step('screen', () => screen(Lampa.Activity.active()))

    Lampa.Layer.update()

    console.log('LiquidGlass', 'ready __VERSION__')
}

function modern(){
    return Boolean(window.CSS && CSS.supports && CSS.supports('display', 'flex') && window.Promise && Element.prototype.closest)
}

/** Не молчим: иначе в списке расширение включено, а на экране ничего не меняется */
function tooOld(){
    let say = () => Lampa.Noty && Lampa.Noty.show('Liquid Glass не работает на этом телевизоре: браузер слишком старый')

    if(window.appready) say()
    else Lampa.Listener.follow('app', e => { if(e.type == 'ready') setTimeout(say, 3000) })
}

if(!window.liquid_glass_ready && window.Lampa && modern()){
    window.liquid_glass_ready = true

    Lampa.Manifest.plugins = {
        type: 'other',
        version: '__VERSION__',
        name: 'Liquid Glass',
        description: 'Вид Google TV, «Продолжить» одной кнопкой, оценки Кинопоиска и Иви, телевидение, поиск с телефона'
    }

    step('settings', initSettings)
    step('plugins', initPlugins)
    step('row', goRow)
    step('rows', pickRows)

    if(window.appready) start()
    else Lampa.Listener.follow('app', e => { if(e.type == 'ready') start() })
}
else if(!window.liquid_glass_ready && window.Lampa) tooOld()
