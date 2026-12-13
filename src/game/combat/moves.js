// EddieWolfunny: Eddie's combat styles, combo trees and Full Moon.
// Each move plays a slice [from, to] of a clip over `dur` seconds. Hit `f` values are
// positions in the clip (0..1) measured from the strike peaks of Eddie's hands and feet.


export const STYLES = {
  claws: {
    id: 'claws', name: 'Garras', key: 1, color: 0xb44dff, css: '#b44dff', move: 1.1,
    trait: 'Rápido. Todo acerto aplica sangramento.',
    moves: {
      L: { name: 'Arranhão', anim: 'Left_Jab_from_Guard', from: .05, to: .42, dur: .34, alts: [{ anim: 'Elbow_Strike', f: .49, span: .28 }], hits: [{ f: .18, dmg: 9, arc: 110, range: 2.1, roll: .35, dir: 1 }] },
      LL: { name: 'Corte Cruzado', anim: 'Right_Jab_from_Guard', from: .08, to: .42, dur: .34, alts: [{ anim: 'Counterstrike', f: .39, span: .12 }], hits: [{ f: .23, dmg: 10, arc: 110, range: 2.1, roll: -.35, dir: -1 }] },
      LLL: { name: 'Gancho Lupino', anim: 'Left_Hook_from_Guard', from: .08, to: .62, dur: .42, lunge: 1, hits: [{ f: .30, dmg: 14, arc: 150, range: 2.3, knock: 3, roll: .1, dir: 1 }] },
      LLLL: { name: 'Uivo Rasgante', anim: 'Lunge_Spin_Kick', from: .2, to: .85, dur: .62, lunge: 1.5, hits: [{ f: .6, dmg: 24, arc: 360, range: 2.9, knock: 8, ring: 3.2, roll: 0, dir: 1, heavy: true }] },
      LLH: { name: 'Uppercut da Lua', anim: 'Right_Uppercut_from_Guard', from: .2, to: .8, dur: .5, locked: true, hits: [{ f: .5, dmg: 18, arc: 120, range: 2.3, launch: 9, roll: 1.4, dir: 1, heavy: true }] },
      LH: { name: 'Rasteira', anim: 'Sweeping_Kick', from: .25, to: .75, dur: .55, hits: [{ f: .5, dmg: 14, arc: 360, range: 2.7, stun: .9, roll: 0, dir: -1 }] },
      H: { name: 'Bote', anim: 'Lunge_Roundhouse_Kick', from: .12, to: .55, dur: .55, lunge: 3.6, hits: [{ f: .35, dmg: 16, arc: 130, range: 2.4, knock: 5, roll: .2, dir: 1, heavy: true }] },
      HH: { name: 'Coice de Coelho', anim: 'Spartan_Kick', from: .05, to: .6, dur: .5, hits: [{ f: .3, dmg: 22, arc: 70, range: 2.4, knock: 13, roll: 0, dir: 1, heavy: true, slam: true }] },
      HL: { name: 'Tempestade de Garras', anim: 'Punch_Combo', from: .15, to: .62, dur: .9, locked: true, hits: [.26, .33, .4, .48].map((f, i) => ({ f, dmg: 7, arc: 140, range: 2.3, roll: i % 2 ? -.4 : .4, dir: i % 2 ? -1 : 1, bleed: 2 })) },
    },
  },
  katana: {
    id: 'katana', name: 'Katana', key: 2, color: 0x59e0ff, css: '#59e0ff', move: 1,
    trait: 'Alcance longo. +10% de chance crítica.',
    moves: {
      L: { name: 'Corte', anim: 'Right_Hand_Sword_Slash', from: .12, to: .65, dur: .4, hits: [{ f: .38, dmg: 13, arc: 160, range: 2.8, roll: .2, dir: -1 }] },
      LL: { name: 'Contracorte', anim: 'Left_Slash', from: .08, to: .4, dur: .42, hits: [{ f: .23, dmg: 14, arc: 160, range: 2.8, roll: -.25, dir: 1 }] },
      LLL: { name: 'Estocada', anim: 'Thrust_Slash', from: .08, to: .42, dur: .45, lunge: 1.8, hits: [{ f: .23, dmg: 20, arc: 36, range: 4.4, knock: 4, roll: 0, dir: 1 }] },
      LLLL: { name: 'Ciclone de Lâminas', anim: 'Double_Blade_Spin', from: .05, to: .4, dur: .8, lunge: 1.5, hits: [.12, .18, .24, .3].map((f, i) => ({ f, dmg: 9, arc: 360, range: 3, roll: (i - 1.5) * .3, dir: 1, knock: i === 3 ? 6 : 0, heavy: i === 3 })) },
      LLH: { name: 'Onda Lunar', anim: 'Charged_Slash', from: .2, to: .75, dur: .55, locked: true, hits: [{ f: .52, dmg: 16, arc: 140, range: 2.8, wave: 26, roll: 0, dir: 1, heavy: true }] },
      LH: { name: 'Ascensão', anim: 'Charged_Upward_Slash', from: .12, to: .5, dur: .5, hits: [{ f: .32, dmg: 18, arc: 110, range: 2.8, launch: 10, roll: Math.PI / 2, dir: -1, heavy: true }] },
      H: { name: 'Iaido', anim: 'Charged_Slash', from: .2, to: .75, dur: .6, lunge: 5.5, dash: true, hits: [{ f: .52, dmg: 26, arc: 90, range: 3.2, roll: .1, dir: 1, heavy: true }] },
      HH: { name: 'Julgamento', anim: 'Sword_Judgment', from: .04, to: .42, dur: .9, lunge: 2.6, locked: true, hits: [{ f: .21, dmg: 36, arc: 360, range: 2.4, ring: 4, stun: 1, roll: Math.PI / 2, dir: -1, heavy: true, slam: true }] },
    },
  },
  hammer: {
    id: 'hammer', name: 'Martelo', key: 3, color: 0xffb347, css: '#ffb347', move: .9, armor: true,
    trait: 'Lento e pesado. Não é interrompido ao atacar e atordoa.',
    moves: {
      L: { name: 'Varredura', anim: 'Heavy_Hammer_Swing', from: .25, to: .9, dur: .62, hits: [{ f: .66, dmg: 24, arc: 180, range: 3.1, knock: 6, roll: .15, dir: 1, heavy: true }] },
      LL: { name: 'Ceifa', anim: 'Reaping_Swing', from: .6, to: .85, dur: .7, hits: [{ f: .73, dmg: 30, arc: 230, range: 3.3, knock: 7, roll: -.1, dir: -1, heavy: true }] },
      LLL: { name: 'Terremoto', anim: 'Charged_Ground_Slam', from: .3, to: .75, dur: .85, hits: [{ f: .55, dmg: 40, arc: 360, range: 2.4, ring: 4.8, stun: 1.3, roll: Math.PI / 2, dir: -1, heavy: true, slam: true }] },
      H: { name: 'Machadada', anim: 'Charged_Axe_Chop', from: .42, to: .7, dur: .9, hits: [{ f: .57, dmg: 56, arc: 70, range: 3.5, ring: 2.6, stun: 1.6, roll: Math.PI / 2, dir: -1, heavy: true, slam: true }] },
      HH: { name: 'Furacão', anim: 'Axe_Spin_Attack', from: .05, to: .5, dur: .95, lunge: 2.2, hits: [.15, .2, .25, .3].map(f => ({ f, dmg: 13, arc: 360, range: 3.2, knock: 3, roll: 0, dir: 1 })) },
      LH: { name: 'Réplica Sísmica', anim: 'Charged_Ground_Slam', from: .3, to: .75, dur: .9, locked: true, hits: [{ f: .55, dmg: 32, arc: 360, range: 2.4, ring: 6.5, aftershock: 1, stun: 1, roll: Math.PI / 2, dir: 1, heavy: true, slam: true }] },
      HL: { name: 'Martelo Lunar', anim: 'Sword_Judgment', from: .04, to: .42, dur: 1, lunge: 3, locked: true, hits: [{ f: .21, dmg: 52, arc: 360, range: 2.6, ring: 5, stun: 1.6, roll: Math.PI / 2, dir: -1, heavy: true, slam: true }] },
    },
  },
};
export const STYLE_ORDER = ['claws', 'katana', 'hammer'];

