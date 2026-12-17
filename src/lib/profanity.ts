/**
 * Gros mots : un filtre multilingue (français, anglais, espagnol, italien, allemand, portugais, néerlandais,
 * arabe et darija, turc, russe, polonais, roumain, grec, hindi, chinois…), abréviations comprises
 * (fdp, ntm, tg, wtf, stfu, hdp, vtnc, amk…), qui voit à travers les déguisements courants :
 * chiffres et symboles (f*ck, sh1t, @ss, p0rn), lettres répétées (fuuuck, merdeeee), lettres espacées
 * ou séparées (f u c k, p.u.t.e, m-e-r-d-e), accents et majuscules.
 *
 * Utilisé avant d'envoyer un message, d'enregistrer un identifiant ou un prénom, et pour les noms
 * de pièces d'un dressing partagé. Le serveur refait le même contrôle (supabase/migrations/*_profanity.sql,
 * généré depuis ce fichier par scripts/profanity-sql.ts).
 *
 * Les listes sont dans leur forme « normalisée » (minuscules, sans accents).
 */

/** Mots entiers (et abréviations) : bloqués seuls, au pluriel ou avec des lettres répétées. */
export const WORDS = [
  // français
  'con', 'cons', 'conne', 'connes', 'connard', 'connasse', 'conasse', 'salope', 'salaud', 'pute', 'putes', 'putain', 'pétasse',
  'pouffiasse', 'poufiasse', 'encule', 'enculer', 'enculé', 'enfoire', 'batard', 'merde', 'merdeux', 'merdique', 'chier', 'bite', 'couille', 'couilles',
  'couillon', 'nique', 'niquer', 'niker', 'pede', 'pd', 'tapette', 'gouine', 'bougnoule', 'negre', 'youpin', 'bordel',
  'branleur', 'branler', 'foutre', 'tamere', 'tarace', 'zebi', 'zob', 'teub', 'schneck', 'bouffon', 'abruti', 'debile', 'cretin',
  'fdp', 'fdpp', 'ntm', 'nntm', 'ntmm', 'nktm', 'nqtm', 'ntkm', 'tg', 'tgl', 'ftg', 'ftgl', 'fmtg', 'frmtg', 'frtg', 'fermtg', 'vtf', 'vtff',
  'ptn', 'ptin', 'pttn', 'ptain', 'tpd', 'nsm', 'jtnk', 'slp', 'slpe', 'salop', 'tana', 'tanas', 'tchoin', 'tchoins', 'tepu', 'tainpu', 'deumer',
  'mrd', 'mrde', 'chienne', 'grognasse', 'garce', 'suceur', 'suceuse', 'zgeg', 'zguegue', 'chibre', 'nichon', 'nichons',
  'foufoune', 'boloss', 'bolosse', 'batar', 'btrd', 'encule', 'nculé', 'enc', 'encl', 'fils2p', 'fdpute',
  // anglais
  'fuck', 'fucker', 'fucking', 'shit', 'ass', 'arse', 'asshole', 'bitch', 'bastard', 'cunt', 'dick', 'dicks', 'cock', 'cocks',
  'pussy', 'whore', 'slut', 'fag', 'faggot', 'nigger', 'nigga', 'wanker', 'twat', 'prick', 'crap', 'piss', 'pissed',
  'bollocks', 'dumbass', 'jackass', 'tits', 'boobs', 'porn', 'dildo', 'jerkoff', 'cum', 'blowjob', 'hoe', 'skank',
  'wtf', 'stfu', 'gtfo', 'fck', 'fk', 'fuk', 'fuq', 'phuck', 'mf', 'mofo', 'mfer', 'btch', 'biatch', 'bish', 'azz', 'kys', 'smd', 
  // espagnol
  'puta', 'puto', 'mierda', 'joder', 'cabron', 'pendejo', 'gilipollas', 'verga', 'chingar', 'chinga', 'chingada', 'culero',
  'maricon', 'marica', 'pinche', 'culo', 'cojones', 'polla', 'zorra', 'hostia', 'hdp', 'ctm', 'ptm', 'csm', 'vrg',
  // italien
  'cazzo', 'vaffanculo', 'fanculo', 'stronzo', 'merda', 'puttana', 'troia', 'minchia', 'coglione', 'bastardo', 'frocio', 'vaff', 'figa', 'mannaggia',
  // allemand
  'scheisse', 'scheiß', 'arschloch', 'arsch', 'fick', 'ficken', 'wichser', 'hurensohn', 'hure', 'fotze', 'schlampe', 'missgeburt', 'spast', 'schwuchtel', 'verpiss',
  // portugais
  'porra', 'caralho', 'foda', 'foder', 'fodase', 'buceta', 'viado', 'cuzao', 'arrombado', 'vtnc', 'pqp', 'vsf', 'tnc', 'krl', 'crl',
  // néerlandais
  'kut', 'klootzak', 'godverdomme', 'tering', 'lul', 'hoer', 'kanker',
  // arabe, darija (translittéré)
  'zeb', 'nikmok', 'nikomok', 'kahba', 'qahba', 'sharmouta', 'charmouta', 'sharmuta', 'ayre', 'kos', 'kuss', 'tabon', 'manyak', 
  // turc
  'amk', 'aq', 'orospu', 'siktir', 'sik', 'yarrak', 'yarak', 'pezevenk', 'ibne',
  // russe, polonais, roumain, grec (translittérés)
  'blyat', 'blyad', 'suka', 'pizdec', 'pizda', 'pizdets', 'khuy', 'yebat', 'mudak', 'pidor', 'gandon',
  'kurwa', 'chuj', 'jebac', 'spierdalaj', 'skurwysyn', 'muie', 'futu', 'malaka', 'malakas', 'gamoto',
  // hindi, chinois, japonais (translittérés)
  'chutiya', 'madarchod', 'bhenchod', 'behenchod', 'gandu', 'bsdk', 'tmd', 'caonima', 'kuso',
];

