// Силуэты достопримечательностей городов Казахстана (SVG, viewBox 0 0 200 100, земля на y=100).
// Рисуются цветом города. Ключ — id города из настроек батла.
(function () {
  const M = (d, o) => `<path d="${d}" opacity="${o ?? 1}"/>`;
  const mountains = (o) => M('M0 100 L30 55 L48 72 L75 35 L100 62 L125 30 L150 60 L172 42 L200 70 L200 100Z', o || .35);
  const skyline = (o) => M('M0 100V82h10v-8h8v12h8V70h10v16h6V78h9v22zM150 100V76h8v-6h10v14h7V72h9v10h16v18z', o || .4);
  const water = M('M0 92q10-3 20 0t20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0 20 0V100H0z', .5);

  window.LANDMARKS = {
    astana: { label: 'Байтерек', svg:
      skyline() +
      M('M97 100 L98.5 46 L101.5 46 L103 100Z') +
      M('M99 48 C90 42 84 36 82 24 C88 32 94 36 99 40Z M101 48 C110 42 116 36 118 24 C112 32 106 36 101 40Z M99.5 44 C96 36 95 30 96 22 L100 34 L104 22 C105 30 104 36 100.5 44Z') +
      '<circle cx="100" cy="21" r="10"/>' },
    almaty: { label: 'Коктобе', svg:
      M('M0 100 L35 30 L48 45 L80 8 L110 40 L135 18 L170 50 L200 35 L200 100Z', .3) +
      M('M60 22 L80 8 L100 30 L90 26 L80 18 L70 26Z M120 30 L135 18 L148 32 L138 29Z', .5) +
      M('M0 100 Q60 70 110 76 T200 88 V100Z', .7) +
      M('M126 74 L128.5 8 L131.5 8 L134 74Z M124 30h12v3h-12zM122 48h16v3h-16zM127 4h6v5h-6z') },
    shymkent: { label: 'Ордабасы', svg:
      skyline(.3) + M('M40 100 Q100 70 160 100Z', .6) +
      M('M96 82 L98 18 L100 10 L102 18 L104 82Z M88 82h24v6H88z') + M('M100 10 l-6 10 h12z') },
    aktobe: { label: 'Нур Гасыр', svg:
      skyline(.3) +
      M('M70 100V72h60v28z M74 72 a26 24 0 0 1 52 0z M98 48h4v-6h-4z') +
      M('M58 100V40l3-8 3 8v60z M136 100V40l3-8 3 8v60z M66 100V56l2.5-6 2.5 6v44z M129 100V56l2.5-6 2.5 6v44z') },
    karaganda: { label: 'Шахтёрский копёр', svg:
      M('M10 100 L50 52 L90 100Z', .35) +
      M('M110 100 L130 30 L134 30 L126 100Z M150 100 L136 30 L140 30 L156 100Z M120 70h30v3h-30zM124 52h22v3h-22z') +
      '<circle cx="135" cy="24" r="10" fill="none" stroke="currentColor" stroke-width="3"/>' + M('M134 20h2v8h-2z') + M('M160 100V80h30v20z', .6) },
    atyrau: { label: 'Мост через Урал', svg:
      water + M('M0 84h200v4H0z') + M('M98 84 L100 14 L102 14 L104 84Z') +
      '<g stroke="currentColor" stroke-width="1.2" opacity=".85">' + [20, 40, 60, 80, 120, 140, 160, 180].map(x => `<line x1="${x}" y1="84" x2="101" y2="${18 + Math.abs(x - 100) / 8}"/>`).join('') + '</g>' },
    aktau: { label: 'Маяк на доме', svg:
      water + M('M70 92V50h60v42z') + M('M74 56h52v3H74zM74 66h52v3H74zM74 76h52v3H74z', .4) +
      M('M94 50V24h12v26z M92 24h16v-4H92z M96 20v-8h8v8z M98 12l2-4 2 4z') + M('M104 16 L170 4 L170 28Z', .25) },
    pavlodar: { label: 'Мечеть Машхур Жусупа', svg:
      skyline(.3) + M('M60 100V74h80v26z') +
      M('M64 74 Q100 20 136 74Z') + M('M100 40v34M82 52l8 22M118 52l-8 22', .0) +
      '<g stroke="var(--bgc,#0b0a14)" stroke-width="2" opacity=".5"><path d="M100 30v44M84 50l6 24M116 50l-6 24"/></g>' +
      M('M146 100V36l3-8 3 8v64z M99 30v-8h2v8z') },
    oskemen: { label: 'Алтай и Иртыш', svg:
      mountains(.4) + M('M0 100 L40 60 L70 80 L110 45 L150 75 L200 55 L200 100Z', .6) + water +
      M('M20 86 Q100 50 180 86 L180 89 Q100 54 20 89Z') + M('M40 86v-10h3v10zM70 86v-22h3v22zM100 86v-30h3v30zM130 86v-22h3v22zM160 86v-10h3v10z', .7) },
    semey: { label: 'Мост Семей', svg:
      water + M('M0 82h200v4H0z') + M('M58 82V20h6v62zM136 82V20h6v62z M56 20h10v3H56zM134 20h10v3h-10z') +
      '<path d="M0 60 Q30 76 61 22 Q100 74 139 22 Q170 76 200 60" fill="none" stroke="currentColor" stroke-width="2.5"/>' },
    taraz: { label: 'Мавзолей Айша-Биби', svg:
      M('M0 100V90h200v10z', .4) + M('M64 100V50h72v50z') + M('M78 100V68a22 22 0 0 1 44 0v32z', .0) +
      '<path d="M82 100V70a18 18 0 0 1 36 0v30z" fill="var(--bgc,#0b0a14)" opacity=".55"/>' +
      M('M80 50 a20 14 0 0 1 40 0z M98 36v-6h4v6z') + M('M64 56h72v2H64zM64 64h72v2H64z', .4) },
    turkestan: { label: 'Мавзолей Ясави', svg:
      M('M30 100V60h140v40z') + M('M44 100V20h46v80z') +
      '<path d="M54 100V46a13 13 0 0 1 26 0v54z" fill="var(--bgc,#0b0a14)" opacity=".55"/>' +
      M('M110 60 a26 26 0 0 1 52 0z') + M('M96 60 a12 12 0 0 1 24 0z', .8) + M('M135 34v-6h2v6z') },
    kyzylorda: { label: 'Байконур', svg:
      M('M0 100V92h200v8z', .4) + M('M60 92 L80 40 L84 40 L72 92Z M140 92 L120 40 L116 40 L128 92Z', .5) +
      M('M96 92V30 Q100 8 104 30V92z') + M('M88 92V48 Q91 38 94 48V92z M106 92V48 Q109 38 112 48V92z') +
      M('M86 92 L94 80 L94 92Z M114 92 L106 80 L106 92Z', .7) },
    kostanay: { label: 'Элеватор и пшеница', svg:
      M('M0 100V84 Q50 76 100 84 T200 82V100Z', .5) +
      M('M60 84V30h12v54z M74 84V30h12v54z M88 84V30h12v54z M102 84V22h14v62z M56 30h48v-4H56z M100 22h18v-4h-18z') +
      M('M10 84 L14 70 M20 84 L22 68 M150 84 L154 70 M170 84 L168 68 M185 84 L189 70', .0) +
      '<g stroke="currentColor" stroke-width="2" opacity=".8">' + [12, 22, 32, 142, 152, 165, 178, 190].map(x => `<path d="M${x} 86 Q${x + 2} 76 ${x + 1} 68"/>`).join('') + '</g>' },
    petropavl: { label: 'Резиденция Абылай-хана', svg:
      skyline(.3) + M('M60 100V62h80v38z') + M('M54 64 L100 34 L146 64Z') +
      M('M66 70h68v2H66zM66 78h68v2H66zM66 86h68v2H66z', .4) +
      '<path d="M90 100V76h20v24z" fill="var(--bgc,#0b0a14)" opacity=".55"/>' },
    oral: { label: 'Золотой храм', svg:
      skyline(.3) + M('M64 100V58h72v42z') + M('M88 58V40h24v18z') +
      M('M100 40 q-12 -6 0 -22 q12 16 0 22z M100 18v-8h1v8z M72 58 q-8 -4 0 -14 q8 10 0 14z M128 58 q-8 -4 0 -14 q8 10 0 14z') },
    kokshetau: { label: 'Бурабай, Окжетпес', svg:
      M('M0 100 L20 70 L40 80 L60 50 L80 64 L100 58 L120 72 L140 60 L170 78 L200 66 L200 100Z', .35) +
      M('M40 90 Q44 60 52 54 Q56 34 66 30 Q76 32 78 50 Q86 60 88 90Z') + water +
      M('M120 92 Q122 80 128 78 Q134 80 136 92Z') +
      M('M150 90 l6-20 l6 20z M166 90 l5-16 l5 16z M180 90 l6-22 l6 22z', .8) },
    taldykorgan: { label: 'Поющий бархан', svg:
      M('M0 100 L30 50 L50 64 L80 30 L110 58 L140 40 L170 62 L200 48 L200 100Z', .3) +
      M('M0 100 Q70 40 130 70 Q160 82 200 76 V100Z') + M('M60 64 Q90 52 120 66', .0) +
      '<circle cx="170" cy="26" r="9" opacity=".6"/>' },
    konaev: { label: 'Капшагай', svg:
      '<circle cx="140" cy="44" r="16" opacity=".5"/>' + M('M0 76 L40 60 L80 70 L130 56 L200 72 V80H0z', .35) + water +
      M('M0 82h200v10H0z', .35) + M('M80 84 L96 84 L92 88 L84 88Z M88 84V50 L104 80 L88 80Z') },
    zhezkazgan: { label: 'Улытау', svg:
      M('M0 100 L40 66 L80 38 L105 30 L130 46 L170 62 L200 74 V100Z', .6) +
      M('M150 100V44h6v56z M146 44h14v-4h-14z M150 40l3-12 3 12z') + M('M0 100V94h200v6z', .4) }
  };
  window.LANDMARK_DEFAULT = { label: '', svg: skyline(.8) + mountains(.3) };
})();
