export interface BookMeta {
  index: number        // 0-based canonical index
  name: string         // canonical display name
  aliases: string[]    // all user-input variations (lowercase)
}

export const BOOKS: BookMeta[] = [
  { index: 0,  name: 'Genesis',          aliases: ['genesis','gen','gn'] },
  { index: 1,  name: 'Exodus',           aliases: ['exodus','ex','exo'] },
  { index: 2,  name: 'Leviticus',        aliases: ['leviticus','lev','lv'] },
  { index: 3,  name: 'Numbers',          aliases: ['numbers','num','nm'] },
  { index: 4,  name: 'Deuteronomy',      aliases: ['deuteronomy','deut','dt'] },
  { index: 5,  name: 'Joshua',           aliases: ['joshua','josh','js'] },
  { index: 6,  name: 'Judges',           aliases: ['judges','judge','jdg'] },
  { index: 7,  name: 'Ruth',             aliases: ['ruth','rt'] },
  { index: 8,  name: '1 Samuel',         aliases: ['1 samuel','1samuel','1sam','1sm'] },
  { index: 9,  name: '2 Samuel',         aliases: ['2 samuel','2samuel','2sam','2sm'] },
  { index: 10, name: '1 Kings',          aliases: ['1 kings','1kings','1kgs'] },
  { index: 11, name: '2 Kings',          aliases: ['2 kings','2kings','2kgs'] },
  { index: 12, name: '1 Chronicles',     aliases: ['1 chronicles','1chronicles','1chron','1ch'] },
  { index: 13, name: '2 Chronicles',     aliases: ['2 chronicles','2chronicles','2chron','2ch'] },
  { index: 14, name: 'Ezra',             aliases: ['ezra','ezr'] },
  { index: 15, name: 'Nehemiah',         aliases: ['nehemiah','neh','ne'] },
  { index: 16, name: 'Esther',           aliases: ['esther','est'] },
  { index: 17, name: 'Job',              aliases: ['job','jb'] },
  { index: 18, name: 'Psalms',           aliases: ['psalms','psalm','psa','ps'] },
  { index: 19, name: 'Proverbs',         aliases: ['proverbs','prov','prv'] },
  { index: 20, name: 'Ecclesiastes',     aliases: ['ecclesiastes','ecc','ec'] },
  { index: 21, name: 'Song of Solomon',  aliases: ['song of solomon','song of songs','sos','sg'] },
  { index: 22, name: 'Isaiah',           aliases: ['isaiah','isa','is'] },
  { index: 23, name: 'Jeremiah',         aliases: ['jeremiah','jer','jr'] },
  { index: 24, name: 'Lamentations',     aliases: ['lamentations','lam','lm'] },
  { index: 25, name: 'Ezekiel',          aliases: ['ezekiel','ezek','ez'] },
  { index: 26, name: 'Daniel',           aliases: ['daniel','dan','dn'] },
  { index: 27, name: 'Hosea',            aliases: ['hosea','hos','hs'] },
  { index: 28, name: 'Joel',             aliases: ['joel','jl'] },
  { index: 29, name: 'Amos',             aliases: ['amos','am'] },
  { index: 30, name: 'Obadiah',          aliases: ['obadiah','ob'] },
  { index: 31, name: 'Jonah',            aliases: ['jonah','jon','jn'] },
  { index: 32, name: 'Micah',            aliases: ['micah','mic','mi'] },
  { index: 33, name: 'Nahum',            aliases: ['nahum','nah','na'] },
  { index: 34, name: 'Habakkuk',         aliases: ['habakkuk','hab','hb'] },
  { index: 35, name: 'Zephaniah',        aliases: ['zephaniah','zeph','zph'] },
  { index: 36, name: 'Haggai',           aliases: ['haggai','hag','hg'] },
  { index: 37, name: 'Zechariah',        aliases: ['zechariah','zech','zch'] },
  { index: 38, name: 'Malachi',          aliases: ['malachi','mal','ml'] },
  { index: 39, name: 'Matthew',          aliases: ['matthew','matt','mt'] },
  { index: 40, name: 'Mark',             aliases: ['mark','mk'] },
  { index: 41, name: 'Luke',             aliases: ['luke','lk'] },
  { index: 42, name: 'John',             aliases: ['john','jn'] },
  { index: 43, name: 'Acts',             aliases: ['acts','act'] },
  { index: 44, name: 'Romans',           aliases: ['romans','rom','rm'] },
  { index: 45, name: '1 Corinthians',    aliases: ['1 corinthians','1corinthians','1cor','1co'] },
  { index: 46, name: '2 Corinthians',    aliases: ['2 corinthians','2corinthians','2cor','2co'] },
  { index: 47, name: 'Galatians',        aliases: ['galatians','gal','gl'] },
  { index: 48, name: 'Ephesians',        aliases: ['ephesians','eph'] },
  { index: 49, name: 'Philippians',      aliases: ['philippians','phil','php'] },
  { index: 50, name: 'Colossians',       aliases: ['colossians','col'] },
  { index: 51, name: '1 Thessalonians',  aliases: ['1 thessalonians','1thessalonians','1thess','1th'] },
  { index: 52, name: '2 Thessalonians',  aliases: ['2 thessalonians','2thessalonians','2thess','2th'] },
  { index: 53, name: '1 Timothy',        aliases: ['1 timothy','1timothy','1tim','1tm'] },
  { index: 54, name: '2 Timothy',        aliases: ['2 timothy','2timothy','2tim','2tm'] },
  { index: 55, name: 'Titus',            aliases: ['titus','tit','tt'] },
  { index: 56, name: 'Philemon',         aliases: ['philemon','phm'] },
  { index: 57, name: 'Hebrews',          aliases: ['hebrews','heb'] },
  { index: 58, name: 'James',            aliases: ['james','jas','jm'] },
  { index: 59, name: '1 Peter',          aliases: ['1 peter','1peter','1pet','1pt'] },
  { index: 60, name: '2 Peter',          aliases: ['2 peter','2peter','2pet','2pt'] },
  { index: 61, name: '1 John',           aliases: ['1 john','1john','1jn'] },
  { index: 62, name: '2 John',           aliases: ['2 john','2john','2jn'] },
  { index: 63, name: '3 John',           aliases: ['3 john','3john','3jn'] },
  { index: 64, name: 'Jude',             aliases: ['jude','jd'] },
  { index: 65, name: 'Revelation',       aliases: ['revelation','rev','rv'] },
]

// Flat alias lookup map built once at startup
const ALIAS_MAP = new Map<string, BookMeta>()
for (const book of BOOKS) {
  for (const alias of book.aliases) {
    ALIAS_MAP.set(alias, book)
  }
}

export function findBookByAlias(input: string): BookMeta | null {
  return ALIAS_MAP.get(input.toLowerCase()) ?? null
}