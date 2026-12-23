/*
  Project data layer — V0.2.

  Every string here was lifted from the production site at rusanivsky.com.
  Nothing is invented: no titles, clients, credits, roles or dates that the
  live site does not already state. `year` stays null wherever the source
  content never named one — an omitted year is honest, a guessed one is not.

  A project is the unit. A project that is both filmed and edited appears
  once, with two roles, not twice under two practices.

  Media ids are stable and independent of filenames, so the `src` field can
  later be repointed at media.rusanivsky.com without the id changing.
*/

import designCases from './design-projects.json' with { type: 'json' };

import photoSequences from './photo-sequences.json' with { type: 'json' };

const POSTER = '/media/video/posters/';
const THUMB = '/media/video/thumbs/';
/* Our own films are served from Cloudflare R2 through the rusanivsky-video
   Worker (workers/video) instead of YouTube; a `cf` item plays in our own
   <video>. The YouTube id beside each one is kept on purpose — it is the way
   back, not dead code. Do not remove it in a clean-up. */
const CF_VIDEO = 'https://rusanivsky-video.rusanivsky-f9d.workers.dev/';

/* Photography series reuse the production running order, which is already an
   edit rather than a dump. `lead` is how many frames open the project page;
   the rest stay one click away instead of being thrown out. */
function series(key, leadCount) {
  return photoSequences[key].map((f, i) => ({
    id: `ph-${key}-${String(i + 1).padStart(3, '0')}`,
    type: 'image',
    src: f.src,
    alt: f.alt,
    lead: i < leadCount,
  }));
}

function video(platform, id, title, poster) {
  return { id: `vd-${id}`, type: 'video', platform, videoId: id, title, poster };
}

// Shared by the episode page and the YD series so their video source stays in sync.
const zhekaRozbery7 = video('yt', '_t_72SQRkOM', 'Жека, Розбери! Розбір ваших інтерʼєрів 7.0', `${THUMB}yt-_t_72SQRkOM.webp`);

