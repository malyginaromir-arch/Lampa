/* Раздел «Liquid Glass» в настройках Lampa */
import { yearShow } from './year'
import { applyMode } from './glass'
import { refresh } from './weather'
import { greet, season } from './season'
import icons from './icons'
import { showRoute } from './route'
import { setStyle, guide } from './guide'
import { classic } from './env'
import { setNight } from './sleep'
import { showPhone, togglePhone } from './phone'
import { tabs } from './tabs'
import { menu } from './menu'
import { light, askLight } from './light'
import { showDevice } from './device'

const NAME = 'liquid_glass'

function param(name, type, def, title, descr, extra){
    let data = {
        component: NAME,
        param: { name: 'lg_' + name, type: type, default: def },
        field: { name: title, description: descr }
    }

    if(extra) for(let k in extra){
        if(k == 'onChange' || k == 'onRender') data[k] = extra[k]
        else data.param[k] = extra[k]
    }

    Lampa.SettingsApi.addParam(data)
}

function heading(title){
    Lampa.SettingsApi.addParam({ component: NAME, param: { name: 'lg_t_' + title, type: 'title' }, field: { name: title } })
}

/** Раньше погода и оценки хранились под тем же именем, что и их выключатели: разводим, чтобы выключатель помнил выбор */
function untangle(){
    ;['lg_weather', 'lg_rates'].forEach(name => {
        let value = localStorage.getItem(name)

        if(!value || value.charAt(0) != '{') return

        localStorage.removeItem(name)

        try{
            localStorage.setItem(name + '_data', value)
        }
        catch(e){}
    })
}

