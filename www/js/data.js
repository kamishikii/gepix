/* Словари мира: всё, из чего собирается герой. */
(function (g) {
  'use strict';
  var D = {
    rarities: [
      { id: 'common',    name: 'Обычный',      short: 'C', color: '#93a7b5', weight: 44,  mult: 1.00, skills: 1, stars: 1 },
      { id: 'uncommon',  name: 'Необычный',    short: 'U', color: '#7ddc4f', weight: 26,  mult: 1.12, skills: 2, stars: 2 },
      { id: 'rare',      name: 'Редкий',       short: 'R', color: '#38bdf8', weight: 16,  mult: 1.30, skills: 2, stars: 3 },
      { id: 'epic',      name: 'Эпический',    short: 'E', color: '#b061ff', weight: 8.5, mult: 1.52, skills: 3, stars: 4 },
      { id: 'legendary', name: 'Легендарный',  short: 'L', color: '#ffb020', weight: 4.2, mult: 1.80, skills: 3, stars: 5 },
      { id: 'mythic',    name: 'Мифический',   short: 'M', color: '#ff2d95', weight: 1.3, mult: 2.15, skills: 4, stars: 6 }
    ],
    classes: [
      { id: 'guard', name: 'Страж', role: 'Бастион', accent: '#38bdf8', armor: 'heavy', focus: 'HP / Защита',
        weapons: ['hammer', 'spear', 'sword'], elements: ['terra', 'lumen', 'frost'],
        weights: { hp: 1.55, atk: .85, def: 1.55, spd: .72, crit: .65, luck: .95 },
        skills: ['Барьер рун', 'Стена щитов', 'Клятва бастиона', 'Удар оплота'] },
      { id: 'blade', name: 'Клинок', role: 'Дуэлянт', accent: '#ff4d5e', armor: 'medium', focus: 'Атака / Крит',
        weapons: ['sword', 'dagger', 'scythe'], elements: ['ember', 'storm', 'void'],
        weights: { hp: 1.00, atk: 1.38, def: .95, spd: 1.22, crit: 1.35, luck: 1.00 },
        skills: ['Рассветный разрез', 'Танец стали', 'Вихрь клинков', 'Кровь на снегу'] },
      { id: 'mystic', name: 'Мистик', role: 'Заклинатель', accent: '#b061ff', armor: 'robe', focus: 'Атака / Мана',
        weapons: ['staff', 'orb', 'tome'], elements: ['void', 'storm', 'frost'],
        weights: { hp: .85, atk: 1.50, def: .80, spd: 1.00, crit: 1.18, luck: 1.20 },
        skills: ['Печать пустоты', 'Хор комет', 'Разлом маны', 'Слово силы'] },
      { id: 'ranger', name: 'Следопыт', role: 'Стрелок', accent: '#7ddc4f', armor: 'light', focus: 'Скорость / Крит',
        weapons: ['bow', 'spear', 'dagger'], elements: ['terra', 'blight', 'frost'],
        weights: { hp: .95, atk: 1.25, def: .90, spd: 1.35, crit: 1.25, luck: 1.10 },
        skills: ['Метка добычи', 'Ливень стрел', 'Тропа ветра', 'Тихий выстрел'] },
      { id: 'shade', name: 'Тень', role: 'Убийца', accent: '#ff2d95', armor: 'light', focus: 'Скорость / Крит',
        weapons: ['dagger', 'claw', 'scythe'], elements: ['void', 'blight', 'storm'],
        weights: { hp: .88, atk: 1.42, def: .82, spd: 1.45, crit: 1.45, luck: 1.05 },
        skills: ['Шаг сквозь тень', 'Поцелуй ночи', 'Рваная рана', 'Плащ молчания'] },
      { id: 'smith', name: 'Рунокузнец', role: 'Кузнец', accent: '#ffb020', armor: 'heavy', focus: 'Защита / Атака',
        weapons: ['hammer', 'axe', 'orb'], elements: ['ember', 'terra', 'lumen'],
        weights: { hp: 1.35, atk: 1.20, def: 1.30, spd: .85, crit: .90, luck: 1.05 },
        skills: ['Наковальня рун', 'Клеймо горна', 'Стальная закалка', 'Расплав'] },
      { id: 'skald', name: 'Певчий', role: 'Бард', accent: '#22d3ee', armor: 'robe', focus: 'Удача / Поддержка',
        weapons: ['lantern', 'tome', 'staff'], elements: ['lumen', 'frost', 'storm'],
        weights: { hp: 1.00, atk: 1.05, def: .95, spd: 1.15, crit: 1.00, luck: 1.50 },
        skills: ['Гимн рассвета', 'Плач глубин', 'Хор эха', 'Колыбельная бури'] },
      { id: 'alch', name: 'Алхимик', role: 'Зельевар', accent: '#a3e635', armor: 'medium', focus: 'Удача / Урон',
        weapons: ['lantern', 'orb', 'staff', 'tome'], elements: ['blight', 'ember', 'terra'],
        weights: { hp: 1.05, atk: 1.15, def: 1.00, spd: 1.10, crit: 1.05, luck: 1.35 },
        skills: ['Кислотный залп', 'Эликсир ярости', 'Дымовая завеса', 'Формула распада'] }
    ],
    elements: [
      { id: 'ember',  name: 'Пламя',   color: '#ff7a1a', color2: '#ffd166', particle: 'ember', words: ['Пепла', 'Углей', 'Пламени', 'Горна'],   debuff: 'поджигает',        buff: 'ярость' },
      { id: 'frost',  name: 'Мороз',   color: '#5ad2ff', color2: '#d8f6ff', particle: 'snow',  words: ['Льда', 'Стужи', 'Инея', 'Вьюги'],       debuff: 'замораживает',     buff: 'ледяной щит' },
      { id: 'storm',  name: 'Гроза',   color: '#4f7dff', color2: '#a5f3fc', particle: 'spark', words: ['Грома', 'Молний', 'Бури', 'Разряда'],   debuff: 'парализует',       buff: 'ускорение' },
      { id: 'blight', name: 'Скверна', color: '#a3e635', color2: '#4d7c0f', particle: 'spore', words: ['Скверны', 'Спор', 'Гнили', 'Яда'],      debuff: 'отравляет',        buff: 'регенерацию' },
      { id: 'lumen',  name: 'Свет',    color: '#ffd85e', color2: '#fff6cf', particle: 'mote',  words: ['Рассвета', 'Зари', 'Сияния', 'Клятвы'], debuff: 'ослепляет',        buff: 'благословение' },
      { id: 'void',   name: 'Пустота', color: '#c04bff', color2: '#ff2d95', particle: 'shard', words: ['Пустоты', 'Разлома', 'Бездны', 'Эха'],  debuff: 'рассеивает броню', buff: 'фазовый сдвиг' },
      { id: 'terra',  name: 'Камень',  color: '#d9a066', color2: '#8c5a3c', particle: 'dust',  words: ['Камня', 'Гранита', 'Пыли', 'Основы'],   debuff: 'замедляет',        buff: 'каменную кожу' }
    ],
    biomes: [
      { id: 'ash',     name: 'Пепельные пики',   sky: ['#2a1030', '#5c1f3a', '#c2542f'], far: '#2a1430', mid: '#3b1c3a', ground: '#4a2430', prop: 'peaks' },
      { id: 'rift',    name: 'Ледяной разлом',   sky: ['#07182e', '#123a5c', '#5ad2ff'], far: '#0d2440', mid: '#173a58', ground: '#1d3f56', prop: 'crystals' },
      { id: 'grove',   name: 'Грибной лес',      sky: ['#0b1f1a', '#14402c', '#7ddc4f'], far: '#0d2a20', mid: '#163a28', ground: '#1e3a26', prop: 'shrooms' },
      { id: 'temple',  name: 'Затонувший храм',  sky: ['#04121f', '#0b3242', '#22d3ee'], far: '#082230', mid: '#0d3244', ground: '#123a48', prop: 'pillars' },
      { id: 'dunes',   name: 'Руны пустыни',     sky: ['#2b1436', '#7a3b2e', '#ffb020'], far: '#33183a', mid: '#4a2430', ground: '#5c3626', prop: 'obelisks' },
      { id: 'citadel', name: 'Багровая цитадель',sky: ['#1a0620', '#4a0f2c', '#ff4d5e'], far: '#22082a', mid: '#340f30', ground: '#3d1626', prop: 'towers' },
      { id: 'edge',    name: 'Край пустоты',     sky: ['#0a0418', '#2a0b46', '#c04bff'], far: '#150733', mid: '#220c44', ground: '#2a1050', prop: 'shards' },
      { id: 'forge',   name: 'Кузня глубин',     sky: ['#160a12', '#3d1220', '#ff7a1a'], far: '#200d16', mid: '#331420', ground: '#3f1c1c', prop: 'chimneys' }
    ],
    skins: ['#f6d7b6', '#eec19a', '#dda274', '#c1815a', '#9c6242', '#7a4a30', '#5d3624', '#a8dcd0', '#cbb8ea'],
    hairColors: ['#241a1a', '#3d2a1f', '#6b4a2f', '#a8703c', '#d9b382', '#f2e6cf', '#b8bcc8', '#ff7a1a', '#c04bff', '#38bdf8', '#7ddc4f', '#ff2d95'],
    hairStyles: ['short', 'long', 'braid', 'mohawk', 'wild', 'bun', 'ponytail', 'hooded', 'bald', 'tendrils'],
    eyeColors: ['#3b2a20', '#2f6b4f', '#3a6ea5', '#8a5a2b', '#a3324a', '#6b3fa0', '#22d3ee'],
    armorPals: [
      ['#3b4a6b', '#9fb6d9'], ['#5b2333', '#ffb020'], ['#2f4f3a', '#7ddc4f'], ['#3a2a55', '#c04bff'],
      ['#4a3520', '#d9a066'], ['#1f2937', '#22d3ee'], ['#4b1f3d', '#ff2d95'], ['#2b2b33', '#e8e6f0'],
      ['#5a4a1f', '#ffd85e'], ['#243b4a', '#5ad2ff']
    ],
    helms: ['none', 'circlet', 'hood', 'horned', 'visor', 'crown', 'mask'],
    capes: ['none', 'short', 'long', 'tattered', 'banner'],
    weapons: {
      sword: { name: 'Меч', hold: 'shoulder' }, dagger: { name: 'Кинжал', hold: 'hand' },
      axe: { name: 'Топор', hold: 'shoulder' }, hammer: { name: 'Молот', hold: 'shoulder' },
      spear: { name: 'Копьё', hold: 'shoulder' }, scythe: { name: 'Коса', hold: 'shoulder' },
      staff: { name: 'Посох', hold: 'shoulder' }, bow: { name: 'Лук', hold: 'hand' },
      tome: { name: 'Гримуар', hold: 'float' }, lantern: { name: 'Фонарь', hold: 'hand' },
      orb: { name: 'Сфера', hold: 'float' }, claw: { name: 'Когти', hold: 'hand' }
    },
    traits: ['Упрямый', 'Молчаливый', 'Вспыльчивый', 'Верный', 'Хитрый', 'Сонный', 'Мстительный', 'Щедрый',
             'Забывчивый', 'Бесстрашный', 'Суеверный', 'Ночной', 'Смешливый', 'Скорбный', 'Гордый', 'Вежливый'],
    titles: ['Пепел Рассвета', 'Дитя Разлома', 'Эхо Кузни', 'Тень Клятвы', 'Голос Льда', 'Седьмая Печать',
             'Хранитель Углей', 'Соль и Обсидиан', 'Последний Ученик', 'Смех в Темноте', 'Кость и Пламя',
             'Тот, кто Помнит', 'Скиталец Пустоты', 'Ржавый Ангел', 'Плач Глубин', 'Свет без Имени',
             'Долг Мёртвых', 'Шёпот Гранита', 'Пыль Зари', 'Ночь без Луны'],
    nameA: ['Ka', 'Vor', 'Thal', 'Zer', 'Mor', 'Ely', 'Bran', 'Syl', 'Dra', 'Nyx', 'Rur', 'Ash', 'Fen', 'Gal',
            'Ish', 'Kor', 'Lyr', 'Myr', 'Or', 'Pyr', 'Ryn', 'Tor', 'Ulv', 'Vex', 'Wel', 'Ys', 'Zan', 'Dorn'],
    nameB: ['a', 'e', 'i', 'o', 'u', 'ae', 'ia', 'yr', 'en', 'al', 'or', 'ith', 'an', 'el'],
    nameC: ['th', 'n', 's', 'r', 'k', 'l', 'mir', 'dred', 'wyn', 'gar', 'ion', 'eth', 'var', 'rix', 'na', 'sa', 'del', 'mund'],
    clanA: ['Vor', 'Ash', 'Fro', 'Ston', 'Grim', 'Night', 'Ember', 'Raven', 'Iron', 'Dusk', 'Thorn', 'Storm', 'Bone', 'Frost', 'Wyrm', 'Gild'],
    clanB: ['mund', 'fall', 'crest', 'hold', 'bane', 'spire', 'moor', 'vale', 'forge', 'watch', 'reach', 'claw'],
    skillA: ['Печать', 'Клятва', 'Вихрь', 'Разлом', 'Гимн', 'Клеймо', 'Поступь', 'Залп', 'Купол', 'Резонанс', 'Пелена', 'Приговор'],
    oaths: ['найти седьмую печать', 'вернуть имя сестре', 'закрыть Разлом', 'допеть последнюю песню',
            'сломать клятву короля', 'отыскать кузню богов', 'сжечь собственный род', 'заплатить долг мёртвым'],
    materials: ['чёрного железа', 'лунного стекла', 'костяного фарфора', 'спрессованного пепла',
                'жилы горного кристалла', 'старой корабельной меди', 'застывшей молнии', 'обсидиана и соли'],
    lore: [
      '{biome} — место первой клятвы. Оружие: {weapon}. Цель: {oath}.',
      'Из {material} выкован характер, из {el} — воля. Обещание: {oath}.',
      'Последний из своего рода. {biome} помнит шаги, а {weapon} — имена. Клятва: {oath}.',
      '{biome} отдал долг: {material} в руках и {oath} на языке.',
      'Слухи говорят: {trait}. Правда проще — {oath}, и {weapon} вместо слов.',
      'Ученик {biome}. Носит {material} как память и {oath} как приказ.'
    ],
    statMeta: [
      { k: 'hp',   label: 'HP',   color: '#3ddc84', max: 4200, pat: 0 },
      { k: 'atk',  label: 'АТК',  color: '#ff4d5e', max: 520,  pat: 1 },
      { k: 'def',  label: 'ЗАЩ',  color: '#38bdf8', max: 460,  pat: 2 },
      { k: 'spd',  label: 'СКР',  color: '#ffb020', max: 230,  pat: 3 },
      { k: 'crit', label: 'КРИТ', color: '#ff2d95', max: 80,   pat: 4 },
      { k: 'luck', label: 'УДЧ',  color: '#a3e635', max: 180,  pat: 5 }
    ],
    statBase: { hp: [700, 1500], atk: [70, 150], def: [50, 130], spd: [40, 90], crit: [6, 18], luck: [15, 50] }
  };
  g.PF = g.PF || {};
  g.PF.DATA = D;
})(window);