export const projects = [
  {
    id: 'p-zheka-rozbery-7',
    slug: 'zheka-rozbery-7',
    title: { en: 'Zheka, Rozbery! — Interior Reviews 7.0', ua: 'Жека, Розбери! Розбір ваших інтерʼєрів 7.0' },
    year: null,
    client: null,
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Editing'],
    scopeRole: { en: 'Editing and motion design', ua: 'Монтаж і моушн-дизайн' },
    shortDescription: {
      en: 'Episode 7.0 of Yevheniia Dubrovska’s interior review series.',
      ua: 'Випуск 7.0 серії розборів інтерʼєрів Євгенії Дубровської.',
    },
    credits: [
      { en: 'Editing and motion design — Kyrylo Rusanivsky', ua: 'Монтаж і моушн-дизайн — Кирило Русанівський' },
    ],
    cover: `${THUMB}yt-_t_72SQRkOM.webp`,
    media: [
      zhekaRozbery7,
    ],
    externalLinks: [{ label: 'YouTube', href: 'https://www.youtube.com/watch?v=_t_72SQRkOM' }],
    featured: false,
  },

  {
    id: 'p-sounds-of-chornobyl',
    slug: 'sounds-of-chornobyl',
    title: { en: 'Sounds of Chornobyl', ua: 'Sounds of Chornobyl' },
    year: null,
    client: 'Ukrainian Cultural Foundation',
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Camera'],
    shortDescription: {
      en: 'A music project for the anniversary of the disaster: a documentary film and two performances recorded inside the exclusion zone.',
      ua: 'Музичний проєкт до річниці катастрофи: документальний фільм і два виступи, зняті в зоні відчуження.',
    },
    credits: [
      { en: 'Director — Valeriy Korshunov', ua: 'Режисер — Валерій Коршунов' },
      { en: 'Camera Operators — Dmytro Zolotov and Kyrylo Rusanivsky', ua: 'Оператори — Дмитро Золотов і Кирило Русанівський' },
      { en: 'FPV Drone Pilots (Zbroy Films) — Andrii Zbroy, Sviatoslav Zbroy', ua: 'FPV-пілоти (Zbroy Films) — Андрій Зброй, Святослав Зброй' },
      { en: 'Video Editing & Color — Valeriy Korshunov, Serhii Zeinalov, Maria Illina', ua: 'Монтаж і колір — Валерій Коршунов, Сергій Зейналов, Марія Ілліна' },
    ],
    cover: `${THUMB}yt-m3JY9PaAo9s.webp`,
    media: [
      video('yt', 'm3JY9PaAo9s', 'Sounds of Chornobyl — a music project for the anniversary of the disaster', `${THUMB}yt-m3JY9PaAo9s.webp`),
      video('yt', '5Fm88FAd9Ng', 'Zavoloka for SOUNDS OF CHORNOBYL', `${THUMB}yt-5Fm88FAd9Ng.webp`),
      video('yt', '4Ai9QeqAmCU', 'Voin Oruwu for SOUNDS OF CHORNOBYL', `${THUMB}yt-4Ai9QeqAmCU.webp`),
    ],
    externalLinks: [],
    featured: false,
  },

  {
    id: 'p-kmbs-defence',
    slug: 'kmbs-defence-programmes',
    title: { en: 'Strategic and Security Programmes', ua: 'Стратегічні та безпекові програми' },
    year: '2024–2025',
    client: 'Kyiv-Mohyla Business School',
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Camera', 'Editing'],
    shortDescription: {
      en: 'Videos for the business school for leaders in business, government and defence: graduations, programme starts and the signing of a memorandum.',
      ua: 'Відео для бізнес-школи для лідерів бізнесу, держави та сектору безпеки й оборони: випуски, старти програм і підписання меморандуму.',
    },
    credits: [
      { en: 'Camera Operator & Editor — Kyrylo Rusanivsky', ua: 'Оператор і режисер монтажу — Кирило Русанівський' },
    ],
    cover: `${POSTER}das-graduation-episode-3-poster.webp`,
    media: [
      { ...video('cf', 'das-graduation-episode-3', 'Strategic Program for the Development of the Defense Forces of Ukraine’s Armament System — Graduation 2025', `${POSTER}das-graduation-episode-3-poster.webp`), src: `${CF_VIDEO}short-form/das-graduation-episode-3-1080.mp4` }, // YouTube HP4ujuCuX2I — не видаляти, відкат
      { ...video('cf', 'slp-episode-5', 'Strategic Leadership Program in Security and Defense of Ukraine — Graduation 2025', `${POSTER}slp-episode-5-poster.webp`), src: `${CF_VIDEO}short-form/slp-episode-5-1080.mp4` }, // YouTube I822C4jGDY4 — не видаляти, відкат
      { ...video('cf', 'ssa-start-2025', 'School of Strategic Architect — Start 2025', `${POSTER}ssa-start-2025-poster.webp`), src: `${CF_VIDEO}short-form/ssa-start-2025-1080.mp4` }, // YouTube rmt8Y3PYLXw — не видаляти, відкат
      { ...video('cf', 'das-graduation-2024', 'Strategic Program for the Development of the Defense Forces of Ukraine’s Armament System — Graduation Ceremony 2024', `${POSTER}das-graduation-2024-poster.webp`), src: `${CF_VIDEO}short-form/das-graduation-2024-1080.mp4` }, // YouTube 2UqVxbKSs18 — не видаляти, відкат
      { ...video('cf', 'slp-graduation-2024', 'Strategic Leadership Program in Security and Defense of Ukraine — Graduation 2024', `${POSTER}slp-graduation-2024-poster.webp`), src: `${CF_VIDEO}short-form/slp-graduation-2024-1080.mp4` }, // YouTube QweaFhMj4tw — не видаляти, відкат
      { ...video('cf', 'ssa-start-2024', 'School of Strategic Architect — Start 2024', `${POSTER}ssa-start-2024-poster.webp`), src: `${CF_VIDEO}short-form/ssa-start-2024-1080.mp4` }, // YouTube GAxQnmNF2pU — не видаляти, відкат
      { ...video('cf', 'signing-the-memorandum', 'Signing a memorandum during the Strategic Program for the Development of the Defense Forces of Ukraine’s Armament System', `${POSTER}signing-the-memorandum-poster.webp`), src: `${CF_VIDEO}reels/signing-the-memorandum-1080.mp4` }, // YouTube 6SaVeSP4txE — не видаляти, відкат
    ],
    externalLinks: [],
    featured: true,
    featuredOrder: 2,
  },

  {
    id: 'p-leadership-and-resilience',
    slug: 'leadership-and-resilience',
    title: { en: 'Leadership and Resilience', ua: 'Лідерство і Стійкість' },
    year: '2025–2026',
    client: 'Ukrainian Defenders Leadership Center, NaUKMA',
    clientLabel: { en: 'Ukrainian Defenders Leadership Center, NaUKMA', ua: 'Центр лідерства захисників України НаУКМА' },
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Camera', 'Editing'],
    shortDescription: {
      en: 'Reportage films about a leadership programme for veterans at the National University of Kyiv-Mohyla Academy: the autumn 2025 and spring 2026 cohorts.',
      ua: 'Репортажні ролики про програму лідерства для ветеранів і ветеранок у Києво-Могилянській академії: групи осені 2025-го та весни 2026 року.',
    },
    credits: [
      { en: 'Camera Operators — Dmytro Zolotov and Kyrylo Rusanivsky', ua: 'Оператори — Дмитро Золотов і Кирило Русанівський' },
      { en: 'Editing — Kyrylo Rusanivsky', ua: 'Монтаж — Кирило Русанівський' },
    ],
    cover: `${THUMB}yt-IYMs6Tm6cv8.webp`,
    media: [
      video('yt', 'IYMs6Tm6cv8', { en: 'Leadership and Resilience, Spring 2026', ua: 'Лідерство і Стійкість — весна 2026' }, `${THUMB}yt-IYMs6Tm6cv8.webp`),
      video('yt', 'fxpXDw9TSi4', { en: 'Leadership and Resilience, Fall 2025', ua: 'Лідерство і Стійкість — осінь 2025' }, `${THUMB}yt-fxpXDw9TSi4.webp`),
    ],
    externalLinks: [],
    featured: false,
  },

  {
    id: 'p-reportage',
    slug: 'reportage',
    title: { en: 'Reportage', ua: 'Репортаж' },
    year: null,
    client: null,
    context: 'commissioned',
    disciplines: ['photography'],
    roles: ['Photography'],
    shortDescription: {
      en: 'Public events and parties, photographed as they happen.',
      ua: 'Публічні заходи й вечірки, зняті так, як вони відбуваються.',
    },
    credits: [],
    cover: photoSequences.reportage.find((f) => f.src.endsWith('20260628-140704-A.webp')).src,
    media: series('reportage', 16),
    externalLinks: [],
    featured: true,
    featuredOrder: 1,
  },

  {
    id: 'p-istoriya-ukrayini-2020',
    slug: 'history-of-ukraine-2020',
    /* The slug keeps the year the cover was made for — it is the address the
       old site published and nothing is gained by breaking it — but the
       project is named for the series, not for one of its volumes. */
    title: { en: 'History of Ukraine', ua: 'Історія України' },
    year: null,
    client: 'National Historical Library of Ukraine',
    context: 'commissioned',
    disciplines: ['design'],
    roles: ['Cover design'],
    shortDescription: {
      en: '“History of Ukraine” is a series of annual bibliographic indexes published by the National Historical Library of Ukraine — one volume a year, each gathering the year’s writing on the country’s history. The cover for the 2020 volume is built around a 1918 map of Ukraine found in the Ivan Franko Ukrainian Centre library in Richmond, Canada.',
      ua: '«Історія України» — серія щорічних бібліографічних покажчиків Національної історичної бібліотеки України: один том на рік, і кожен збирає написане за рік про історію країни. Обкладинка тому за 2020 рік скомпонована з карти України 1918 року, знайденої в бібліотеці Українського центру імені Івана Франка у Річмонді, Канада.',
    },
    credits: [],
    cover: '/media/design/history-of-ukraine-2020.webp',
    media: [
      { id: 'dg-iu2020-01', type: 'image', src: '/media/design/history-of-ukraine-2020.webp', alt: 'History of Ukraine. 2020 cover', lead: true },
    ],
    externalLinks: [{ label: 'Behance', href: 'https://www.behance.net/gallery/133703119/storja-ukrani-2020' }],
    featured: false,
  },

  {
    id: 'p-yd-interior-studio',
    slug: 'yd-interior-studio',
    title: { en: 'YD Interior Studio', ua: 'YD Interior Studio' },
    year: null,
    client: 'YD interior studio',
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Camera', 'Editing'],
    shortDescription: {
      en: 'An ongoing YouTube series for Yevheniia Dubrovska’s interior design studio: interviews, project tours and explainers.',
      ua: 'Тривала YouTube-серія для студії інтерʼєрного дизайну Євгенії Дубровської: інтервʼю, тури проєктами й пояснювальні ролики.',
    },
    credits: [
      { en: '“Zheka, Rozbery!” 7.0: Editing and motion design — Kyrylo Rusanivsky', ua: '«Жека, Розбери!» 7.0: монтаж і моушн-дизайн — Кирило Русанівський' },
      { en: 'DOP & Editor — Kyrylo Rusanivsky', ua: 'Оператор і монтажер — Кирило Русанівський' },
      { en: 'DOP on part of the series — Andrew Shurpenkov', ua: 'Оператор частини серії — Андрій Шурпенков' },
    ],
    cover: `${THUMB}yt-3ityvlL8js4.webp`,
    media: [
      zhekaRozbery7,
      video('yt', '3ityvlL8js4', 'Interview with photographer Yevhenii Avramenko', `${THUMB}yt-3ityvlL8js4.webp`),
      video('yt', 'wM2vY2mxudY', 'INTERIOR DESIGN PROJECT. 8 stages of interior design.', `${THUMB}yt-wM2vY2mxudY.webp`),
      video('yt', '8Bc_-qWoE88', 'APARTMENT AT THE GOLDEN GATES! Golden Gates Apartment', `${THUMB}yt-8Bc_-qWoE88.webp`),
      video('yt', 'IPUMbGi5hEM', 'Apartment at the Golden Gates by YD interior studio', `${THUMB}yt-IPUMbGi5hEM.webp`),
      video('yt', '_JHtw89_Sqs', 'Apartment in a historic building by YD interior studio', `${THUMB}yt-_JHtw89_Sqs.webp`),
      video('yt', 'KfntGEmXXbU', 'Interview with Kateryna Sokolova', `${THUMB}yt-KfntGEmXXbU.webp`),
      video('yt', 'AMliGSWBDbI', 'Interiors in the TV series “Friends”', `${THUMB}yt-AMliGSWBDbI.webp`),
      video('yt', 'WwS5h3ceuX0', 'A comfortable workspace — looking at every option', `${THUMB}yt-WwS5h3ceuX0.webp`),
      video('yt', 'cFCwHnrfB2w', 'How I got on television', `${THUMB}yt-cFCwHnrfB2w.webp`),
    ],
    externalLinks: [],
    featured: true,
    featuredOrder: 4,
  },

  {
    id: 'p-culture-art',
    slug: 'culture-and-art',
    title: { en: 'Culture & art', ua: 'Культура та мистецтво' },
    year: null,
    client: null,
    context: 'commissioned',
    disciplines: ['photography'],
    roles: ['Photography'],
    shortDescription: {
      en: 'Concerts, theatre and art events.',
      ua: 'Концерти, театр і мистецькі події.',
    },
    credits: [],
    cover: photoSequences['culture-art'][0].src,
    media: series('culture-art', 16),
    externalLinks: [],
    featured: true,
    featuredOrder: 3,
  },

  {
    id: 'p-dyvochyv',
    slug: 'reels',
    title: { en: 'Reels', ua: 'Reels' },
    year: null,
    client: 'Tsyronian Agency',
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Camera', 'Editing'],
    shortDescription: {
      en: 'A series of short videos: two for Dyvochyv, a Ukrainian brand of embroidered table textiles, and one about the art book “A Very Cozy Book” — a publication that draws attention to the smallest details and celebrates the elements that create a sense of coziness. A book made with great love and a deep appreciation for beauty.',
      ua: 'Серія коротких відео: два — для Dyvochyv, українського бренду вишитого столового текстилю, і одне — про артбук «A Very Cozy Book» — видання, яке звертає увагу на найдрібніші деталі й оспівує те, з чого складається відчуття затишку. Книжка, зроблена з великою любовʼю і глибокою повагою до краси.',
    },
    credits: [
      { en: 'Director — Musheh Tsyronian', ua: 'Режисер — Мушег Циронян' },
      { en: 'Camera Operator & Editor — Kyrylo Rusanivsky', ua: 'Оператор і монтажер — Кирило Русанівський' },
    ],
    cover: `${POSTER}dyvoshyv-poster.webp`,
    /* Where the 16:9 preview crop sits on a cover that is not 16:9.
       A standing frame: the embroidered motif is in the upper half. */
    coverFocus: '50% 40%',
    media: [
      { ...video('cf', 'dyvoshyv', 'Dyvochyv', `${POSTER}dyvoshyv-poster.webp`), src: `${CF_VIDEO}reels/dyvoshyv-1080.mp4` }, // YouTube w9t-SHkLML0 — не видаляти, відкат
      { ...video('cf', 'the-coat', 'Dyvochyv', `${POSTER}the-coat-poster.webp`), src: `${CF_VIDEO}reels/the-coat-1080.mp4` }, // YouTube iJCBQgwv9ew — не видаляти, відкат
      { ...video('cf', 'tsyronian-publishing', 'Alisa Levchenko — “A Very Cozy Book”', `${POSTER}tsyronian-publishing-poster.webp`), src: `${CF_VIDEO}reels/tsyronian-publishing-1080.mp4` }, // YouTube hvrDWsMeXh8 — не видаляти, відкат
    ],
    externalLinks: [],
    featured: true,
    featuredOrder: 5,
  },

  {
    id: 'p-ua-trance-family',
    slug: 'ua-trance-family',
    title: { en: 'UA Trance Family', ua: 'UA Trance Family' },
    /* The span comes from the dates the films themselves carry — 2013 for the
       Armin van Buuren meeting, 2019 for the Galaxy Station interview. */
    year: '2013–2019',
    client: 'UATF',
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Camera', 'Editing'],
    shortDescription: {
      en: 'Aftermovies and interviews for the UA Trance Family community in Kyiv: club nights and festival editions, and meetings with Armin van Buuren, Aly & Fila, Solarstone and Mark Sixma.',
      ua: 'Афтермуві та інтервʼю для спільноти UA Trance Family у Києві: клубні вечірки й фестивальні едишени, зустрічі з Armin van Buuren, Aly & Fila, Solarstone і Mark Sixma.',
    },
    credits: [
      { en: 'Camera Operator & Editor — Kyrylo Rusanivsky', ua: 'Оператор і монтажер — Кирило Русанівський' },
    ],
    cover: `${THUMB}yt-BP80RxWWHa4.webp`,
    media: [
      video('yt', 'BP80RxWWHa4', 'ATB – neXt World Tour. Aftermovie (Kyiv, 02.06.2017)', `${THUMB}yt-BP80RxWWHa4.webp`),
      video('yt', 'DyyB1bUKIyc', 'UA Trance Family 5 Years B-Day Aftermovie (Kyiv, 07.10.2016)', `${THUMB}yt-DyyB1bUKIyc.webp`),
      video('yt', 'nMCrhktcs0E', 'UA Trance Family Party with Mark Sixma (Aftermovie – 23.02.2018)', `${THUMB}yt-nMCrhktcs0E.webp`),
      video('yt', 'tQj7MmXobBE', 'Club Styles Fest – Trance Edition Vol. 2 (UA Trance Family Aftermovie)', `${THUMB}yt-tQj7MmXobBE.webp`),
      video('yt', 'V59QT_ofjtk', 'Solarstone @ UA Trance Family Party (Kyiv, 22.06.2018)', `${THUMB}yt-V59QT_ofjtk.webp`),
      video('yt', 'e1sokpvI3vI', 'Meet & Greet with Armin van Buuren (Kyiv, 28/12/2013)', `${THUMB}yt-e1sokpvI3vI.webp`),
      video('yt', 'zracF8DRdUg', 'UATF Interview @ Galaxy Station, Kyiv, 15.06.2019 [UKR SUB]', `${THUMB}yt-zracF8DRdUg.webp`),
      video('yt', 'OEj3qL3pQXU', 'UATF Interview with Aly & Fila @ Atlas Kyiv, 08.09.2018 [UKR SUB]', `${THUMB}yt-OEj3qL3pQXU.webp`),
    ],
    externalLinks: [],
    featured: false,
  },

  {
    id: 'p-word-and-music',
    slug: 'word-and-music',
    title: { en: 'word&music', ua: 'word&music' },
    /* Three of the five films name 2023 in their own titles; the two
       Christmas programmes name no year at all, so the project does not
       claim one for them. */
    year: null,
    client: null,
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Producing', 'Camera', 'Editing'],
    shortDescription: {
      en: 'Concert videos for Sadyba na Kudriavtsi and the National Scientific Medical Library of Ukraine: evenings of classical music and Christmas programmes — produced, filmed and edited.',
      ua: 'Концертні зйомки для «Садиби на Кудрявці» та Національної наукової медичної бібліотеки України: вечори класичної музики та різдвяні програми — продюсування, зйомка, монтаж.',
    },
    credits: [
      { en: 'Producer, DOP & Editor — Kyrylo Rusanivsky', ua: 'Продюсер, оператор і монтажер — Кирило Русанівський' },
    ],
    cover: `${THUMB}yt-bpz1jSrtFMA.webp`,
    media: [
      video('yt', 'bpz1jSrtFMA', '“Winter Fairytale” — a Christmas evening of classical music', `${THUMB}yt-bpz1jSrtFMA.webp`),
      video('yt', 'JAMDscAMvQA', 'Christmas Kaleidoscope at Sadyba na Kudriavtsi', `${THUMB}yt-JAMDscAMvQA.webp`),
      video('yt', '474f5Yrp5-o', '“Music of the Soul and Heart” concert at Sadyba na Kudriavtsi (2023)', `${THUMB}yt-474f5Yrp5-o.webp`),
      video('yt', 'qU1Jl_9ZuGQ', '“Amore Eterno” concert at Sadyba na Kudriavtsi (2023)', `${THUMB}yt-qU1Jl_9ZuGQ.webp`),
      video('yt', 'UaWqVU8fUw4', '“Struny Sertsia” concert at Sadyba na Kudriavtsi (2023)', `${THUMB}yt-UaWqVU8fUw4.webp`),
    ],
    externalLinks: [],
    featured: true,
    featuredOrder: 6,
  },

  {
    id: 'p-istorichna-shevchenkiana',
    slug: 'historical-shevchenkiana',
    title: { en: 'Historical Shevchenkiana', ua: 'Історична Шевченкіана' },
    year: '2016',
    client: 'National Historical Library of Ukraine',
    context: 'commissioned',
    disciplines: ['design'],
    roles: ['Cover design'],
    shortDescription: {
      en: 'Cover design for the bibliographic index “Historical Shevchenkiana” for the Historical Library, 2016. A classical treatment in soft colours, as befits an academic reference edition. The front carries a portrait of Taras Shevchenko and a sample of his handwriting; the back, his painting of the Exaltation Monastery in Poltava.',
      ua: 'Дизайн обкладинки бібліографічного покажчика «Історична Шевченкіана» для Історичної бібліотеки, 2016. Класичне оформлення з мʼякими кольорами, як і належить науково-довідковому виданню. Передня сторона — портрет Тараса Шевченка і взірець його почерку; задня — його картина «Воздвиженський монастир у Полтаві».',
    },
    credits: [],
    cover: '/media/design/historical-shevchenkiana-1.webp',
    media: [
      { id: 'dg-shev-01', type: 'image', src: '/media/design/historical-shevchenkiana-1.webp', alt: 'Historical Shevchenkiana cover, front', lead: true },
      { id: 'dg-shev-02', type: 'image', src: '/media/design/historical-shevchenkiana-2.webp', alt: 'Historical Shevchenkiana cover, back', lead: true },
    ],
    externalLinks: [{ label: 'Behance', href: 'https://www.behance.net/gallery/121185879/storichna-shevchenkana' }],
    featured: false,
  },

  {
    id: 'p-portraits',
    slug: 'portraits',
    title: { en: 'Portraits', ua: 'Портрети' },
    year: null,
    client: null,
    context: 'commissioned',
    disciplines: ['photography'],
    roles: ['Photography'],
    shortDescription: {
      en: 'Photo sessions — people, in and out of the studio.',
      ua: 'Фотосесії — люди в студії й поза нею.',
    },
    credits: [],
    /* Обкладинка — не перший кадр серії: портрет на шкіряному дивані
       краще за інші пояснює, що таке фотосесія. */
    cover: photoSequences.portraits.find((f) => f.src.endsWith('20190712_145623_A.webp')).src,
    media: series('portraits', 14),
    externalLinks: [],
    featured: true,
    featuredOrder: 7,
  },

  {
    id: 'p-chornobyl35',
    slug: 'chornobyl-35',
    title: { en: 'Chornobyl.35', ua: 'Chornobyl.35' },
    year: null,
    client: 'National Historical Library of Ukraine',
    context: 'commissioned',
    disciplines: ['design'],
    roles: ['Cover design'],
    shortDescription: {
      en: 'Cover for the bibliographic list “Chornobyl.35” of the National Historical Library of Ukraine.',
      ua: 'Обкладинка для бібліографічного списку «Чорнобиль.35» Національної історичної бібліотеки України.',
    },
    credits: [],
    cover: '/media/design/chornobyl35.webp',
    /* The title sits in the lower third of the cover, so the preview
       crop is taken from the bottom, not the middle. */
    coverFocus: '50% 82%',
    media: [
      { id: 'dg-ch35-01', type: 'image', src: '/media/design/chornobyl35.webp', alt: 'Chornobyl.35', lead: true },
    ],
    externalLinks: [{ label: 'Behance', href: 'https://www.behance.net/gallery/118894269/Chornobyl35' }],
    featured: false,
  },

  {
    id: 'p-backstage',
    slug: 'backstage',
    title: { en: 'Backstage', ua: 'Бекстейдж' },
    year: null,
    client: null,
    context: 'commissioned',
    disciplines: ['photography'],
    roles: ['Photography'],
    shortDescription: {
      en: 'What happens on the other side of the event.',
      ua: 'Те, що відбувається по інший бік події.',
    },
    credits: [],
    cover: photoSequences.backstage[0].src,
    media: series('backstage', 15),
    externalLinks: [],
    featured: true,
    featuredOrder: 9,
  },

  /* «After Five», the first series of the author's street photography,
     published 2026-10-02 from twelve frames the author chose (Sep 2025 –
     Mar 2026), in the order they were taken. It closes the selection on the
     home page, as the standfirst promises it. */
  {
    id: 'p-after-five',
    slug: 'after-five',
    // Street is its own section (/street/), not a photography practice: the
    // series lives at /street/after-five/ and stays off the /photo/ hub.
    section: 'street',
    title: { en: 'After Five', ua: 'Після п’ятої' },
    year: '2025–2026',
    client: null,
    context: 'personal',
    disciplines: ['photography'],
    roles: [],
    shortDescription: {
      en: 'Twelve frames made after five in the evening, from September 2025 to March 2026: rain, red light, people behind glass.',
      ua: 'Дванадцять кадрів, знятих після п’ятої вечора, з вересня 2025 по березень 2026: дощ, червоне світло, люди за склом.',
    },
    credits: [],
    cover: photoSequences['after-five'][0].src,
    media: series('after-five', 12),
    externalLinks: [],
    featured: true,
    featuredOrder: 8,
  },

  {
    id: 'p-verkhovyna-churches',
    slug: 'wooden-churches-of-verkhovyna',
    title: { en: 'Unique Wooden Churches of Verkhovyna', ua: 'Унікальні дерев’яні церкви Верховини' },
    year: null,
    client: 'Espreso',
    context: 'commissioned',
    disciplines: ['video'],
    roles: ['Camera'],
    shortDescription: {
      en: 'A documentary for Espreso, a Ukrainian TV channel and media company.',
      ua: 'Документальний фільм для Espreso, українського телеканалу й медіакомпанії.',
    },
    credits: [
      { en: 'Director — Mykhailo Krupiievskyi', ua: 'Режисер — Михайло Крупієвський' },
      { en: 'Camera Operators — Mykhailo Krupiievskyi and Kyrylo Rusanivsky', ua: 'Оператори — Михайло Крупієвський і Кирило Русанівський' },
    ],
    cover: `${THUMB}yt-xBjOFI02JTE.webp`,
    media: [
      video('yt', 'xBjOFI02JTE', 'Unique Wooden Churches of Verkhovyna', `${THUMB}yt-xBjOFI02JTE.webp`),
    ],
    externalLinks: [],
    featured: false,
  },
];