/** Racines repérées à l'intérieur d'un mot (fuckboy, emmerder, enculés…). Choisies pour ne jamais tomber dans un mot normal. */
export const ROOTS = [
  'fuck', 'phuck', 'shit', 'bitch', 'bastard', 'asshole', 'wanker', 'bollock', 'faggot', 'nigg', 'whore', 'motherf', 'dickhead', 'cocksuck', 'blowjob',
  'connard', 'encul', 'enfoir', 'putain', 'pouffias', 'poufias', 'merde', 'couill', 'branleu', 'salaud',
  'cazzo', 'vaffancul', 'stronz', 'coglion', 'minchia', 'scheis', 'arschloch', 'wichser', 'hurensohn', 'fotze', 'schlampe',
  'caralh', 'buceta', 'arrombad', 'klootzak', 'godverdom', 'pierdol', 'kurw', 'skurwy', 'chutiya', 'madarchod', 'bhenchod', 'behenchod',
  'orospu', 'siktir', 'yarrak', 'blyat', 'blyad', 'pizd', 'sharmout', 'charmout', 'kahba', 'qahba', 'gilipoll', 'pendej', 'cabron', 'chingad', 'maricon',
  'nikmok', 'nikomok', 'porn', 'fdpute', 'tchoin', 'suceus', 'enculeu',
];

/** Expressions (mots courants seuls, injurieux ensemble). */
export const PHRASES = [
  'ta gueule', 'ta geule', 'ta gl', 'ferme ta', 'frm ta', 'ta mere', 'ta mer', 'ta race', 'nique ta', 'nik ta', 'nk ta', 'sale pute', 'sale chienne', 'nique ta', 'niquer ta', 'va te faire', 'suce ma', 'suce moi', 'fils de p', 'son of a b', 'hijo de p', 'kill yourself',
  'go die', 'suck my', 'mange tes morts', 'ferme ta', 'vete a la', 'va fan', 'leck mich', 'cao ni', 'nique sa', 'fils de chien',
];

/** Gros mots dans d'autres alphabets, cherchés tels quels dans le texte. */
export const SCRIPTS = [
  'бля', 'пизд', 'хуй', 'хуё', 'хуе', 'ебан', 'ебат', 'ёбан', 'мудак', 'пидор', 'сука', 'гандон',
  'شرموط', 'قحب', 'منيوك', 'كسمك', 'كس امك', 'عرص', 'زبي',
  '傻逼', '操你', '他妈', '肏', '屌', '婊子', '王八蛋', 'くそ', 'クソ', 'ちんこ', 'まんこ',
  'कुत्त', 'चूतिय', 'मादरचोद', 'भेनचोद', 'गांडू', 'रंडी',
];

/** Mots normaux qui ressemblent à un gros mot une fois les lettres doubles retirées ou les déguisements décodés. */
export const SAFE = [
  'bitte', 'class', 'classe', 'pass', 'passe', 'basse', 'masse', 'tasse', 'casse', 'cassis', 'assis', 'assise', 'chasse', 'grasse', 'lasse', 'nasse',
  'shiitake', 'shitake', 'scunthorpe', 'cocktail', 'cockpit', 'peacock', 'dickens', 'niggle', 'niggling', 'cone', 'cones', 'conne', 'cumin', 'cumul',
  'pique', 'technique', 'unique', 'panique', 'tunique', 'boutique', 'pratique', 'musique', 'basket', 'kosher', 'koss', 'pulas', 'figaro', 'salopette',
  'habite', 'kanken', 'sika', 'fukushima', 'aqua', 'mfa', 'pos', 'af', 'wald', 'huy', 'randi', 'amina', 'negro', 'chatte', 'cono', 'nika', 'nikon', 'nike',
];

