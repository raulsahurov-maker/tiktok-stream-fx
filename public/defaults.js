// Настройки по умолчанию. Их можно менять в панели управления (http://localhost:3000),
// после сохранения они хранятся в config.json рядом с server.js.
window.FX_LIST = {
  roses: 'Дождь роз',
  hearts: 'Фонтан сердец',
  donuts: 'Пончики',
  stars: 'Звёзды',
  coins: 'Монеты',
  confetti: 'Конфетти',
  fireworks: 'Салют',
  shake: 'Тряска экрана',
  flash: 'Вспышка',
  alert: 'Плашка с ником',
  bigtext: 'Большой текст'
};

window.FX_TRIGGERS = {
  gift: 'Подарок',
  follow: 'Подписка',
  share: 'Репост',
  like: 'Лайки (каждые N)',
  chat: 'Команда в чате'
};

window.FX_DEFAULTS = {
  sound: true,
  volume: 0.5,
  likeGoal: 1000,
  likeStep: 1000,
  showTop: true,
  boss: { enabled: true, name: 'Злой Пончик', hp: 500, growth: 1.5, likeDmg: 0.1 },
  // Батл городов (оверлей battle.html). Подарки за 1 монету — названия можно поправить в панели.
  battle: {
    title: 'Батл городов',
    duration: 4,            // минут на раунд
    pause: 15,              // секунд между раундами
    autoStart: true,        // подарок за город запускает раунд, если он не идёт
    autoRestart: true,      // после конца раунда — пауза и новый раунд
    pointsPerGift: 1,       // очков за 1 подарок
    likePenalty: 5000,      // каждые N лайков — минус 1 очко лидеру
    resetGift: 'Галактика, Galaxy',
    cols: 6,                // городов в одном ряду на табло
    showWins: true,         // таблица «Победы городов» под табло
    chatTeams: true,        // зритель пишет город в чат — его любые подарки идут этому городу (1 монета = 1 очко)
    cities: [
      { id: 'almaty', name: 'Алматы', gift: "Роза, Rose", alias: 'алмат, almaty', color: '#fe2c55' },
      { id: 'astana', name: 'Астана', gift: "TikTok", alias: 'астан, astana, нур-султан', color: '#25f4ee' },
      { id: 'shymkent', name: 'Шымкент', gift: "GG", alias: 'шымкент, чимкент, shymkent', color: '#ffc93c' },
      { id: 'karaganda', name: 'Караганда', gift: "Мороженое, Ice Cream Cone", alias: 'караганд, қарағанды, karaganda', color: '#b197fc' },
      { id: 'aktobe', name: 'Актобе', gift: "Сердце, Heart Me", alias: 'актобе, ақтөбе, aktobe', color: '#7cf9a5' },
      { id: 'atyrau', name: 'Атырау', gift: "Heart, Сердечко", alias: 'атырау, atyrau', color: '#f15eae' },
      { id: 'aktau', name: 'Актау', gift: "Love you", alias: 'актау, ақтау, aktau', color: '#83f15e' },
      { id: 'pavlodar', name: 'Павлодар', gift: "Thumbs Up", alias: 'павлодар, pavlodar', color: '#645ef1' },
      { id: 'oskemen', name: 'Усть-Каменогорск', gift: "Cake Slice", alias: 'усть-камен, өскемен, оскемен, oskemen', color: '#f18f5e' },
      { id: 'semey', name: 'Семей', gift: "Blow a kiss", alias: 'семей, семипалат, semey', color: '#5ef1ba' },
      { id: 'taraz', name: 'Тараз', gift: "Wink wink", alias: 'тараз, taraz', color: '#e55ef1' },
      { id: 'turkestan', name: 'Туркестан', gift: "Glass of Airan, Айран", alias: 'туркестан, түркістан, turkestan', color: '#d3f15e' },
      { id: 'kyzylorda', name: 'Кызылорда', gift: "Lightning Bolt", alias: 'кызылорд, қызылорд, kyzylorda', color: '#5ea8f1' },
      { id: 'kostanay', name: 'Костанай', gift: "It's corn", alias: 'костанай, қостанай, kostanay', color: '#f15e7d' },
      { id: 'petropavl', name: 'Петропавловск', gift: "Snowy Heart", alias: 'петропавл, petropavl', color: '#5ef16b' },
      { id: 'oral', name: 'Уральск', gift: "Hey there!", alias: 'уральск, орал, oral, uralsk', color: '#965ef1' },
      { id: 'kokshetau', name: 'Кокшетау', gift: "Candy Cane", alias: 'кокшетау, көкшетау, kokshetau, бурабай', color: '#f1c15e' },
      { id: 'taldykorgan', name: 'Талдыкорган', gift: "You're awesome", alias: 'талдыкорган, талдықорған, taldykorgan', color: '#5ef1ec' },
      { id: 'konaev', name: 'Конаев', gift: "Chili", alias: 'конаев, қонаев, капшагай, konaev', color: '#f15ecc' },
      { id: 'zhezkazgan', name: 'Жезказган', gift: "GOAT", alias: 'жезказган, жезқазған, zhezkazgan, улытау', color: '#a1f15e' }
    ]
  },
  // старые (неверные) подарки городов из прошлых версий — заменяются на новые автоматически
  oldCityGifts: {"atyrau": "Football, Футбол", "aktau": "Coffee, Кофе", "pavlodar": "Chocolate, Шоколад", "oskemen": "Basketball, Баскетбол", "semey": "Tennis, Теннис", "taraz": "Love letter, Любовное письмо", "turkestan": "Daisies, Ромашки", "kyzylorda": "Lightning Bolt, Молния", "kostanay": "It's Corn, Кукуруза", "petropavl": "Cloud Bread", "oral": "Enjoy Music", "kokshetau": "Cat Paws, Кошачьи лапки", "taldykorgan": "Garden Gnome, Садовый гном", "konaev": "Mini Speaker", "zhezkazgan": "Weights, Гантели"},
  rules: [
    { on: 'gift', match: 'Rose, Роза', min: 0, fx: ['roses', 'alert'], text: '{nick} дарит розу ×{count}' },
    { on: 'gift', match: 'TikTok', min: 0, fx: ['shake', 'confetti', 'alert'], text: '{nick} трясёт стрим!' },
    { on: 'gift', match: 'Heart Me, Finger Heart, Сердце', min: 0, fx: ['hearts', 'alert'], text: '{nick} шлёт сердечки ×{count}' },
    { on: 'gift', match: 'Doughnut, Пончик', min: 0, fx: ['donuts', 'alert'], text: '{nick} кормит босса пончиком' },
    { on: 'gift', match: 'GG', min: 0, fx: ['bigtext'], text: 'GG!' },
    { on: 'gift', match: '*', min: 99, fx: ['fireworks', 'flash', 'coins', 'alert'], text: 'МЕГА-ДОНАТ! {nick}: {gift} ×{count}' },
    { on: 'follow', match: '', min: 0, fx: ['stars', 'alert'], text: '{nick} теперь с нами!' },
    { on: 'share', match: '', min: 0, fx: ['alert'], text: '{nick} поделился стримом' },
    { on: 'like', match: '500', min: 0, fx: ['hearts'], text: '' },
    { on: 'chat', match: '!салют', min: 0, fx: ['fireworks'], text: '', cooldown: 30 },
    { on: 'chat', match: '!сердце', min: 0, fx: ['hearts'], text: '', cooldown: 15 }
  ]
};