// Selected design cases retain established routes and home-page placement.
for (const entry of designCases) {
  const existing = projects.find(p => p.slug === entry.slug);
  if (existing) {
    const { id, featured, featuredOrder } = existing;
    Object.assign(existing, entry, { id, featured, featuredOrder });
  } else projects.push(entry);
}

// Full twenty-frame bridge series, published alongside the shorter award selection.
projects.push({
  "id": "p-a-place-to-pause",
  "slug": "a-place-to-pause",
  "section": "street",
  "title": {
    "en": "A Place to Pause",
    "ua": "Місце, де можна зупинитися"
  },
  "year": "2025–2026",
  "client": null,
  "context": "personal",
  "disciplines": [
    "photography"
  ],
  "roles": [],
  "shortDescription": {
    "en": "I photographed Kyiv’s Pedestrian Bridge and its surroundings between June 2025 and October 2026. The red railings recur in many of the photographs, while the people, light and activity change.",
    "ua": "Я фотографував Пішохідний міст у Києві та його околиці від червня 2025-го до жовтня 2026 року. Червоні перила повторюються в багатьох кадрах, а люди, світло й події змінюються."
  },
  "descriptionParagraphs": [
    {
      "en": "A cyclist looks over at people preparing for a rope jump. Others take photographs or stop by the railing. Workers repaint the bridge. Below, someone swims with an orange buoy, boats pass, and people sit or fish along the beach. By evening, a couple stands watching the river.",
      "ua": "Велосипедист озирається на людей, які готуються до стрибка з мотузкою. Інші фотографують або зупиняються біля перил. Працівники фарбують міст. Унизу хтось пливе з помаранчевим буєм, проходять човни, на пляжі сидять люди й ловлять рибу. Надвечір пара стоїть і дивиться на річку."
    },
    {
      "en": "The bridge connects the city centre with Trukhaniv Island, but it is also a place where people spend time. Some arrive together; others briefly share a view or watch the same thing. These ordinary uses are what interested me in the bridge as a third place: somewhere to be among other people, with room to stop and look.",
      "ua": "Міст сполучає центр міста з Трухановим островом, але тут також проводять час. Хтось приходить разом, інші ненадовго зупиняються поруч, щоб помилуватися краєвидом або поспостерігати за тим самим. Саме ці повсякденні способи користування мостом зацікавили мене в ньому як у «третьому місці»: просторі, де можна побути серед людей, зупинитися й озирнутися довкола."
    }
  ],
  "credits": [],
  "imageNote": {
    "en": "The final photograph is a composite: the Moon comes from another of my photographs.",
    "ua": "Останній кадр — композит: Місяць взято з іншого мого знімка."
  },
  "cover": "/media/photo/a-place-to-pause/20260505-184932-A.webp",
  "externalLinks": [],
  "featured": false,
  media: series('a-place-to-pause', 21)
});

