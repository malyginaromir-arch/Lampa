import css from './css/style.css'
import cyrillic from '../fonts/onest-cyrillic-wght-normal.woff2'
import latin from '../fonts/onest-latin-wght-normal.woff2'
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
import { initResume, resumeRow } from './resume'

function fonts(){
    let face = (name, src, range, weight) => '@font-face{font-family:"' + name + '";font-display:swap;font-weight:' + weight + ';src:url(' + src + ') format("woff2");unicode-range:' + range + '}'

    return face('LG Onest', cyrillic, 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116', '100 900') +
        face('LG Onest', latin, 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215', '100 900') +
        face('LG Clock', digits, 'U+0020-003A,U+00B0,U+2212', '100 900')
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

    stageMode('hero', false)
    stageMode('full', false)
    stageMode('dim', false)

    if(object.component == 'full' ? fullStart(object) : heroStart(object)) return

    stage('')
}

function start(){
    let style = document.createElement('style')

    style.id          = 'liquid-glass'
    style.textContent = fonts() + css

    document.head.appendChild(style)
    document.body.classList.add('lg')

    step('glass',    initGlass)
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
    step('resume',   initResume)
    step('route',    initRoute)
    step('tv',       initTv)
    step('guard',    initGuard)
    step('speed',    watchSpeed)

    Lampa.Listener.follow('activity', e => {
        if(e.type == 'start') step('screen', () => screen(e.object))
    })

    step('screen', () => screen(Lampa.Activity.active()))

    Lampa.Layer.update()

    console.log('LiquidGlass', 'ready __VERSION__')
}

function modern(){
    // старше 2018 года — оставляем родной вид Lampa, он там быстрее
    return Boolean(window.CSS && CSS.supports && CSS.supports('--a', '0'))
}

if(!window.liquid_glass_ready && window.Lampa && modern()){
    window.liquid_glass_ready = true

    Lampa.Manifest.plugins = {
        type: 'other',
        version: '__VERSION__',
        name: 'Liquid Glass',
        description: 'Дизайн в стиле Liquid Glass, экран паузы, погода, факты и таймер сна'
    }

    step('settings', initSettings)
    step('row', resumeRow)

    if(window.appready) start()
    else Lampa.Listener.follow('app', e => { if(e.type == 'ready') start() })
}