// Lettres déguisées en chiffres ou symboles.
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '2': 'z', '3': 'e', '4': 'a', '5': 's', '6': 'g', '7': 't', '8': 'b', '9': 'g', '@': 'a', '$': 's', '€': 'e', '!': 'i', '|': 'i', '£': 'l', '¥': 'y', '+': 't', 'ß': 'ss', 'µ': 'u', '¢': 'c', '(': 'c' };

const stripAccents = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/g, 'oe').replace(/æ/g, 'ae');
/** Minuscules, sans accents, chiffres et symboles décodés. `*` et `#` restent : ce sont des jokers (f*ck). */
export function normalizeText(s: string): string {
  return stripAccents(s.toLowerCase()).replace(/[0-9@$€!|£¥+ßµ¢(]/g, (c) => LEET[c] ?? c);
}

/** The lists as the filter uses them (also written into the server migration). */
export const NORMALIZED = {
  words: [...new Set(WORDS.map((w) => normalizeText(w)))],
  roots: [...new Set(ROOTS.map((r) => normalizeText(r)))],
  phrases: [...new Set(PHRASES.map((p) => normalizeText(p)))],
  safe: [...new Set(SAFE.map((w) => normalizeText(w)))],
  scripts: [...new Set(SCRIPTS.map((w) => w.toLowerCase()))],
};

const WORD_SET = new Set(NORMALIZED.words);
const ROOTS_N = ROOTS.map((r) => normalizeText(r));
const SAFE_SET = new Set(SAFE.map((w) => normalizeText(w)));
const SCRIPTS_N = SCRIPTS.map((w) => w.toLowerCase());

function badToken(t: string): string | null {
  if (!t || SAFE_SET.has(t)) return null;
  const forms = new Set([t, t.replace(/(s|x|z)$/, ''), t.replace(/es$/, ''), t.replace(/(.)\1{2,}/g, '$1'), t.replace(/(.)\1{2,}/g, '$1$1')]);
  for (const f of forms) if (f && !SAFE_SET.has(f) && WORD_SET.has(f)) return f;
  // Stretched letters (fuuuuck, merdeeee) count as one or two.
  const one = t.replace(/(.)\1{2,}/g, '$1'), two = t.replace(/(.)\1{2,}/g, '$1$1');
  for (const r of ROOTS_N) if (t.includes(r) || one.includes(r) || two.includes(r)) return r;
  return null;
}

/** A token with jokers (f*ck, sh#t): does it fit a listed word? */
function badWildcard(t: string): string | null {
  if (!/[*#]/.test(t) || t.replace(/[*#]/g, '').length < 1) return null;
  const re = new RegExp(`^${t.replace(/[*#]+/g, (m) => `[a-z]{${m.length},${m.length + 1}}`)}$`);
  for (const w of WORD_SET) if (w.length >= 3 && re.test(w)) return w;
  const loose = new RegExp(t.replace(/[*#]+/g, (m) => `[a-z]{${m.length},${m.length + 1}}`));
  for (const r of ROOTS_N) if (r.length >= 4 && loose.test(r) && t.replace(/[*#]/g, '').length >= 2) return r;
  return null;
}

/** Returns the offending word (normalized) if the text contains a swear word, else null. */
export function findProfanity(text: string): string | null {
  if (!text) return null;
  const lower = text.toLowerCase();
  for (const w of SCRIPTS_N) if (lower.includes(w)) return w;
  // Compound words that contain a listed word but are harmless.
  const n = normalizeText(text).replace(/pique[\s-]*niqu/g, 'piquenik');
  // Tokens: letters (and jokers). Runs of single letters ("f u c k", "p.u.t.e") are joined into one token.
  const raw = n.split(/[^a-z*#]+/).filter(Boolean);
  const tokens: string[] = [];
  let run = '';
  for (const t of raw) {
    if (t.replace(/[*#]/g, '').length <= 1 && t.length <= 2) { run += t; continue; }
    if (run.length > 1) tokens.push(run); else if (run) tokens.push(run);
    run = '';
    tokens.push(t);
  }
  if (run) tokens.push(run);
  for (const t of tokens) {
    const hit = /[*#]/.test(t) ? badWildcard(t) : badToken(t);
    if (hit) return hit;
  }
  const spaced = ` ${n.replace(/[^a-z]+/g, ' ').trim()} `;
  for (const p of PHRASES) { const np = normalizeText(p); if (spaced.includes(` ${np}`)) return np; }
  return null;
}

export const hasProfanity = (text: string) => findProfanity(text) !== null;

export const PROFANITY_MESSAGE = 'Pas de gros mots sur VESTY, même déguisés. Reformule ton message.';
