/* Свои иконки: сетка 24, линия 1.7 */

const svg = body => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg">' + body + '</svg>'

const CLOUD = '<path d="M7 18.2a4.1 4.1 0 0 1-.5-8.2 5.6 5.6 0 0 1 10.8-.9 4.6 4.6 0 0 1 .2 9.1z"/>'
const CLOUD_UP = '<path d="M7 14.8a4 4 0 0 1-.5-8 5.5 5.5 0 0 1 10.6-.9 4.5 4.5 0 0 1 .3 8.9z"/>'

export default {
    more: svg('<circle cx="5.500" cy="12" r="1.200"/><circle cx="12" cy="12" r="1.200"/><circle cx="18.500" cy="12" r="1.200"/>'),
    go: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7.4 4.9v14.2c0 .9 1 1.5 1.8 1l11-7.1c.7-.5.7-1.5 0-2l-11-7.1c-.8-.5-1.8 0-1.8 1z"/></svg>',
    down: svg('<path d="M6 9.500l6 6 6-6"/>'),
    menu: svg('<path d="M4 6.5h16M4 12h16M4 17.5h10"/>'),
    picks: svg('<path d="M12 3.4l2.2 5.4 5.8.4-4.5 3.7 1.5 5.7-5-3.1-5 3.1 1.5-5.7L4 9.200l5.800-.4z"/>'),
    sound: svg('<path d="M4 9.600v4.800h3.200l4.600 3.800V5.800L7.200 9.600z"/><path d="M15.300 9.200a4 4 0 0 1 0 5.600M17.900 6.700a7.500 7.500 0 0 1 0 10.600"/>'),
    subs: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7 11.500h4M14 11.500h3M7 15h7M17 15h.01"/>'),
    quality: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M7.200 9.200v5.600M11 9.200v5.600M7.200 12H11M14 9.200v5.600h1.200a2.800 2.800 0 0 0 0-5.600z"/>'),
    speed: svg('<path d="M4.800 17.500a8.400 8.400 0 1 1 14.400 0M12 13.400l3.600-4.200"/><circle cx="12" cy="13.800" r="1.200" fill="currentColor"/>'),
    size: svg('<path d="M9 4.500H4.500V9M15 4.500h4.500V9M9 19.500H4.500V15M15 19.500h4.500V15"/>'),
    list: svg('<path d="M4 6.500h11M4 12h11M4 17.500h7M17.500 11.800v6l4-3z"/>'),
    buffer: svg('<path d="M12 4v10.200M7.800 10.200l4.200 4.200 4.200-4.200M5 19.500h14"/>'),
    phone: svg('<rect x="6.500" y="2.800" width="11" height="18.400" rx="2.800"/><path d="M10.800 18h2.400"/>'),
    control: svg('<rect x="3" y="4" width="18" height="6.4" rx="3.2"/><circle cx="17.6" cy="7.2" r="1.3" fill="currentColor"/><rect x="3" y="13.6" width="18" height="6.4" rx="3.2"/><circle cx="6.4" cy="16.8" r="1.3" fill="currentColor"/>'),
    moon: svg('<path d="M19.8 14.6A8.3 8.3 0 0 1 9.4 4.2a8.3 8.3 0 1 0 10.4 10.4z"/>'),
    warm: svg('<circle cx="12" cy="12" r="4"/><path d="M12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M5.6 18.4l1.1-1.1M17.3 6.7l1.1-1.1"/>'),
    snow: svg('<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.8 4.6 12 6.8l2.2-2.2M9.8 19.4 12 17.2l2.2 2.2M4 10.6l3-.8-.8-3M20 13.4l-3 .8.8 3M20 10.6l-3-.8.8-3M4 13.4l3 .8-.8 3"/>'),
    person: svg('<circle cx="12" cy="8.5" r="3.6"/><path d="M5 19.5c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6"/>'),
    net: svg('<path d="M3.6 9.4a12 12 0 0 1 16.8 0M6.6 12.8a7.7 7.7 0 0 1 10.8 0M9.5 16a3.6 3.6 0 0 1 5 0"/><circle cx="12" cy="18.9" r="1.2" fill="currentColor" stroke="none"/>'),
    play: svg('<rect x="2.8" y="5.4" width="18.4" height="13.2" rx="4"/><path d="M10.2 9.4v5.2l4.4-2.6z" fill="currentColor"/>'),
    tv: svg('<rect x="2.8" y="6.8" width="18.4" height="12.6" rx="3"/><path d="M8 2.9l4 3.9 4-3.9"/>'),
    drop: svg('<path d="M12 3.4c3.4 4 5.6 6.9 5.6 10.1a5.6 5.6 0 0 1-11.2 0c0-3.2 2.2-6.1 5.6-10.1z"/><path d="M9.2 14.2a2.8 2.8 0 0 0 2.4 2.4"/>'),
    screen: svg('<rect x="3" y="4.5" width="18" height="12.4" rx="2.6"/><path d="M9 20h6M7 13.6l3-3.2 2.4 2.4 1.6-1.6 3 2.8"/>'),
    year: svg('<path d="M5 20v-6M10 20V9M15 20v-8M20 20V5"/>'),
    dice: svg('<rect x="4" y="4" width="16" height="16" rx="4.4"/><g fill="currentColor" stroke="none"><circle cx="8.8" cy="8.8" r="1.3"/><circle cx="15.2" cy="15.2" r="1.3"/><circle cx="12" cy="12" r="1.3"/></g>'),
    end: svg('<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3 2"/>'),
    bell: svg('<path d="M6.4 10.2a5.6 5.6 0 0 1 11.2 0c0 4 1.7 5.6 1.7 6H4.7c0-.4 1.7-2 1.7-6zM10 19.4a2.2 2.2 0 0 0 4 0"/>'),
    clear_day: svg('<circle cx="12" cy="12" r="4.3" fill="currentColor"/><path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/>'),
    clear_night: svg('<path fill="currentColor" d="M19.8 14.6A8.3 8.3 0 0 1 9.4 4.2a8.3 8.3 0 1 0 10.4 10.4z"/>'),
    partly: svg('<path d="M9 6.2A4 4 0 0 1 16 5M12.6 1.4v1.2M18.6 4.2l-.9.8M6.8 3.6l.8.9"/>' + CLOUD),
    cloud: svg(CLOUD),
    fog: svg('<path d="M6.6 12.4a3.7 3.7 0 0 1-.1-7.3 5.4 5.4 0 0 1 10.5-.6 4 4 0 0 1 .6 7.9M4 16h16M7 19.6h10"/>'),
    rain: svg(CLOUD_UP + '<path d="M8.4 17.8 7.4 20M12.4 17.8l-1 2.2M16.4 17.8l-1 2.2"/>'),
    snowfall: svg(CLOUD_UP + '<g fill="currentColor" stroke="none"><circle cx="8" cy="18" r="1.1"/><circle cx="12" cy="20.4" r="1.1"/><circle cx="16" cy="18" r="1.1"/></g>'),
    storm: svg(CLOUD_UP + '<path d="m12.6 16.4-2 3h3l-2 3"/>')
}
