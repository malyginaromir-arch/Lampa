/*
 * Открытый эфир телеканалов. Только адреса, которые раздают сами каналы на своих сайтах, без платных пакетов и перепродажи.
 * Несколько адресов — запасные: если первый не ответил, включится следующий.
 */
const VGTRK = 'https://stream.smotrim.ru/hls2/'
const LIVE  = 'https://live.smotrim.ru/vgtrk/0/'
const LTV   = 'https://ltvlive3167.bstrm.net/ltvlive/_definst_/'
const LSM   = 'https://lsm.eu.cdns-redge.media/livehls/o2/lsm-live/live/'
const EURO  = 'https://cdn-euronews.akamaized.net/live/eds/euronews-'
const F24   = 'https://live.france24.com/hls/live/'

export default [
    ['Россия', [
        ['Первый канал', 'https://edge1.1internet.tv/dash-live2/streams/1tv-dvr/1tvdash.mpd'],
        ['Россия 1', LIVE + 'russia1-hd/index.m3u8', VGTRK + 'russia_hd/playlist_6.m3u8'],
        ['НТВ', 'https://cdn-dvr.ntv.ru/ntv0_hd/index.m3u8', 'https://cdn.ntv.ru/ntv-spb/index.m3u8'],
        ['Россия К', LIVE + 'kultura-hd/index.m3u8', VGTRK + 'russia_k/playlist_5.m3u8'],
        ['Россия 24', LIVE + 'russia24-hd/index.m3u8', VGTRK + 'russia24_hd/playlist_5.m3u8'],
        ['ТВ Центр', 'https://tvc-hls.cdnvideo.ru/tvc-res/smil:vd9221.smil/playlist.m3u8'],
        ['Звезда', 'https://tvchannelstream1.tvzvezda.ru/cdn/tvzvezda/playlist.m3u8'],
        ['Спас', 'https://spas.mediacdn.ru/cdn/spas/playlist.m3u8', 'https://tvspas.mediacdn.ru/cdn/spas/playlist.m3u8'],
        ['РБК', 'https://online-video.rbc.ru/spb/rbctv_spb.m3u8'],
        ['Москва 24', VGTRK + 'moscow_24/playlist_3.m3u8'],
        ['Доверие', VGTRK + 'doverie/playlist_3.m3u8']
    ]],
    ['Латвия', [
        ['LTV1', LSM + 'ltv1_pasaule/live.livx/playlist.m3u8', LTV + 'ltvlive_ltv06_ltv1_g_x44_43186_default_1326_hls.smil/chunklist.m3u8'],
        ['LTV7', LSM + 'ltv7_pasaule/live.livx/playlist.m3u8', LTV + 'ltvlive_ltv07_ltv7_g_eb0_43187_default_1327_hls.smil/chunklist.m3u8'],
        ['ReTV', 'https://retv2132.bstrm.net/slive/_definst_/retv_retv_channel_5k7_42787_default_891_hls.smil/playlist.m3u8', 'https://retv2132.cloudycdn.services/slive/_definst_/retv_retv_channel_5k7_42787_default_891_hls.smil/playlist.m3u8'],
        ['TV Jūrmala', 'https://air.star.lv/TV_Jurmala_multistream/index.m3u8'],
        ['Vidusdaugavas TV', 'https://straume.vdtv.lv/vdtv2/index.m3u8']
    ]],
    ['Эстония и Литва', [
        ['ETV', 'https://sb.err.ee/live/etv.m3u8'],
        ['ETV2', 'https://sb.err.ee/live/etv2.m3u8'],
        ['ETV+ на русском', 'https://sb.err.ee/live/etvpluss.m3u8'],
        ['LRT', 'https://stream-syncwords.lrt.lt/out/v1/channel-group-lrt-portal-prod-01/channel-lrt-portal-prod-01/endpoint-lrt-portal-prod-01/index.m3u8'],
        ['LRT Plius', 'https://stream-live.lrt.lt/plius/master.m3u8'],
        ['LRT Lituanica', 'https://stream-live.lrt.lt/lituanica/master.m3u8']
    ]],
    ['Европа', [
        ['Euronews на русском', EURO + 'ru/25071/index.m3u8'],
        ['Euronews English', EURO + 'en/25002/index.m3u8'],
        ['France 24 English', F24 + '2037218/F24_EN_HI_HLS/master_2300.m3u8', F24 + '2037218-b/F24_EN_HI_HLS/master_2300.m3u8'],
        ['France 24 Français', F24 + '2037179/F24_FR_HI_HLS/master_2300.m3u8', F24 + '2037179-b/F24_FR_HI_HLS/master_2300.m3u8'],
        ['Das Erste', 'https://daserste-live.ard-mcdn.de/daserste/live/hls/int/master.m3u8'],
        ['ARTE Deutsch', 'https://artesimulcast.akamaized.net/hls/live/2030993/artelive_de/index.m3u8'],
        ['ARTE Français', 'https://artesimulcast.akamaized.net/hls/live/2031003/artelive_fr/index.m3u8'],
        ['TV5Monde Info', 'https://ott.tv5monde.com/Content/HLS/Live/channel(info)/variant.m3u8'],
        ['Rai News 24', 'https://rainews1-live.akamaized.net/hls/live/598326/rainews1/rainews1/playlist.m3u8'],
        ['Canal 24 Horas', 'https://rtvelivestream.rtve.es/rtvesec/24h/24h_main_dvr.m3u8', 'https://ztnr.rtve.es/ztnr/1694255.m3u8']
    ]]
]
