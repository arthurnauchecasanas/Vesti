import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasProfanity } from './profanity';

const bad = [
  'merde', 'MERDE !', 'Putain', 'fdp', 'ntm', 'tg', 'ta gueule', 'nique ta mère', 'enculé', 'Connard', 'connnnard', 'salope',
  'fuck', 'f*ck', 'f**k', 'fuuuuck', 'FuCk', 'f u c k', 'f.u.c.k', 'sh1t', 'sh!t', '@sshole', 'b1tch', 'wtf', 'stfu', 'motherfucker', 'fuckboy',
  'p.u.t.e', 'm e r d e', 'm-e-r-d-e', 'p0rn', 'mierda', 'hdp', 'cazzo', 'vaffanculo', 'scheiße', 'Scheisse', 'caralho', 'vtnc', 'kurwa', 'blyat',
  'сука', 'блять', 'شرموطة', '傻逼', 'amk', 'siktir', 'zebi', 'chutiya', 'emmerder', 'putes', 'bites', 'pd', 'kys', 'va te faire voir', 'tana', 'slp', 'frmtg', 'frtg', 'ntm', 'NTM', 'n.t.m', 'sale tana', 't une slp', 'fmtg', 'ftg', 'nqtm', 'tchoin', 'ferme ta gueule', 'fdppp', 'ptn', 'mrd',
];
const ok = [
  'Bonjour !', 'Tu as vu ma veste ?', 'La classe', 'Je passe demain', 'une salopette en jean', 'ma tasse de thé', 'un cône', 'une technique',
  'la musique', 'Ce pull est unique', 'Je suis assis', 'Bitte schön', 'un cocktail', 'la boutique', 'aujourd’hui', 'à demain',
  'Le shiitake', 'une basket blanche', 'un conseil', 'le concert', 'contre', 'console', 'Ça te va bien', 'cumin', 'la mer de Chine',
  'jo.nauche', 'lea.martin', 'Pas de souci', 'Tu habites où ?', 'Il est 10h', 'une passe', 'Merci beaucoup', 'Camille', 'Arthur',
  'Chemise à fleurs', 'Pantalon à pinces', 'Pull col roulé', 'Doudoune noire', 'Écharpe en laine', 'Short en lin', 'Sneaker à motif dessiné',
  'Sac en cuir', 'Montre dorée', 'Polo en maille', 'Blazer croisé', 'Veste en jean', 'Bonnet côtelé', 'Casquette', 'Ceinture', 'Mocassins',
];

test('swear words are caught, in any language and disguised', () => {
  for (const t of bad) assert.ok(hasProfanity(t), `should block: ${t}`);
});
test('normal words are not', () => {
  for (const t of ok) assert.ok(!hasProfanity(t), `should allow: ${t}`);
});
