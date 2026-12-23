/* Собирает src/ в один файл ../liquid-glass.js: стили, шрифты и код вместе, ES5 для старых телевизоров */
const fs = require('fs')
const path = require('path')
const rollup = require('rollup')
const { babel } = require('@rollup/plugin-babel')
const { nodeResolve } = require('@rollup/plugin-node-resolve')
const CleanCSS = require('clean-css')
const { minify } = require('terser')

const assets = {
    name: 'assets',
    transform(code, id){
        if(!/\.css$/.test(id)) return null

        const out = new CleanCSS({ level: 1 }).minify(code)

        if(out.errors.length) throw new Error(out.errors.join('\n'))

        return { code: 'export default ' + JSON.stringify(out.styles), map: null }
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