export function initSettings(){
    untangle()

    Lampa.SettingsApi.addComponent({ component: NAME, name: 'Liquid Glass', icon: icons.drop })

    let reload = () => Lampa.Noty.show('Применится после перезапуска Lampa')

    heading('Если телевизор подвисает')
    param('light_now', 'button', '', light() ? 'Вернуть как было' : 'Облегчить систему', light() ? 'Сейчас включён облегчённый режим. Вернутся все прежние настройки' : 'Уберёт временные файлы и всё необязательное. Фильмы, сериалы, закладки и анимации останутся. Можно вернуть', { onChange: askLight })
    param('device_now', 'button', '', 'Телевизор', 'Что он умеет, кнопки пульта, клавиатура, приложения', { onChange: showDevice })

    heading('Вид')
    param('style', 'select', 'gtv', 'Оформление', 'Привычный вид — обычная Lampa без изменений, но с кнопкой «Продолжить», оценками и удобствами в плеере', {
        values: { gtv: 'Google TV', kino: 'Кинотеатр', glass: 'Жидкое стекло', classic: 'Привычный вид' },
        onChange: () => {
            if(classic() || !document.body.classList.contains('lg')) return setStyle(classic() ? 'classic' : Lampa.Storage.field('lg_style'))

            Lampa.Storage.set('lg_slow', 'false')

            applyMode()
        }
    })
    param('glass', 'select', 'auto', 'Стекло', 'Для оформления «Жидкое стекло». Авто подбирает вариант под телевизор и упрощает его, если интерфейс начинает тормозить', {
        values: { auto: 'Авто', max: 'Преломление', blur: 'Размытие', lite: 'Лёгкое, без размытия' },
        onChange: () => {
            Lampa.Storage.set('lg_slow', 'false')

            applyMode()
        }
    })
    param('hero', 'trigger', true, 'Витрина на главной', 'Кадр, описание и время окончания для фильма в фокусе', { onChange: reload })
    param('poster', 'trigger', false, 'Постер на странице фильма', '', {
        onChange: v => document.body.classList.toggle('lg-poster', v === true || v === 'true')
    })

    param('tabs', 'trigger', true, 'Вкладки сверху', 'Продолжить, фильмы, сериалы, подборки и телевидение. Меню слева остаётся', { onChange: () => setTimeout(() => tabs(Lampa.Activity.active()), 0) })
    param('shortmenu', 'trigger', true, 'Короткое меню', 'Слева только главное, остальное в пункте «Ещё». Аниме убрано. Выключите, чтобы вернуть все разделы', { onChange: () => setTimeout(menu, 0) })
    param('foryou', 'trigger', true, 'Советы на главной', '«Потому что вы смотрели…» и подборка под настроение', { onChange: reload })
    param('guide_now', 'button', '', 'Где что находится', 'Показать подсказку ещё раз', {
        onChange: () => {
            Lampa.Controller.toggle('content')

            guide()
        }
    })

    heading('Оценки')
    param('rates', 'trigger', true, 'Кинопоиск, Иви и IMDb', 'Название и год фильма отправляются в поиск Иви')
    param('score', 'select', 'auto', 'Общая оценка', 'Одна цифра из всех оценок и ответ, смотреть или нет. Значки меняются по праздникам: снежинки, маски, сердечки', { values: { auto: 'Значки по праздникам', star: 'Всегда звёзды', off: 'Не показывать' }, onChange: reload })
    param('kp_key', 'input', '', 'Ключ для Кинопоиска', 'Необязательно. С бесплатным ключом с kinopoiskapiunofficial.tech оценка Кинопоиска будет почти у всех фильмов', { values: '', placeholder: 'Не указан' })

    heading('Просмотр')
    param('pause', 'trigger', true, 'Экран паузы', 'Часы, погода и факты через 5 секунд после паузы')
    param('guard', 'trigger', true, 'Не давать видео зависать', 'Если видео остановилось, подключится заново с того же места, а если останавливается часто, снизит качество')
    param('buffer', 'select', 'normal', 'Запас загрузки', 'Большой: видео загружается дальше вперёд и реже прерывается. На старых телевизорах может не хватить памяти', { values: { normal: 'Обычный', big: 'Большой' } })
    param('rollback', 'trigger', true, 'Откат после паузы', 'После паузы дольше минуты фильм продолжится на 7–15 секунд раньше')
    param('facts', 'trigger', true, 'Факты о кино', '')
    param('ai', 'trigger', true, 'Факты CUB Premium', 'Загружать «Интересные факты» о фильме на паузе. Нужна подписка, один запрос на фильм')
    param('saver', 'trigger', true, 'Заставка Liquid Glass', 'Заменяет обычную заставку Lampa. Заставки из магазина CUB работают как раньше')

    param('night', 'select', '0', 'Тёплый свет', 'Меньше синего вечером', { values: { 0: 'Выключен', 1: 'Тёплый', 2: 'Теплее', 3: 'Ночной' }, onChange: v => setNight(parseInt(v) || 0) })

    heading('Телефон')
    param('phone', 'trigger', true, 'Поиск с телефона', 'Телефон и телевизор обмениваются сообщениями через открытую службу ntfy.sh. Пока телефон не подключали, связи с ней нет', { onChange: () => setTimeout(togglePhone, 0) })
    param('phone_now', 'button', '', 'Подключить телефон', 'Покажет код для камеры', { onChange: showPhone })

    heading('Связь')
    param('route', 'trigger', true, 'Выбирать быстрый сервер', 'Проверяет серверы каталога и постеров, встроенные в Lampa, включает самый быстрый и предупреждает, если связь плохая')
    param('route_now', 'button', '', 'Проверить связь', '', { onChange: showRoute })

    heading('Погода')
    param('weather', 'trigger', true, 'Показывать погоду', 'Данные Open-Meteo. Без города место определяется по IP через geojs.io', { onChange: () => refresh(true) })
    param('city', 'input', '', 'Город', '', { values: '', placeholder: 'Определить автоматически', onChange: () => refresh(true) })

    heading('Праздник')
    param('year_now', 'button', '', 'Итоги года', 'Сколько и что вы посмотрели', {
        onChange: () => {
            Lampa.Controller.toggle('content')

            yearShow('content')
        }
    })
    param('snow', 'trigger', true, 'Снег на заставке и паузе', 'С 10 декабря по 14 января')
    param('greet', 'trigger', true, 'Новогоднее поздравление', '')

    if(season()) param('greet_now', 'button', '', 'Показать поздравление', '', {
        onChange: () => {
            Lampa.Controller.toggle('content')

            greet()
        }
    })
}
