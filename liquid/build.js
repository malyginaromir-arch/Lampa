/* Собирает src/ в один файл ../liquid-glass.js: стили, шрифты и код вместе, ES5 для старых телевизоров */
const fs = require('fs')
const path = require('path')
const rollup = require('rollup')
const { babel } = require('@rollup/plugin-babel')
const { nodeResolve } = require('@rollup/plugin-node-resolve')
const CleanCSS = require('clean-css')
const { minify } = require('terser')

/*
 * Телевизоры до 2018 года не знают переменных CSS. Подставляем значения сразу,
 * а оттенок кадра, который меняется на ходу, пишем дважды: обычным цветом и переменной.
 */
function flatten(css){
    const vars = {}

    css.replace(/[{;](--[a-z-]+):([^;{}]+)(?=[;}])/g, (m, name, value) => { vars[name] = value })

    // объявление стоит только после { или ; — иначе под замену попадёт селектор вида .lg--kino:not(…)
    return css.replace(/([{;])(?:--[a-z-]+:[^;{}]+(?:;|(?=})))+/g, '$1').replace(/([{;])([a-z-]+:[^;{}]*var\(--[^;{}]*)/g, (m, start, rule) => {
        const plain = rule.replace(/var\((--(?!ink)[a-z-]+)\)/g, (v, name) => vars[name])

        return start + (plain.indexOf('var(--ink)') < 0 ? plain : plain.replace(/var\(--ink\)/g, vars['--ink']) + ';' + plain.replace(/var\(--ink\)/g, 'var(--ink,' + vars['--ink'] + ')'))
    })
}

const assets = {
    name: 'assets',
    transform(code, id){
        if(!/\.css$/.test(id)) return null

        const out = new CleanCSS({ level: 1 }).minify(code)

        if(out.errors.length) throw new Error(out.errors.join('\n'))

        return { code: 'export default ' + JSON.stringify(flatten(out.styles)), map: null }
    },
    load(id){
        if(!/\.woff2$/.test(id)) return null

        return 'export default ' + JSON.stringify('data:font/woff2;base64,' + fs.readFileSync(id).toString('base64'))
    }
}

async function build(){
    const bundle = await rollup.rollup({
        input: path.join(__dirname, 'src/index.js'),
        plugins: [
            assets,
            nodeResolve(),
            babel({
                babelHelpers: 'bundled',
                configFile: false,
                extensions: ['.js'],
                presets: [['@babel/preset-env', { targets: { chrome: '47', safari: '9' }, loose: true, modules: false }]]
            })
        ]
    })

    const { output } = await bundle.generate({ format: 'iife', strict: false })
    const { version } = require('./package.json')
    const min = await minify(output[0].code.replace(/__VERSION__/g, version), { ecma: 5, format: { comments: false, ascii_only: false } })
    const banner = '/*! Liquid Glass для Lampa ' + version + ' | GPL-2.0 | исходники: папка liquid/ | шрифты Onest и Roboto Flex: SIL OFL 1.1 */\n'

    fs.writeFileSync(path.join(__dirname, '../liquid-glass.js'), banner + min.code)

    console.log('liquid-glass.js', Math.round(min.code.length / 1024) + ' KB')
}

build().catch(e => { console.error(e); process.exit(1) })