export const SPECIAL = { name: 'LUA CHEIA', anim: 'Charged_Ground_Slam', from: .3, to: .75, dur: 1.1, hits: [{ f: .55, dmg: 70, arc: 360, range: 3, ring: 8, stun: 2.2, launch: 6, roll: 0, dir: 1, heavy: true, slam: true }] };

// Special inputs: '.' = short pause before the next press, 'd' = attack out of a dodge,
// 'S' = swap strike fired when changing style right after landing a hit. `cont` is the combo
// position the move leaves you at, so these openers flow into the normal strings.
const P2 = Math.PI / 2;
Object.assign(STYLES.claws.moves, {
  'LL.L': { name: 'Garras Gêmeas', anim: 'Punch_Combo', from: .15, to: .62, dur: .7, hits: [.26, .33, .4, .48].map((f, i) => ({ f, dmg: 6.5, arc: 150, range: 2.3, roll: i % 2 ? -.5 : .5, dir: i % 2 ? -1 : 1, bleed: 2.5 })) },
  dL: { name: 'Garra Fantasma', anim: 'Lunge_Spin_Kick', from: .2, to: .85, dur: .5, lunge: 3, cont: 'L', hits: [{ f: .6, dmg: 18, arc: 360, range: 2.6, knock: 5, bleed: 3, roll: 0, dir: 1 }] },
  dH: { name: 'Contra-Coice', anim: 'Spartan_Kick', from: .05, to: .6, dur: .45, lunge: 1.5, cont: 'H', hits: [{ f: .3, dmg: 26, arc: 80, range: 2.6, knock: 14, roll: 0, dir: 1, heavy: true, slam: true }] },
  S: { name: 'Salto Selvagem', anim: 'Lunge_Roundhouse_Kick', from: .12, to: .55, dur: .45, lunge: 4, cont: 'L', hits: [{ f: .35, dmg: 22, arc: 140, range: 2.6, knock: 5, bleed: 3, roll: .2, dir: 1, heavy: true }] },
});
Object.assign(STYLES.katana.moves, {
  'LL.L': { name: 'Lua Crescente', anim: 'Charged_Slash', from: .2, to: .75, dur: .5, hits: [{ f: .52, dmg: 15, arc: 150, range: 2.8, wave: 24, roll: 0, dir: -1, heavy: true }] },
  dL: { name: 'Corte Fantasma', anim: 'Right_Hand_Sword_Slash', from: .12, to: .65, dur: .38, lunge: 4.5, dash: true, cont: 'L', hits: [{ f: .38, dmg: 18, arc: 120, range: 2.8, roll: .2, dir: -1 }] },
  dH: { name: 'Iaido Reverso', anim: 'Charged_Slash', from: .2, to: .75, dur: .5, lunge: 6, dash: true, cont: 'H', hits: [{ f: .52, dmg: 30, arc: 90, range: 3.2, roll: .1, dir: 1, heavy: true }] },
  S: { name: 'Relâmpago', anim: 'Thrust_Slash', from: .08, to: .42, dur: .38, lunge: 5, dash: true, cont: 'L', hits: [{ f: .23, dmg: 24, arc: 50, range: 4.2, knock: 4, roll: 0, dir: 1, heavy: true }] },
});
Object.assign(STYLES.hammer.moves, {
  'L.L': { name: 'Tremor', anim: 'Charged_Ground_Slam', from: .3, to: .75, dur: .8, hits: [{ f: .55, dmg: 30, arc: 360, range: 2.4, ring: 4, stun: 1, roll: P2, dir: 1, heavy: true, slam: true }] },
  dL: { name: 'Giro Pesado', anim: 'Axe_Spin_Attack', from: .05, to: .5, dur: .7, lunge: 2, cont: 'L', hits: [.15, .22, .29].map(f => ({ f, dmg: 12, arc: 360, range: 3.1, knock: 3, roll: 0, dir: 1 })) },
  dH: { name: 'Salto Esmagador', anim: 'Sword_Judgment', from: .04, to: .42, dur: .85, lunge: 4, cont: 'H', hits: [{ f: .21, dmg: 48, arc: 360, range: 2.6, ring: 4.5, stun: 1.4, roll: P2, dir: -1, heavy: true, slam: true }] },
  S: { name: 'Impacto', anim: 'Heavy_Hammer_Swing', from: .25, to: .9, dur: .5, lunge: 2.5, cont: 'L', hits: [{ f: .66, dmg: 30, arc: 180, range: 3.1, knock: 8, stun: .8, roll: .15, dir: 1, heavy: true }] },
});

