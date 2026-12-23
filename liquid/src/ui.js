import icons from './icons'

export function icon(name){
    return '<span class="lg-ico lg-ico--' + name + '">' + (icons[name] || '') + '</span>'
}
