/* Погода: Open-Meteo, без ключа и регистрации */
import { opt, now, dayShort, two } from './env'

const LIFE = 20 * 60 * 1000

let data = null
let busy = false
let subs = []

const CODES = [
    [[0], 'ясно', 'clear'],
    [[1], 'почти ясно', 'clear'],
    [[2], 'переменная облачность', 'partly'],
    [[3], 'пасмурно', 'cloud'],
    [[45, 48], 'туман', 'fog'],
    [[51, 53, 55], 'морось', 'rain'],
    [[56, 57, 66, 67], 'ледяной дождь', 'rain'],
    [[61], 'небольшой дождь', 'rain'],
    [[63], 'дождь', 'rain'],
    [[65], 'сильный дождь', 'rain'],
    [[71], 'небольшой снег', 'snowfall'],
    [[73, 77], 'снег', 'snowfall'],
    [[75], 'сильный снег', 'snowfall'],
    [[80, 81, 82], 'ливень', 'rain'],
    [[85, 86], 'снегопад', 'snowfall'],
    [[95, 96, 99], 'гроза', 'storm']
]

export function describe(code, is_day){
    let found = CODES.filter(c => c[0].indexOf(code) >= 0)[0] || [0, '', 'cloud']
    let icon  = found[2]

    if(icon == 'clear') icon = is_day ? 'clear_day' : 'clear_night'

    return { text: found[1], icon: icon }
}

export function degrees(t){
    let r = Math.round(t)

    return (r < 0 ? '−' + Math.abs(r) : (r === 0 ? 0 : r)) + '°'
}

function json(url, ok, fail){
    $.ajax({ url: Lampa.Utils.protocol() + url, dataType: 'json', timeout: 9000, success: ok, error: fail })
}

function locate(ok, fail){
    let city  = (opt('city') || '').trim()
    let saved = Lampa.Storage.get('lg_place', '{}')

    if(saved && saved.lat !== undefined && saved.query === city && (city || Date.now() - saved.time < 24 * 3600000)) return ok(saved)

    let done = place => {
        place.query = city
        place.time  = Date.now()

        Lampa.Storage.set('lg_place', place)

        ok(place)
    }

    if(city){
        json('geocoding-api.open-meteo.com/v1/search?count=1&language=ru&name=' + encodeURIComponent(city), r => {
            let p = r && r.results && r.results[0]

            p ? done({ name: p.name, lat: p.latitude, lon: p.longitude }) : fail()
        }, fail)
    }
    else{
        json('get.geojs.io/v1/ip/geo.json', r => {
            let lat = parseFloat(r && r.latitude)
            let lon = parseFloat(r && r.longitude)

            if(isNaN(lat) || isNaN(lon)) return fail()

            // координат с точностью до города достаточно
            done({ name: '', lat: Math.round(lat * 10) / 10, lon: Math.round(lon * 10) / 10 })
        }, fail)
    }
}

function parse(r, place){
    let state = describe(r.current.weather_code, r.current.is_day)
    let base  = now()
    let mark  = base.getFullYear() + '-' + two(base.getMonth() + 1) + '-' + two(base.getDate()) + 'T' + two(base.getHours())
    let start = 0

    r.hourly.time.forEach((t, i) => { if(t.slice(0, 13) <= mark) start = i })

    let hours = []

    for(let i = start + 1; i < r.hourly.time.length && hours.length < 5; i += 2){
        hours.push({
            time: r.hourly.time[i].slice(11, 16),
            temp: degrees(r.hourly.temperature_2m[i]),
            icon: describe(r.hourly.weather_code[i], r.hourly.is_day[i]).icon
        })
    }

    return {
        time: Date.now(),
        query: place.query,
        city: place.name,
        temp: degrees(r.current.temperature_2m),
        feels: degrees(r.current.apparent_temperature),
        wind: Math.round(r.current.wind_speed_10m),
        text: state.text,
        icon: state.icon,
        code: r.current.weather_code,
        min: degrees(r.daily.temperature_2m_min[0]),
        max: degrees(r.daily.temperature_2m_max[0]),
        sunset: (r.daily.sunset[0] || '').slice(11, 16),
        hours: hours,
        days: r.daily.time.slice(1, 4).map((d, i) => ({
            name: dayShort(new Date(d.replace(/-/g, '/'))),
            icon: describe(r.daily.weather_code[i + 1], 1).icon,
            max: degrees(r.daily.temperature_2m_max[i + 1]),
            min: degrees(r.daily.temperature_2m_min[i + 1])
        }))
    }
}

export function refresh(force){
    if(!opt('weather')){
        data = null

        return emit()
    }

    if(busy || (!force && data && Date.now() - data.time < LIFE)) return

    busy = true

    let fail = () => { busy = false }

    locate(place => {
        json('api.open-meteo.com/v1/forecast?latitude=' + place.lat + '&longitude=' + place.lon +
            '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day' +
            '&hourly=temperature_2m,weather_code,is_day' +
            '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunset' +
            '&wind_speed_unit=ms&timezone=auto&forecast_days=4', r => {
            busy = false

            try{
                data = parse(r, place)

                Lampa.Storage.set('lg_weather_data', data)

                emit()
            }
            catch(e){
                console.log('LiquidGlass', 'weather parse error', e.message)
            }
        }, fail)
    }, fail)
}

function emit(){
    subs.forEach(fn => fn(data))
}

export function weather(){
    // старше трёх часов — уже не погода
    return data && Date.now() - data.time < 3 * 3600000 ? data : null
}

export function onWeather(fn){
    subs.push(fn)

    if(weather()) fn(data)
}

export function initWeather(){
    let saved = Lampa.Storage.get('lg_weather_data', '{}')

    if(opt('weather') && saved && saved.time && saved.query === (opt('city') || '').trim()) data = saved

    refresh()

    setInterval(refresh, 5 * 60 * 1000)
}