// Aerial strings ('a' prefix): Eddie hangs in the air while attacking, homing to the target's height.
// fin = finisher (impact frame, ends the air string), smash = slams juggled enemies into the ground,
// plunge = dive that strikes on landing (landT = recovery point in move time, plungeAt = when the dive starts).
Object.assign(STYLES.claws.moves, {
  aL: { name: 'Garra Celeste', anim: 'High_Kick', from: .22, to: .5, dur: .32, air: true, hits: [{ f: .36, dmg: 9, arc: 150, range: 2.5, roll: .4, dir: 1 }] },
  aLL: { name: 'Rodopio Lunar', anim: 'Roundhouse_Kick', from: .25, to: .55, dur: .36, air: true, hits: [{ f: .42, dmg: 11, arc: 360, range: 2.6, roll: 0, dir: -1 }] },
  aLLL: { name: 'Meteoro de Garras', anim: 'Flying_Fist_Kick', from: .35, to: .6, dur: .45, air: true, fin: true, hits: [{ f: .47, dmg: 18, arc: 150, range: 2.7, roll: 1.2, dir: -1, smash: true, heavy: true, bleed: 3 }] },
  aH: { name: 'Mergulho do Coelho', anim: 'Flying_Fist_Kick', from: .35, to: .65, dur: .6, air: true, plunge: true, plungeAt: .12, landT: .4, hits: [{ f: .5, dmg: 24, arc: 360, range: 2.2, ring: 3.4, stun: .8, roll: 0, dir: 1, heavy: true, slam: true }] },
});
Object.assign(STYLES.katana.moves, {
  aL: { name: 'Corte Celeste', anim: 'Attack', from: .22, to: .5, dur: .32, air: true, hits: [{ f: .38, dmg: 11, arc: 170, range: 2.9, roll: .3, dir: -1 }] },
  aLL: { name: 'Lâminas Gêmeas', anim: 'Double_Combo_Attack', from: .12, to: .48, dur: .48, air: true, hits: [{ f: .22, dmg: 8, arc: 170, range: 2.9, roll: -.3, dir: 1 }, { f: .41, dmg: 9, arc: 170, range: 2.9, roll: .4, dir: -1 }] },
  aLLL: { name: 'Tríade Estelar', anim: 'Triple_Combo_Attack', from: .12, to: .56, dur: .6, air: true, fin: true, hits: [{ f: .17, dmg: 8, arc: 170, range: 2.9, roll: .3, dir: 1 }, { f: .34, dmg: 8, arc: 170, range: 2.9, roll: -.3, dir: -1 }, { f: .51, dmg: 15, arc: 180, range: 3, roll: Math.PI / 2, dir: -1, smash: true, heavy: true }] },
  aH: { name: 'Queda Lunar', anim: 'Sword_Judgment', from: .04, to: .42, dur: .75, air: true, plunge: true, plungeAt: .1, landT: .38, hits: [{ f: .21, dmg: 30, arc: 360, range: 2.4, ring: 4, stun: 1, roll: Math.PI / 2, dir: -1, heavy: true, slam: true }] },
});
Object.assign(STYLES.hammer.moves, {
  aL: { name: 'Martelada Aérea', anim: 'Weapon_Combo_2', from: .12, to: .32, dur: .4, air: true, hits: [{ f: .24, dmg: 16, arc: 190, range: 3.1, roll: .2, dir: 1, heavy: true }] },
  aLL: { name: 'Giro Celeste', anim: 'Weapon_Combo_2', from: .34, to: .52, dur: .42, air: true, hits: [{ f: .44, dmg: 18, arc: 220, range: 3.1, roll: -.2, dir: -1, heavy: true }] },
  aLLL: { name: 'Cometa', anim: 'Weapon_Combo_1', from: .3, to: .62, dur: .55, air: true, fin: true, hits: [{ f: .51, dmg: 28, arc: 360, range: 3.1, roll: Math.PI / 2, dir: -1, smash: true, heavy: true }] },
  aH: { name: 'Meteoro', anim: 'Charged_Axe_Chop', from: .42, to: .7, dur: .75, air: true, plunge: true, plungeAt: .1, landT: .42, hits: [{ f: .57, dmg: 46, arc: 360, range: 2.6, ring: 5, stun: 1.4, roll: Math.PI / 2, dir: -1, heavy: true, slam: true }] },
  LLH: { name: 'Catapulta', anim: 'Heavy_Hammer_Swing', from: .25, to: .9, dur: .6, hits: [{ f: .66, dmg: 26, arc: 160, range: 3.1, launch: 11, roll: Math.PI / 2, dir: -1, heavy: true }] },
});
// 'B' = hold away from the enemy + attack: a high launcher; Eddie rises with the target for a follow-up.
STYLES.claws.moves.B = { name: 'Uppercut Lunar', anim: 'Right_Uppercut_from_Guard', from: .2, to: .8, dur: .45, rise: true, hits: [{ f: .5, dmg: 14, arc: 140, range: 2.6, launch: 13.5, roll: 1.4, dir: 1, heavy: true }] };
STYLES.katana.moves.B = { name: 'Lua Ascendente', anim: 'Charged_Upward_Slash', from: .12, to: .5, dur: .45, rise: true, hits: [{ f: .32, dmg: 16, arc: 140, range: 2.9, launch: 13.5, roll: Math.PI / 2, dir: -1, heavy: true }] };
STYLES.hammer.moves.B = { name: 'Erupção', anim: 'Heavy_Hammer_Swing', from: .25, to: .9, dur: .55, rise: true, hits: [{ f: .66, dmg: 22, arc: 170, range: 3.1, launch: 13.5, roll: Math.PI / 2, dir: -1, heavy: true }] };
// launchers available from the start so juggling is part of every style
delete STYLES.claws.moves.LLH.locked;
STYLES.claws.moves.LLH.hits[0].launch = 11; STYLES.katana.moves.LH.hits[0].launch = 11;
for (const [st, seqs] of Object.entries({ claws: ['LLLL', 'HH'], katana: ['LLLL', 'HH', 'H'], hammer: ['LLL', 'H', 'HL'] })) for (const q of seqs) STYLES[st].moves[q].fin = true;
for (const st of Object.values(STYLES)) for (const [seq, m] of Object.entries(st.moves)) {
  m.seq = seq; m.style = st.id;
  for (const h of m.hits) h.t = (h.f - m.from) / (m.to - m.from) * m.dur;
  m.cancel = Math.max(...m.hits.map(h => h.t)) + .04;
}
for (const h of SPECIAL.hits) h.t = (h.f - SPECIAL.from) / (SPECIAL.to - SPECIAL.from) * SPECIAL.dur;
SPECIAL.cancel = SPECIAL.dur; SPECIAL.seq = 'F'; SPECIAL.fin = true;