/* The video catalogue: everything filmed or edited that is not already inside
   a selected project. Grouped by the role metadata the brief asks for rather
   than split into Reels / Shorts / Social top-level pages. */
export const videoCatalogue = [
  {
    key: 'music-and-performance',
    title: { en: 'Music and performance', ua: 'Музика і виступи' },
    items: [
      { ...video('yt', 'EgGRvAtmZ2M', 'Agami Mosh — Live @ Radio Intense Ukraine / Techno DJ Mix 2022 4K', `${THUMB}yt-EgGRvAtmZ2M.webp`), client: null, role: 'DOP & Editor' },
      { ...video('yt', 'UpHo4w54qLI', 'Julia Yablonska – Mirage [4K]', `${THUMB}yt-UpHo4w54qLI.webp`), client: null, role: 'DOP & Editor' },
      { ...video('yt', '7ojQd4XWNOI', '8Kays — Sun Will Come Out EP // Live', `${THUMB}yt-7ojQd4XWNOI.webp`), client: null, role: 'DOP' },
      { ...video('yt', 'k1IiVSWgBh0', 'Imagine Dragons. Believer (cover)', `${THUMB}yt-k1IiVSWgBh0.webp`), client: null, role: 'DOP & Editor' },
      { ...video('yt', 'PBx9BUSl1H4', 'Sting – Shape Of My Heart (fragment)', `${THUMB}yt-PBx9BUSl1H4.webp`), client: null, role: 'DOP & Editor' },
      { ...video('yt', 'M9JZIY9FnP0', 'LIVE PROMO 2020 | IN WHITE COVER BAND', `${THUMB}yt-M9JZIY9FnP0.webp`), client: null, role: 'Camera & Editor' },
      { ...video('yt', 'xohvEn-YaP4', 'FIREWORK COVER BAND — DEMO', `${THUMB}yt-xohvEn-YaP4.webp`), client: null, role: 'Camera & Editor' },
      { ...video('yt', 'GAhVfJsmKyM', 'APLAY', `${THUMB}yt-GAhVfJsmKyM.webp`), client: null, role: 'DOP & Editor' },
      { ...video('vm', '319037801', 'Marina Sherstnova Pianist', `${THUMB}vimeo-761508323.webp`), client: null, role: 'Camera & Editor' },
      { ...video('vm', '319019893', 'Korolivna — the spirit of folk tradition', `${THUMB}vimeo-761480308.webp`), client: null, role: 'Camera & Editor' },
      { ...video('vm', '186293574', 'Anna Nechai – Zest For Life', `${THUMB}vimeo-596334168.webp`), client: null, role: 'DOP & Editor' },
      { ...video('yt', '69HzVdLELGg', 'Getting to know the ukulele', `${THUMB}yt-69HzVdLELGg.webp`), client: null, role: 'DOP & Editor' },
    ],
  },
  /* Weddings sit here rather than under a heading of their own: a wedding is
     an event, and two films do not make a category. The group keeps the
     events title. */
  {
    key: 'events-and-aftermovies',
    title: { en: 'Events and aftermovies', ua: 'Події та афтермуві' },
    items: [
      { ...video('cf', 'altns-main-edit', 'Musheh Tsyronian’s book presentation — “A Life That Never Stopped”', `${POSTER}altns-main-edit-poster.webp`), src: `${CF_VIDEO}short-form/altns-main-edit-1080.mp4`, client: null, role: 'Editing' }, // YouTube BFX3B9sv5-Y — не видаляти, відкат
      { ...video('yt', 'C_eK5i5dvuU', 'Oleksandr & Anna. Wedding Day. Highlights (03.07.2021)', `${THUMB}yt-C_eK5i5dvuU.webp`), client: null, role: 'Camera & Editor' },
      { ...video('yt', 'nHrFbu5yLBg', 'Oleksandr & Olha. Wedding Day. Highlights (05.09.2020)', `${THUMB}yt-nHrFbu5yLBg.webp`), client: null, role: 'Camera & Editor' },
    ],
  },
];

export const clients = [
  { name: 'Kyiv-Mohyla Business School', href: 'https://kmbs.ua/ua' },
  { name: 'kooperativ', href: 'https://www.kooperativ.cc' },
  { name: 'YD Interior Studio', href: 'https://ydinterior.studio/' },
  { name: 'word&music', href: 'https://wordandmusic.art/' },
  { name: 'National University of Kyiv-Mohyla Academy', href: 'https://www.ukma.edu.ua/' },
  { name: 'Defenders of Ukraine Center', href: 'https://www.instagram.com/defenders.ukma' },
  { name: 'Tsyronian Publishing', href: 'https://www.instagram.com/tsyronian.publishing' },
  { name: 'Tsyronian Agency', href: 'https://www.instagram.com/tsyronian.agency/' },
  { name: 'SHYLERO', href: 'https://shylero.com/' },
  { name: 'National Historical Library of Ukraine', href: 'https://nibu.kyiv.ua/' },
];
