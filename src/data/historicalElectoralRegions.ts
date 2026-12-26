/**
 * Authentic historical electoral circles (secim cevreleri) and cross-province
 * ilce transfers for 1987 (Law 3270 / RG 19510, 19519, 19525, 19659) and
 * 1991 (RG 20950, 20987, 21038) covering all 973 modern ilce geometries.
 */

export interface CustomDistrictSpec {
  id: string;
  name: string;
  ilId: string;
  mpCount: number;
  ilceIds: string[];
}

export const ILCE_PROVINCE_OVERRIDES_1987: Record<string, string> = {
  "68-agacoren": "06",
  "68-sariyahsi": "06",
  "72-gercus": "47",
  "72-hasankeyf": "47",
  "73-cizre": "47",
  "73-silopi": "47",
  "73-i-dil": "47",
  "73-uludere": "30",
  "73-beytussebap": "30",
  "77-altinova": "41",
  "77-armutlu": "16",
  "78-eskipazar": "18",
  "78-ovacik": "18"
};

/**
 * In 1961 and 1965, Kaynarca (54-kaynarca) was still an ilçe of Kocaeli (41)
 * before being transferred to Sakarya (54) on 19 Feb 1966.
 */
export const ILCE_PROVINCE_OVERRIDES_1961_1965: Record<string, string> = {
  ...ILCE_PROVINCE_OVERRIDES_1987,
  "54-kaynarca": "41"
};

export const ILCE_PROVINCE_OVERRIDES_1991: Record<string, string> = {
  "77-altinova": "41",
  "77-armutlu": "16",
  "78-eskipazar": "18",
  "78-ovacik": "18"
};

function flattenMergeMap(raw: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(raw)) {
    let cur = raw[key];
    const seen = new Set<string>([key]);
    while (raw[cur] && !seen.has(cur) && seen.size < 16) {
      seen.add(cur);
      cur = raw[cur];
    }
    if (cur !== key) out[key] = cur;
  }
  return out;
}

/**
 * Post-2007 administrative splits (Law 5747 / 2008, Law 6360 / 2012, KHK 694 / 2017, Law 7148 / 2018)
 * applied as the common baseline layer for 2007 and earlier elections.
 */
export const ILCE_MERGES_BASE_2007: Record<string, string> = {
  "30-derecik": "30-semdinli",
  "08-kemalpasa": "08-hopa",
  "68-sultanhani": "68-merkez",
  "10-altieylul": "10-karesi",
  "20-merkezefendi": "20-pamukkale",
  "31-defne": "31-antakya",
  "31-arsuz": "31-i-skenderun",
  "31-payas": "31-dortyol",
  "45-sehzadeler": "45-yunusemre",
  "46-dulkadiroglu": "46-onikisubat",
  "48-seydikemer": "48-fethiye",
  "59-kapakli": "59-cerkezkoy",
  "59-ergene": "59-corlu",
  "63-haliliye": "63-eyyubiye",
  "63-karakopru": "63-eyyubiye",
  "65-tusba": "65-i-pekyolu",
  "67-kilimli": "67-merkez",
  "67-kozlu": "67-merkez",
  "01-cukurova": "01-seyhan",
  "01-saricam": "01-yuregir",
  "06-pursaklar": "06-kecioren",
  "07-aksu": "07-muratpasa",
  "07-dosemealti": "07-muratpasa",
  "07-kepez": "07-muratpasa",
  "07-konyaalti": "07-muratpasa",
  "21-baglar": "21-sur",
  "21-kayapinar": "21-sur",
  "21-yenisehir": "21-sur",
  "25-palandoken": "25-yakutiye",
  "25-aziziye": "25-yakutiye",
  "26-tepebasi": "26-odunpazari",
  "33-mezitli": "33-akdeniz",
  "33-toroslar": "33-akdeniz",
  "33-yenisehir": "33-akdeniz",
  "34-atasehir": "34-kadikoy",
  "34-cekmekoy": "34-umraniye",
  "34-sancaktepe": "34-umraniye",
  "34-sultangazi": "34-gaziosmanpasa",
  "34-arnavutkoy": "34-catalca",
  "34-basaksehir": "34-kucukcekmece",
  "34-beylikduzu": "34-buyukcekmece",
  "34-esenyurt": "34-buyukcekmece",
  "35-karabaglar": "35-konak",
  "35-bayrakli": "35-karsiyaka",
  "41-basiskele": "41-i-zmit",
  "41-kartepe": "41-i-zmit",
  "41-cayirova": "41-gebze",
  "41-darica": "41-gebze",
  "41-dilovasi": "41-gebze",
  "54-arifiye": "54-adapazari",
  "54-erenler": "54-adapazari",
  "54-serdivan": "54-adapazari",
  "55-atakum": "55-i-lkadim",
  "55-canik": "55-i-lkadim"
};

/** KHK 584 (3 Dec 1999, RG 23901): post-April 1999 districts merged for <=1999 archives */
export const LAW_584_1999_MERGES: Record<string, string> = {
  "41-derince": "41-i-zmit",
  "81-kaynasli": "81-merkez"
};

/** Law 4200 (24 Oct 1996, RG 22801): Osmaniye districts merged for <=1995 archives */
export const LAW_4200_1996_MERGES: Record<string, string> = {
  "80-hasanbeyli": "80-bahce",
  "80-sumbas": "80-kadirli",
  "80-toprakkale": "80-merkez"
};

/** KHK 550 (3 June 1995, RG 22305): Yalova & Kilis districts merged for <=1991 archives */
export const KHK_550_1995_MERGES: Record<string, string> = {
  "77-altinova": "41-karamursel",
  "77-armutlu": "16-gemlik",
  "77-ciftlikkoy": "77-merkez",
  "77-cinarcik": "77-merkez",
  "77-termal": "77-merkez",
  "79-elbeyli": "79-merkez",
  "79-musabeyli": "79-merkez",
  "79-polateli": "79-merkez"
};

/** Law 3949 (27 Dec 1993, RG 21803): 3 districts merged for <=1991 archives */
export const LAW_3949_1993_MERGES: Record<string, string> = {
  "34-esenler": "34-gungoren",
  "35-guzelbahce": "35-narlidere",
  "81-gumusova": "81-cumayeri"
};

/** Law 3806 (27 May 1992, RG 21247 muk.): 13 districts merged for <=1991 archives */
export const LAW_3806_1992_MERGES: Record<string, string> = {
  "34-avcilar": "34-kucukcekmece",
  "34-bagcilar": "34-bakirkoy",
  "34-bahcelievler": "34-bakirkoy",
  "34-gungoren": "34-bakirkoy",
  "34-maltepe": "34-kartal",
  "34-sultanbeyli": "34-kartal",
  "34-tuzla": "34-pendik",
  "35-balcova": "35-konak",
  "35-cigli": "35-karsiyaka",
  "35-gaziemir": "35-konak",
  "35-narlidere": "35-konak",
  "75-damal": "75-hanak",
  "76-karakoyunlu": "76-merkez"
};

/** Law 3647 (16 May 1990, RG 20522 muk.): 5 districts merged for <=1987 archives */
export const LAW_3647_1990_MERGES: Record<string, string> = {
  "25-koprukoy": "25-pasinler",
  "38-hacilar": "38-melikgazi",
  "72-hasankeyf": "72-gercus",
  "54-karapurcek": "54-akyazi",
  "56-tillo": "56-merkez"
};

/**
 * Law 3644 (9 May 1990, RG 20523): 128 districts present in 2023 GeoJSON
 * (130 statutory minus abolished Akkoy and already-merged 25-aziziye/Ilica).
 */
export const LAW_3644_1990_MERGES: Record<string, string> = {
  "02-sincik": "02-kahta",
  "02-tut": "02-besni",
  "03-cobanlar": "03-merkez",
  "03-evciler": "03-dazkiri",
  "03-hocalar": "03-sandikli",
  "03-kiziloren": "03-sandikli",
  "68-eskil": "68-merkez",
  "68-gulagac": "68-merkez",
  "05-hamamozu": "05-gumushacikoy",
  "06-akyurt": "06-cubuk",
  "06-etimesgut": "06-yenimahalle",
  "06-evren": "06-sereflikochisar",
  "07-i-bradi": "07-akseki",
  "07-kemer": "07-muratpasa",
  "09-karpuzlu": "09-cine",
  "09-kosk": "09-efeler",
  "09-didim": "09-soke",
  "10-gomec": "10-burhaniye",
  "11-i-nhisar": "11-sogut",
  "12-yedisu": "12-kigi",
  "81-cilimli": "81-merkez",
  "14-dortdivan": "14-gerede",
  "14-yenicaga": "14-gerede",
  "15-altinyayla": "15-golhisar",
  "15-cavdir": "15-golhisar",
  "15-celtikci": "15-bucak",
  "16-gursu": "16-osmangazi",
  "16-kestel": "16-osmangazi",
  "18-bayramoren": "18-kursunlu",
  "18-korgun": "18-merkez",
  "19-dodurga": "19-osmancik",
  "19-lacin": "19-merkez",
  "19-oguzlar": "19-i-skilip",
  "20-baklan": "20-cal",
  "20-beyagac": "20-kale",
  "20-bozkurt": "20-cardak",
  "21-kocakoy": "21-sur",
  "22-suloglu": "22-merkez",
  "23-alacakaya": "23-maden",
  "24-otlukbeli": "24-cayirli",
  "26-gunyuzu": "26-sivrihisar",
  "26-han": "26-cifteler",
  "26-mihalgazi": "26-saricakaya",
  "27-karkamis": "27-nizip",
  "27-nurdagi": "27-i-slahiye",
  "28-camoluk": "28-alucra",
  "28-canakci": "28-gorele",
  "28-dogankent": "28-tirebolu",
  "28-guce": "28-tirebolu",
  "29-kurtun": "29-torul",
  "31-belen": "31-i-skenderun",
  "31-kumlu": "31-reyhanli",
  "32-gonen": "32-merkez",
  "32-yenisarbademli": "32-sarkikaraagac",
  "33-camliyayla": "33-tarsus",
  "34-bayrampasa": "34-eyupsultan",
  "46-ekinozu": "46-elbistan",
  "46-nurhak": "46-elbistan",
  "70-basyayla": "70-ermenek",
  "70-sariveliler": "70-ermenek",
  "37-agli": "37-kure",
  "37-doganyurt": "37-i-nebolu",
  "37-hanonu": "37-taskopru",
  "37-seydiler": "37-devrekani",
  "38-ozvatan": "38-felahiye",
  "71-bahsili": "71-merkez",
  "71-baliseyh": "71-merkez",
  "71-celebi": "71-keskin",
  "71-karakecili": "06-bala",
  "71-yahsihan": "71-merkez",
  "40-akcakent": "40-cicekdagi",
  "40-boztepe": "40-merkez",
  "42-ahirli": "42-bozkir",
  "42-celtik": "42-yunak",
  "42-derbent": "42-meram",
  "42-emirgazi": "42-eregli",
  "42-guneysinir": "42-cumra",
  "42-halkapinar": "42-eregli",
  "42-tuzlukcu": "42-aksehir",
  "42-yalihuyuk": "42-bozkir",
  "43-cavdarhisar": "43-emet",
  "43-pazarlar": "43-simav",
  "44-doganyol": "44-puturge",
  "44-kale": "44-battalgazi",
  "44-kuluncak": "44-hekimhan",
  "44-yazihan": "44-battalgazi",
  "45-koprubasi": "45-gordes",
  "47-yesilli": "47-artuklu",
  "48-kavaklidere": "48-yatagan",
  "49-korkut": "49-haskoy",
  "51-altunhisar": "51-bor",
  "51-ciftlik": "51-bor",
  "52-camas": "52-fatsa",
  "52-catalpinar": "52-fatsa",
  "52-caybasi": "52-unye",
  "52-i-kizce": "52-unye",
  "52-kabaduz": "52-altinordu",
  "52-kabatas": "52-aybasti",
  "53-derepazari": "53-merkez",
  "53-hemsin": "53-pazar",
  "53-i-yidere": "53-merkez",
  "54-ferizli": "54-karasu",
  "54-sogutlu": "54-adapazari",
  "55-ayvacik": "55-carsamba",
  "55-yakakent": "55-alacam",
  "73-guclukonak": "56-eruh",
  "57-dikmen": "57-gerze",
  "57-sarayduzu": "57-boyabat",
  "58-akincilar": "58-susehri",
  "58-altinyayla": "58-sarkisla",
  "58-dogansar": "58-hafik",
  "58-golova": "58-susehri",
  "58-ulas": "58-merkez",
  "60-basciftlik": "60-niksar",
  "60-sulusaray": "60-artova",
  "61-carsibasi": "61-vakfikebir",
  "61-dernekpazari": "61-of",
  "61-duzkoy": "61-akcaabat",
  "61-hayrat": "61-of",
  "61-koprubasi": "61-surmene",
  "65-edremit": "65-i-pekyolu",
  "65-saray": "65-ozalp",
  "66-aydincik": "66-cekerek",
  "66-candir": "66-cayiralan",
  "66-kadisehri": "66-cekerek",
  "66-saraykent": "66-akdagmadeni",
  "66-yenifakili": "66-bogazliyan",
  "67-gokcebey": "67-devrek"
};

/** Law 3578 (15 June 1989, RG 20202): 5 districts merged for <=1987 archives */
export const LAW_3578_1989_MERGES: Record<string, string> = {
  "68-agacoren": "06-sereflikochisar",
  "68-guzelyurt": "68-merkez",
  "68-sariyahsi": "06-sereflikochisar",
  "25-pazaryolu": "25-i-spir",
  "70-kazimkarabekir": "70-merkez"
};

/**
 * Law 3508 (Dec 1988, Kayseri) and Laws 3391/3398/3399 (June 1987, Bursa/Gaziantep/Konya)
 * deferred from the 29 Nov 1987 general election by TBMM XVIII. Donem intibak statute.
 */
export const LAW_METRO_1987_1988_MERGES: Record<string, string> = {
  "38-kocasinan": "38-melikgazi",
  "16-nilufer": "16-osmangazi",
  "16-yildirim": "16-osmangazi",
  "27-sehitkamil": "27-sahinbey",
  "42-karatay": "42-meram",
  "42-selcuklu": "42-meram"
};

/**
 * Law 3392 (19 June 1987, RG 19507): 103 districts deferred from the 29 Nov 1987
 * general election per Gecici Madde 3 (102 net merges since 35-konak replaced Izmir Merkez).
 */
export const LAW_3392_1987_MERGES: Record<string, string> = {
  "01-aladag": "01-karaisali",
  "01-i-mamoglu": "01-kozan",
  "03-basmakci": "03-dazkiri",
  "03-bayat": "03-emirdag",
  "03-i-scehisar": "03-merkez",
  "06-kahramankazan": "06-yenimahalle",
  "07-demre": "07-kas",
  "08-murgul": "08-borcka",
  "09-buharkent": "09-kuyucak",
  "09-i-ncirliova": "09-efeler",
  "10-marmara": "10-erdek",
  "11-yenipazar": "11-golpazari",
  "12-adakli": "12-kigi",
  "12-yayladere": "12-kigi",
  "13-guroymak": "13-tatvan",
  "81-cumayeri": "81-merkez",
  "81-golyaka": "81-merkez",
  "15-karamanli": "15-tefenni",
  "15-kemer": "15-merkez",
  "16-buyukorhan": "16-orhaneli",
  "16-harmancik": "16-orhaneli",
  "18-atkaracalar": "18-kursunlu",
  "18-kizilirmak": "18-merkez",
  "19-bogazkale": "19-sungurlu",
  "19-ugurludag": "19-i-skilip",
  "20-babadag": "20-saraykoy",
  "20-bekilli": "20-cal",
  "20-honaz": "20-pamukkale",
  "20-serinhisar": "20-acipayam",
  "21-egil": "21-sur",
  "23-aricak": "23-palu",
  "23-kovancilar": "23-palu",
  "24-uzumlu": "24-merkez",
  "25-karacoban": "25-hinis",
  "25-uzundere": "25-tortum",
  "26-alpu": "26-odunpazari",
  "26-beylikova": "26-mihaliccik",
  "26-i-nonu": "26-odunpazari",
  "28-piraziz": "28-bulancak",
  "28-yaglidere": "28-espiye",
  "69-aydintepe": "69-merkez",
  "69-demirozu": "69-merkez",
  "29-kose": "29-kelkit",
  "31-erzin": "31-dortyol",
  "32-aksu": "32-egirdir",
  "33-aydincik": "33-gulnar",
  "33-bozyazi": "33-anamur",
  "34-buyukcekmece": "34-catalca",
  "34-kagithane": "34-sisli",
  "34-kucukcekmece": "34-bakirkoy",
  "34-pendik": "34-kartal",
  "34-umraniye": "34-uskudar",
  "35-beydag": "35-odemis",
  "35-buca": "35-konak",
  "35-menderes": "35-konak",
  "46-caglayancerit": "46-pazarcik",
  "36-akyaka": "36-arpacay",
  "37-i-hsangazi": "37-merkez",
  "37-pinarbasi": "37-azdavay",
  "37-senpazar": "37-cide",
  "38-akkisla": "38-bunyan",
  "38-talas": "38-melikgazi",
  "40-akpinar": "40-kaman",
  "41-korfez": "41-i-zmit",
  "42-akoren": "42-cumra",
  "42-altinekin": "42-cihanbeyli",
  "70-ayranci": "42-eregli",
  "42-derebucak": "42-beysehir",
  "42-huyuk": "42-beysehir",
  "42-taskent": "42-hadim",
  "43-aslanapa": "43-merkez",
  "43-dumlupinar": "43-altintas",
  "43-hisarcik": "43-emet",
  "43-saphane": "43-gediz",
  "44-battalgazi": "44-yesilyurt",
  "45-ahmetli": "45-turgutlu",
  "45-golmarmara": "45-akhisar",
  "47-dargecit": "47-midyat",
  "48-ortaca": "48-koycegiz",
  "49-haskoy": "49-merkez",
  "50-acigol": "50-merkez",
  "52-gulyali": "52-altinordu",
  "52-gurgentepe": "52-golkoy",
  "53-guneysu": "53-merkez",
  "54-kocaali": "54-karasu",
  "54-pamukova": "54-geyve",
  "54-tarakli": "54-geyve",
  "55-19-mayis": "55-bafra",
  "55-asarcik": "55-kavak",
  "55-salipazari": "55-carsamba",
  "55-tekkekoy": "55-i-lkadim",
  "59-marmaraereglisi": "59-corlu",
  "60-pazar": "60-merkez",
  "60-yesilyurt": "60-artova",
  "61-besikduzu": "61-vakfikebir",
  "61-salpazari": "61-vakfikebir",
  "63-harran": "63-akcakale",
  "65-bahcesaray": "65-gevas",
  "65-caldiran": "65-muradiye",
  "67-alapli": "67-eregli",
  "74-amasra": "74-merkez",
  "78-yenice": "78-merkez"
};

/** 1999 General Election (18 Apr 1999): 56 merges -> 917 surviving ilceler */
export const ILCE_MERGES_1999: Record<string, string> = flattenMergeMap({
  ...ILCE_MERGES_BASE_2007,
  ...LAW_584_1999_MERGES
});

/** 1995 General Election (24 Dec 1995): 59 merges -> 914 surviving ilceler */
export const ILCE_MERGES_1995: Record<string, string> = flattenMergeMap({
  ...ILCE_MERGES_1999,
  ...LAW_4200_1996_MERGES
});

/** 1994 Local Election (27 Mar 1994): pre-KHK 550 (76 provs -> 906 surviving ilceler) */
export const ILCE_MERGES_1994: Record<string, string> = flattenMergeMap({
  ...ILCE_MERGES_1995,
  ...KHK_550_1995_MERGES
});

export const ILCE_PROVINCE_OVERRIDES_1994: Record<string, string> = {
  "77-altinova": "41",
  "77-armutlu": "16",
  "78-eskipazar": "18",
  "78-ovacik": "18"
};

const raw1991Merges: Record<string, string> = {
  ...ILCE_MERGES_1995,
  ...KHK_550_1995_MERGES,
  ...LAW_3949_1993_MERGES,
  ...LAW_3806_1992_MERGES,
  // Preserve 34-9 circle integrity (CUSTOM_DISTRICTS_1991 places 34-bagcilar & 34-bahcelievler in 34-9, separate from 34-bakirkoy in 34-8)
  "34-bagcilar": "34-bahcelievler"
};
delete raw1991Merges["34-bahcelievler"];

/** 1991 General Election (20 Oct 1991): 82 merges -> 891 surviving ilceler */
export const ILCE_MERGES_1991: Record<string, string> = flattenMergeMap(raw1991Merges);

/** 1989 Local Election (26 Mar 1989): post-Law 3392 & 1987-88 metro splits, pre-June 1989 Law 3578 */
export const ILCE_MERGES_1989: Record<string, string> = flattenMergeMap({
  ...ILCE_MERGES_BASE_2007,
  ...LAW_584_1999_MERGES,
  ...LAW_4200_1996_MERGES,
  ...KHK_550_1995_MERGES,
  ...LAW_3949_1993_MERGES,
  ...LAW_3806_1992_MERGES,
  ...LAW_3647_1990_MERGES,
  ...LAW_3644_1990_MERGES,
  ...LAW_3578_1989_MERGES,
});

const rawPre1987Base: Record<string, string> = {
  ...ILCE_MERGES_BASE_2007,
  ...LAW_584_1999_MERGES,
  ...LAW_4200_1996_MERGES,
  ...KHK_550_1995_MERGES,
  ...LAW_3949_1993_MERGES,
  ...LAW_3806_1992_MERGES,
  ...LAW_3647_1990_MERGES,
  ...LAW_3644_1990_MERGES,
  ...LAW_3578_1989_MERGES,
  ...LAW_METRO_1987_1988_MERGES,
  ...LAW_3392_1987_MERGES
};

const raw1987Merges: Record<string, string> = {
  ...rawPre1987Base,
  // Preserve 1987 circle integrity: 34-7 vs 34-8 (CUSTOM_DISTRICTS_1987)
  "34-avcilar": "34-bakirkoy",
  "34-bagcilar": "34-kucukcekmece",
  "34-bahcelievler": "34-kucukcekmece",
  "34-basaksehir": "34-kucukcekmece",
  "34-esenler": "34-kucukcekmece",
  "34-gungoren": "34-kucukcekmece",
  // Preserve 1987 circle integrity: 35-1 vs 35-2 vs 35-4 (CUSTOM_DISTRICTS_1987)
  "35-karabaglar": "35-menderes",
  "35-gaziemir": "35-menderes",
  "35-guzelbahce": "35-urla"
};
delete raw1987Merges["34-kucukcekmece"];
delete raw1987Merges["35-menderes"];

/** 1987 General Election (29 Nov 1987): 327 merges -> 646 surviving ilceler */
export const ILCE_MERGES_1987: Record<string, string> = flattenMergeMap(raw1987Merges);

/**
 * In 1961-1983, TÜİK / DİE recorded Malatya Merkez (44-battalgazi) and Yeşilyurt (44-yesilyurt)
 * as two distinct ilçeler; keep 44-battalgazi and 44-yesilyurt separate before 1987.
 */
const rawPre1987WithBattalgazi: Record<string, string> = {
  ...rawPre1987Base
};
delete rawPre1987WithBattalgazi["44-battalgazi"];

/** Pre-Law 3392 merges without 1987 multi-circle split exceptions (328 merges -> 645 ilceler, for 1961-1983) */
export const ILCE_MERGES_PRE_1987: Record<string, string> = flattenMergeMap(rawPre1987WithBattalgazi);

/** Law 3306 (5 June 1986): Yuregir separated from Adana Merkez (Seyhan) */
export const LAW_3306_1986_MERGES: Record<string, string> = {
  "01-yuregir": "01-seyhan"
};

/** Law 2963 (29 Nov 1983, enacted 23 days after 6 Nov 1983 election; Sincan kept as Ankara Merkez rural ilçe) */
export const LAW_2963_1983_MERGES: Record<string, string> = {
  "06-kecioren": "06-altindag",
  "06-mamak": "06-cankaya",
  "06-golbasi": "06-cankaya",
  "80-duzici": "80-bahce",
  "48-dalaman": "48-koycegiz"
};

/** Law 2585 (14 Jan 1982): Ceylanpinar & Aliaga */
export const LAW_2585_1982_MERGES: Record<string, string> = {
  "63-ceylanpinar": "63-viransehir",
  "35-aliaga": "35-menemen"
};

/** Law 1062 (3 July 1968): Abana separated back from Bozkurt */
export const LAW_1062_1968_MERGES: Record<string, string> = {
  "37-abana": "37-bozkurt"
};

/** Law 308 (27 Aug 1963): Gaziosmanpasa created from Eyup */
export const LAW_308_1963_MERGES: Record<string, string> = {
  "34-gaziosmanpasa": "34-eyupsultan"
};

const raw1983Merges: Record<string, string> = {
  ...rawPre1987WithBattalgazi,
  ...LAW_3306_1986_MERGES,
  ...LAW_2963_1983_MERGES,
  "06-etimesgut": "06-sincan",
  "06-kahramankazan": "06-sincan"
};

/** 1983 General Election (6 Nov 1983): 334 merges -> 639 surviving ilceler */
export const ILCE_MERGES_1983: Record<string, string> = flattenMergeMap(raw1983Merges);

const raw1969to1977Merges: Record<string, string> = {
  ...raw1983Merges,
  ...LAW_2585_1982_MERGES
};

/** 1969, 1973, 1977 General Elections: 336 merges -> 637 surviving ilceler */
export const ILCE_MERGES_1969_1977: Record<string, string> = flattenMergeMap(raw1969to1977Merges);

const raw1965Merges: Record<string, string> = {
  ...raw1969to1977Merges,
  ...LAW_1062_1968_MERGES
};

/** 1965 General Election: 337 merges -> 636 surviving ilceler */
export const ILCE_MERGES_1965: Record<string, string> = flattenMergeMap(raw1965Merges);

/** 1961 General Election: 338 merges -> 635 surviving ilceler */
export const ILCE_MERGES_1961: Record<string, string> = flattenMergeMap({
  ...raw1965Merges,
  ...LAW_308_1963_MERGES
});

/** Single-province district collapses for 1961-1977 (all 67 provinces act as 1 electoral circle) */
export const DISTRICT_MERGES_67_PROV: Record<string, string> = {
  "06-2": "06-1",
  "06-3": "06-1",
  "16-2": "16-1",
  "34-2": "34-1",
  "34-3": "34-1",
  "35-2": "35-1"
};

export const DISTRICT_RENAMES_67_PROV: Record<string, { id: string; name: string }> = {
  "06-1": { id: "06", name: "Ankara" },
  "16-1": { id: "16", name: "Bursa" },
  "34-1": { id: "34", name: "İstanbul" },
  "35-1": { id: "35", name: "İzmir" }
};

/** 1954: 64 provinces (Adıyaman->Malatya, Sakarya->Kocaeli, Nevşehir->Niğde) */
export const DISTRICT_MERGES_64_PROV: Record<string, string> = {
  ...DISTRICT_MERGES_67_PROV,
  "02-1": "44-1",
  "54-1": "41-1",
  "50-1": "51-1",
};

/** 1950: 63 provinces (1954 merges + Uşak->Kütahya) */
export const DISTRICT_MERGES_63_PROV: Record<string, string> = {
  ...DISTRICT_MERGES_64_PROV,
  "64-1": "43-1",
};

const METRO_MERKEZ_HISTORICAL_NAMES: Record<string, string> = {
  "07-muratpasa": "Antalya Merkez",
  "09-efeler": "Aydın Merkez",
  "10-karesi": "Balıkesir Merkez",
  "20-pamukkale": "Denizli Merkez",
  "21-sur": "Diyarbakır Merkez",
  "25-yakutiye": "Erzurum Merkez",
  "26-odunpazari": "Eskişehir Merkez",
  "31-antakya": "Antakya (Merkez)",
  "33-akdeniz": "Mersin Merkez",
  "41-i-zmit": "İzmit (Merkez)",
  "45-yunusemre": "Manisa Merkez",
  "46-onikisubat": "Kahramanmaraş Merkez",
  "47-artuklu": "Mardin Merkez",
  "48-mentese": "Muğla Merkez",
  "52-altinordu": "Ordu Merkez",
  "54-adapazari": "Adapazarı (Merkez)",
  "55-i-lkadim": "Samsun Merkez",
  "59-suleymanpasa": "Tekirdağ Merkez",
  "61-ortahisar": "Trabzon Merkez",
  "63-eyyubiye": "Şanlıurfa Merkez",
  "65-i-pekyolu": "Van Merkez"
};

export const ILCE_RENAMES_1999: Record<string, string> = {
  ...METRO_MERKEZ_HISTORICAL_NAMES,
  "03-sinanpasa": "Sincanlı",
  "06-kahramankazan": "Kazan",
  "07-demre": "Kale",
  "34-eyupsultan": "Eyüp",
  "56-tillo": "Aydınlar",
  "81-merkez": "Düzce"
};

export const ILCE_RENAMES_1995: Record<string, string> = {
  ...ILCE_RENAMES_1999,
  "09-didim": "Yenihisar",
  "80-merkez": "Osmaniye"
};

export const ILCE_RENAMES_1994: Record<string, string> = {
  ...ILCE_RENAMES_1995,
  "77-merkez": "Yalova",
  "78-merkez": "Karabük",
  "79-merkez": "Kilis"
};

export const ILCE_RENAMES_1991: Record<string, string> = {
  ...ILCE_RENAMES_1995,
  "34-bakirkoy": "Bakırköy (8. Bölge)",
  "34-bahcelievler": "Bakırköy (9. Bölge)",
  "75-merkez": "Ardahan",
  "76-merkez": "Iğdır",
  "77-merkez": "Yalova",
  "78-merkez": "Karabük",
  "79-merkez": "Kilis"
};

export const ILCE_RENAMES_1987: Record<string, string> = {
  ...ILCE_RENAMES_1991,
  "16-osmangazi": "Bursa Merkez",
  "27-sahinbey": "Gaziantep Merkez",
  "34-kucukcekmece": "Bakırköy (7. Bölge)",
  "35-konak": "İzmir Merkez (1. Bölge)",
  "35-menderes": "İzmir Merkez (2. Bölge)",
  "38-melikgazi": "Kayseri Merkez",
  "42-meram": "Konya Merkez",
  "44-yesilyurt": "Malatya Merkez (Yeşilyurt)",
  "68-merkez": "Aksaray",
  "69-merkez": "Bayburt",
  "70-merkez": "Karaman",
  "71-merkez": "Kırıkkale",
  "72-merkez": "Batman",
  "73-merkez": "Şırnak",
  "74-merkez": "Bartın"
};

const PRE_1987_BASE_RENAMES: Record<string, string> = {
  ...METRO_MERKEZ_HISTORICAL_NAMES,
  "01-seyhan": "Adana Merkez",
  "03-sinanpasa": "Sincanlı",
  "06-kahramankazan": "Kazan",
  "06-sincan": "Ankara Merkez",
  "07-demre": "Kale",
  "09-didim": "Yenihisar",
  "16-osmangazi": "Bursa Merkez",
  "27-sahinbey": "Gaziantep Merkez",
  "34-bakirkoy": "Bakırköy",
  "34-eyupsultan": "Eyüp",
  "35-konak": "İzmir Merkez",
  "38-melikgazi": "Kayseri Merkez",
  "42-meram": "Konya Merkez",
  "44-battalgazi": "Malatya Merkez",
  "44-yesilyurt": "Yeşilyurt",
  "56-tillo": "Aydınlar",
  "63-eyyubiye": "Urfa Merkez",
  "68-merkez": "Aksaray",
  "69-merkez": "Bayburt",
  "70-merkez": "Karaman",
  "71-merkez": "Kırıkkale",
  "72-merkez": "Batman",
  "73-merkez": "Şırnak",
  "74-merkez": "Bartın",
  "75-merkez": "Ardahan",
  "76-merkez": "Iğdır",
  "77-merkez": "Yalova",
  "78-merkez": "Karabük",
  "79-merkez": "Kilis",
  "80-merkez": "Osmaniye",
  "81-merkez": "Düzce"
};

/** 1983 General Election historical ilce names */
export const ILCE_RENAMES_1983: Record<string, string> = PRE_1987_BASE_RENAMES;

/** 1973 & 1977 General Elections historical ilce names */
export const ILCE_RENAMES_1973_1977: Record<string, string> = PRE_1987_BASE_RENAMES;

/** 1961, 1965 & 1969 General Elections historical ilce names (pre-1973 Maras & pre-1970 Imroz renames) */
export const ILCE_RENAMES_1961_1969: Record<string, string> = {
  ...PRE_1987_BASE_RENAMES,
  "17-gokceada": "İmroz",
  "46-onikisubat": "Maraş Merkez"
};

/** Avoid "Merkez" name collisions when 02->44, 50->51, 54->41, and 64->43 are merged */
export const ILCE_RENAMES_1954: Record<string, string> = {
  ...ILCE_RENAMES_1961_1969,
  "02-merkez": "Adıyaman",
  "50-merkez": "Nevşehir",
  "54-adapazari": "Adapazarı",
};

export const ILCE_RENAMES_1950: Record<string, string> = {
  ...ILCE_RENAMES_1954,
  "64-merkez": "Uşak",
};


export const CUSTOM_DISTRICTS_1987: CustomDistrictSpec[] = [
  {
    "id": "01-1",
    "name": "Adana 1. Bölge",
    "ilId": "01",
    "mpCount": 6,
    "ilceIds": [
      "01-ceyhan",
      "01-feke",
      "01-i-mamoglu",
      "01-kozan",
      "01-saimbeyli",
      "01-tufanbeyli",
      "01-yumurtalik",
      "80-bahce",
      "80-duzici",
      "80-hasanbeyli",
      "80-kadirli",
      "80-merkez",
      "80-sumbas",
      "80-toprakkale"
    ]
  },
  {
    "id": "01-2",
    "name": "Adana 2. Bölge",
    "ilId": "01",
    "mpCount": 5,
    "ilceIds": [
      "01-aladag",
      "01-cukurova",
      "01-karaisali",
      "01-seyhan"
    ]
  },
  {
    "id": "01-3",
    "name": "Adana 3. Bölge",
    "ilId": "01",
    "mpCount": 3,
    "ilceIds": [
      "01-karatas",
      "01-pozanti",
      "01-saricam",
      "01-yuregir"
    ]
  },
  {
    "id": "02",
    "name": "Adıyaman",
    "ilId": "02",
    "mpCount": 4,
    "ilceIds": [
      "02-besni",
      "02-celikhan",
      "02-gerger",
      "02-golbasi",
      "02-kahta",
      "02-merkez",
      "02-samsat",
      "02-sincik",
      "02-tut"
    ]
  },
  {
    "id": "03",
    "name": "Afyonkarahisar",
    "ilId": "03",
    "mpCount": 6,
    "ilceIds": [
      "03-basmakci",
      "03-bayat",
      "03-bolvadin",
      "03-cay",
      "03-cobanlar",
      "03-dazkiri",
      "03-dinar",
      "03-emirdag",
      "03-evciler",
      "03-hocalar",
      "03-i-hsaniye",
      "03-i-scehisar",
      "03-kiziloren",
      "03-merkez",
      "03-sandikli",
      "03-sinanpasa",
      "03-suhut",
      "03-sultandagi"
    ]
  },
  {
    "id": "04",
    "name": "Ağrı",
    "ilId": "04",
    "mpCount": 4,
    "ilceIds": [
      "04-diyadin",
      "04-dogubayazit",
      "04-eleskirt",
      "04-hamur",
      "04-merkez",
      "04-patnos",
      "04-taslicay",
      "04-tutak"
    ]
  },
  {
    "id": "05",
    "name": "Amasya",
    "ilId": "05",
    "mpCount": 4,
    "ilceIds": [
      "05-goynucek",
      "05-gumushacikoy",
      "05-hamamozu",
      "05-merkez",
      "05-merzifon",
      "05-suluova",
      "05-tasova"
    ]
  },
  {
    "id": "06-1",
    "name": "Ankara 1. Bölge",
    "ilId": "06",
    "mpCount": 6,
    "ilceIds": [
      "06-bala",
      "06-cankaya",
      "06-evren",
      "06-sereflikochisar",
      "68-agacoren",
      "68-sariyahsi",
      "71-karakecili"
    ]
  },
  {
    "id": "06-2",
    "name": "Ankara 2. Bölge",
    "ilId": "06",
    "mpCount": 6,
    "ilceIds": [
      "06-altindag",
      "06-kalecik",
      "71-bahsili",
      "71-baliseyh",
      "71-delice",
      "71-merkez",
      "71-sulakyurt",
      "71-yahsihan"
    ]
  },
  {
    "id": "06-3",
    "name": "Ankara 3. Bölge",
    "ilId": "06",
    "mpCount": 6,
    "ilceIds": [
      "06-ayas",
      "06-beypazari",
      "06-camlidere",
      "06-etimesgut",
      "06-gudul",
      "06-haymana",
      "06-kahramankazan",
      "06-kizilcahamam",
      "06-nallihan",
      "06-polatli",
      "06-sincan",
      "06-yenimahalle"
    ]
  },
  {
    "id": "06-4",
    "name": "Ankara 4. Bölge",
    "ilId": "06",
    "mpCount": 5,
    "ilceIds": [
      "06-akyurt",
      "06-cubuk",
      "06-elmadag",
      "06-golbasi",
      "06-kecioren",
      "06-pursaklar",
      "71-celebi",
      "71-keskin"
    ]
  },
  {
    "id": "06-5",
    "name": "Ankara 5. Bölge",
    "ilId": "06",
    "mpCount": 3,
    "ilceIds": [
      "06-mamak"
    ]
  },
  {
    "id": "07-1",
    "name": "Antalya 1. Bölge",
    "ilId": "07",
    "mpCount": 5,
    "ilceIds": [
      "07-aksu",
      "07-demre",
      "07-dosemealti",
      "07-elmali",
      "07-finike",
      "07-kas",
      "07-kemer",
      "07-kepez",
      "07-konyaalti",
      "07-korkuteli",
      "07-kumluca",
      "07-muratpasa"
    ]
  },
  {
    "id": "07-2",
    "name": "Antalya 2. Bölge",
    "ilId": "07",
    "mpCount": 3,
    "ilceIds": [
      "07-akseki",
      "07-alanya",
      "07-gazipasa",
      "07-gundogmus",
      "07-i-bradi",
      "07-manavgat",
      "07-serik"
    ]
  },
  {
    "id": "08",
    "name": "Artvin",
    "ilId": "08",
    "mpCount": 3,
    "ilceIds": [
      "08-ardanuc",
      "08-arhavi",
      "08-borcka",
      "08-hopa",
      "08-kemalpasa",
      "08-merkez",
      "08-murgul",
      "08-savsat",
      "08-yusufeli"
    ]
  },
  {
    "id": "09-1",
    "name": "Aydın 1. Bölge",
    "ilId": "09",
    "mpCount": 4,
    "ilceIds": [
      "09-didim",
      "09-efeler",
      "09-germencik",
      "09-i-ncirliova",
      "09-kocarli",
      "09-kosk",
      "09-kusadasi",
      "09-soke"
    ]
  },
  {
    "id": "09-2",
    "name": "Aydın 2. Bölge",
    "ilId": "09",
    "mpCount": 3,
    "ilceIds": [
      "09-bozdogan",
      "09-buharkent",
      "09-cine",
      "09-karacasu",
      "09-karpuzlu",
      "09-kuyucak",
      "09-nazilli",
      "09-sultanhisar",
      "09-yenipazar"
    ]
  },
  {
    "id": "10-1",
    "name": "Balıkesir 1. Bölge",
    "ilId": "10",
    "mpCount": 5,
    "ilceIds": [
      "10-altieylul",
      "10-ayvalik",
      "10-balya",
      "10-bigadic",
      "10-burhaniye",
      "10-edremit",
      "10-gomec",
      "10-havran",
      "10-i-vrindi",
      "10-karesi",
      "10-savastepe",
      "10-sindirgi"
    ]
  },
  {
    "id": "10-2",
    "name": "Balıkesir 2. Bölge",
    "ilId": "10",
    "mpCount": 3,
    "ilceIds": [
      "10-bandirma",
      "10-dursunbey",
      "10-erdek",
      "10-gonen",
      "10-kepsut",
      "10-manyas",
      "10-marmara",
      "10-susurluk"
    ]
  },
  {
    "id": "11",
    "name": "Bilecik",
    "ilId": "11",
    "mpCount": 2,
    "ilceIds": [
      "11-bozuyuk",
      "11-golpazari",
      "11-i-nhisar",
      "11-merkez",
      "11-osmaneli",
      "11-pazaryeri",
      "11-sogut",
      "11-yenipazar"
    ]
  },
  {
    "id": "12",
    "name": "Bingöl",
    "ilId": "12",
    "mpCount": 3,
    "ilceIds": [
      "12-adakli",
      "12-genc",
      "12-karliova",
      "12-kigi",
      "12-merkez",
      "12-solhan",
      "12-yayladere",
      "12-yedisu"
    ]
  },
  {
    "id": "13",
    "name": "Bitlis",
    "ilId": "13",
    "mpCount": 3,
    "ilceIds": [
      "13-adilcevaz",
      "13-ahlat",
      "13-guroymak",
      "13-hizan",
      "13-merkez",
      "13-mutki",
      "13-tatvan"
    ]
  },
  {
    "id": "14",
    "name": "Bolu",
    "ilId": "14",
    "mpCount": 5,
    "ilceIds": [
      "14-dortdivan",
      "14-gerede",
      "14-goynuk",
      "14-kibriscik",
      "14-mengen",
      "14-merkez",
      "14-mudurnu",
      "14-seben",
      "14-yenicaga",
      "81-akcakoca",
      "81-cilimli",
      "81-cumayeri",
      "81-golyaka",
      "81-gumusova",
      "81-kaynasli",
      "81-merkez",
      "81-yigilca"
    ]
  },
  {
    "id": "15",
    "name": "Burdur",
    "ilId": "15",
    "mpCount": 3,
    "ilceIds": [
      "15-aglasun",
      "15-altinyayla",
      "15-bucak",
      "15-cavdir",
      "15-celtikci",
      "15-golhisar",
      "15-karamanli",
      "15-kemer",
      "15-merkez",
      "15-tefenni",
      "15-yesilova"
    ]
  },
  {
    "id": "16-1",
    "name": "Bursa 1. Bölge",
    "ilId": "16",
    "mpCount": 6,
    "ilceIds": [
      "16-gursu",
      "16-kestel",
      "16-nilufer",
      "16-osmangazi",
      "16-yildirim"
    ]
  },
  {
    "id": "16-2",
    "name": "Bursa 2. Bölge",
    "ilId": "16",
    "mpCount": 5,
    "ilceIds": [
      "16-buyukorhan",
      "16-gemlik",
      "16-harmancik",
      "16-i-negol",
      "16-i-znik",
      "16-karacabey",
      "16-keles",
      "16-mudanya",
      "16-mustafakemalpasa",
      "16-orhaneli",
      "16-orhangazi",
      "16-yenisehir",
      "77-armutlu"
    ]
  },
  {
    "id": "17",
    "name": "Çanakkale",
    "ilId": "17",
    "mpCount": 4,
    "ilceIds": [
      "17-ayvacik",
      "17-bayramic",
      "17-biga",
      "17-bozcaada",
      "17-can",
      "17-eceabat",
      "17-ezine",
      "17-gelibolu",
      "17-gokceada",
      "17-lapseki",
      "17-merkez",
      "17-yenice"
    ]
  },
  {
    "id": "18",
    "name": "Çankırı",
    "ilId": "18",
    "mpCount": 3,
    "ilceIds": [
      "18-atkaracalar",
      "18-bayramoren",
      "18-cerkes",
      "18-eldivan",
      "18-ilgaz",
      "18-kizilirmak",
      "18-korgun",
      "18-kursunlu",
      "18-merkez",
      "18-orta",
      "18-sabanozu",
      "18-yaprakli",
      "78-eskipazar",
      "78-ovacik"
    ]
  },
  {
    "id": "19",
    "name": "Çorum",
    "ilId": "19",
    "mpCount": 6,
    "ilceIds": [
      "19-alaca",
      "19-bayat",
      "19-bogazkale",
      "19-dodurga",
      "19-i-skilip",
      "19-kargi",
      "19-lacin",
      "19-mecitozu",
      "19-merkez",
      "19-oguzlar",
      "19-ortakoy",
      "19-osmancik",
      "19-sungurlu",
      "19-ugurludag"
    ]
  },
  {
    "id": "20",
    "name": "Denizli",
    "ilId": "20",
    "mpCount": 6,
    "ilceIds": [
      "20-acipayam",
      "20-babadag",
      "20-baklan",
      "20-bekilli",
      "20-beyagac",
      "20-bozkurt",
      "20-buldan",
      "20-cal",
      "20-cameli",
      "20-cardak",
      "20-civril",
      "20-guney",
      "20-honaz",
      "20-kale",
      "20-merkezefendi",
      "20-pamukkale",
      "20-saraykoy",
      "20-serinhisar",
      "20-tavas"
    ]
  },
  {
    "id": "21-1",
    "name": "Diyarbakır 1. Bölge",
    "ilId": "21",
    "mpCount": 5,
    "ilceIds": [
      "21-baglar",
      "21-cermik",
      "21-cinar",
      "21-cungus",
      "21-egil",
      "21-ergani",
      "21-kayapinar",
      "21-kocakoy",
      "21-sur",
      "21-yenisehir"
    ]
  },
  {
    "id": "21-2",
    "name": "Diyarbakır 2. Bölge",
    "ilId": "21",
    "mpCount": 3,
    "ilceIds": [
      "21-bismil",
      "21-dicle",
      "21-hani",
      "21-hazro",
      "21-kulp",
      "21-lice",
      "21-silvan"
    ]
  },
  {
    "id": "22",
    "name": "Edirne",
    "ilId": "22",
    "mpCount": 4,
    "ilceIds": [
      "22-enez",
      "22-havsa",
      "22-i-psala",
      "22-kesan",
      "22-lalapasa",
      "22-meric",
      "22-merkez",
      "22-suloglu",
      "22-uzunkopru"
    ]
  },
  {
    "id": "23",
    "name": "Elazığ",
    "ilId": "23",
    "mpCount": 5,
    "ilceIds": [
      "23-agin",
      "23-alacakaya",
      "23-aricak",
      "23-baskil",
      "23-karakocan",
      "23-keban",
      "23-kovancilar",
      "23-maden",
      "23-merkez",
      "23-palu",
      "23-sivrice"
    ]
  },
  {
    "id": "24",
    "name": "Erzincan",
    "ilId": "24",
    "mpCount": 3,
    "ilceIds": [
      "24-cayirli",
      "24-i-lic",
      "24-kemah",
      "24-kemaliye",
      "24-merkez",
      "24-otlukbeli",
      "24-refahiye",
      "24-tercan",
      "24-uzumlu"
    ]
  },
  {
    "id": "25-1",
    "name": "Erzurum 1. Bölge",
    "ilId": "25",
    "mpCount": 4,
    "ilceIds": [
      "25-askale",
      "25-aziziye",
      "25-cat",
      "25-i-spir",
      "25-palandoken",
      "25-pazaryolu",
      "25-tortum",
      "25-uzundere",
      "25-yakutiye"
    ]
  },
  {
    "id": "25-2",
    "name": "Erzurum 2. Bölge",
    "ilId": "25",
    "mpCount": 3,
    "ilceIds": [
      "25-hinis",
      "25-horasan",
      "25-karacoban",
      "25-karayazi",
      "25-koprukoy",
      "25-narman",
      "25-oltu",
      "25-olur",
      "25-pasinler",
      "25-senkaya",
      "25-tekman"
    ]
  },
  {
    "id": "26",
    "name": "Eskişehir",
    "ilId": "26",
    "mpCount": 5,
    "ilceIds": [
      "26-alpu",
      "26-beylikova",
      "26-cifteler",
      "26-gunyuzu",
      "26-han",
      "26-i-nonu",
      "26-mahmudiye",
      "26-mihalgazi",
      "26-mihaliccik",
      "26-odunpazari",
      "26-saricakaya",
      "26-seyitgazi",
      "26-sivrihisar",
      "26-tepebasi"
    ]
  },
  {
    "id": "27-1",
    "name": "Gaziantep 1. Bölge",
    "ilId": "27",
    "mpCount": 5,
    "ilceIds": [
      "27-oguzeli",
      "27-sahinbey",
      "27-sehitkamil"
    ]
  },
  {
    "id": "27-2",
    "name": "Gaziantep 2. Bölge",
    "ilId": "27",
    "mpCount": 3,
    "ilceIds": [
      "27-araban",
      "27-i-slahiye",
      "27-karkamis",
      "27-nizip",
      "27-nurdagi",
      "27-yavuzeli",
      "79-elbeyli",
      "79-merkez",
      "79-musabeyli",
      "79-polateli"
    ]
  },
  {
    "id": "28",
    "name": "Giresun",
    "ilId": "28",
    "mpCount": 5,
    "ilceIds": [
      "28-alucra",
      "28-bulancak",
      "28-camoluk",
      "28-canakci",
      "28-dereli",
      "28-dogankent",
      "28-espiye",
      "28-eynesil",
      "28-gorele",
      "28-guce",
      "28-kesap",
      "28-merkez",
      "28-piraziz",
      "28-sebinkarahisar",
      "28-tirebolu",
      "28-yaglidere"
    ]
  },
  {
    "id": "29",
    "name": "Gümüşhane",
    "ilId": "29",
    "mpCount": 3,
    "ilceIds": [
      "29-kelkit",
      "29-kose",
      "29-kurtun",
      "29-merkez",
      "29-siran",
      "29-torul",
      "69-aydintepe",
      "69-demirozu",
      "69-merkez"
    ]
  },
  {
    "id": "30",
    "name": "Hakkari",
    "ilId": "30",
    "mpCount": 2,
    "ilceIds": [
      "30-cukurca",
      "30-derecik",
      "30-merkez",
      "30-semdinli",
      "30-yuksekova",
      "73-beytussebap",
      "73-uludere"
    ]
  },
  {
    "id": "31-1",
    "name": "Hatay 1. Bölge",
    "ilId": "31",
    "mpCount": 6,
    "ilceIds": [
      "31-antakya",
      "31-arsuz",
      "31-belen",
      "31-defne",
      "31-dortyol",
      "31-erzin",
      "31-hassa",
      "31-i-skenderun",
      "31-payas"
    ]
  },
  {
    "id": "31-2",
    "name": "Hatay 2. Bölge",
    "ilId": "31",
    "mpCount": 3,
    "ilceIds": [
      "31-altinozu",
      "31-kirikhan",
      "31-kumlu",
      "31-reyhanli",
      "31-samandag",
      "31-yayladagi"
    ]
  },
  {
    "id": "32",
    "name": "Isparta",
    "ilId": "32",
    "mpCount": 4,
    "ilceIds": [
      "32-aksu",
      "32-atabey",
      "32-egirdir",
      "32-gelendost",
      "32-gonen",
      "32-keciborlu",
      "32-merkez",
      "32-sarkikaraagac",
      "32-senirkent",
      "32-sutculer",
      "32-uluborlu",
      "32-yalvac",
      "32-yenisarbademli"
    ]
  },
  {
    "id": "33-1",
    "name": "Mersin 1. Bölge",
    "ilId": "33",
    "mpCount": 6,
    "ilceIds": [
      "33-akdeniz",
      "33-camliyayla",
      "33-mezitli",
      "33-tarsus",
      "33-toroslar",
      "33-yenisehir"
    ]
  },
  {
    "id": "33-2",
    "name": "Mersin 2. Bölge",
    "ilId": "33",
    "mpCount": 3,
    "ilceIds": [
      "33-anamur",
      "33-aydincik",
      "33-bozyazi",
      "33-erdemli",
      "33-gulnar",
      "33-mut",
      "33-silifke"
    ]
  },
  {
    "id": "34-1",
    "name": "İstanbul 1. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-atasehir",
      "34-besiktas",
      "34-kadikoy"
    ]
  },
  {
    "id": "34-2",
    "name": "İstanbul 2. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-beyoglu",
      "34-fatih"
    ]
  },
  {
    "id": "34-3",
    "name": "İstanbul 3. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-adalar",
      "34-kartal",
      "34-maltepe",
      "34-pendik",
      "34-sultanbeyli",
      "34-tuzla",
      "77-ciftlikkoy",
      "77-cinarcik",
      "77-merkez",
      "77-termal"
    ]
  },
  {
    "id": "34-4",
    "name": "İstanbul 4. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-beykoz",
      "34-cekmekoy",
      "34-sancaktepe",
      "34-sariyer",
      "34-sile",
      "34-umraniye",
      "34-uskudar"
    ]
  },
  {
    "id": "34-5",
    "name": "İstanbul 5. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-arnavutkoy",
      "34-beylikduzu",
      "34-buyukcekmece",
      "34-catalca",
      "34-esenyurt",
      "34-kagithane",
      "34-sisli",
      "34-zeytinburnu"
    ]
  },
  {
    "id": "34-6",
    "name": "İstanbul 6. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-bayrampasa",
      "34-eyupsultan",
      "34-gaziosmanpasa",
      "34-silivri",
      "34-sultangazi"
    ]
  },
  {
    "id": "34-7",
    "name": "İstanbul 7. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-bagcilar",
      "34-bahcelievler",
      "34-basaksehir",
      "34-esenler",
      "34-gungoren",
      "34-kucukcekmece"
    ]
  },
  {
    "id": "34-8",
    "name": "İstanbul 8. Bölge",
    "ilId": "34",
    "mpCount": 3,
    "ilceIds": [
      "34-avcilar",
      "34-bakirkoy"
    ]
  },
  {
    "id": "35-1",
    "name": "İzmir 1. Bölge",
    "ilId": "35",
    "mpCount": 5,
    "ilceIds": [
      "35-balcova",
      "35-buca",
      "35-konak",
      "35-narlidere"
    ]
  },
  {
    "id": "35-2",
    "name": "İzmir 2. Bölge",
    "ilId": "35",
    "mpCount": 3,
    "ilceIds": [
      "35-gaziemir",
      "35-karabaglar",
      "35-menderes"
    ]
  },
  {
    "id": "35-3",
    "name": "İzmir 3. Bölge",
    "ilId": "35",
    "mpCount": 6,
    "ilceIds": [
      "35-aliaga",
      "35-bayrakli",
      "35-bergama",
      "35-cigli",
      "35-dikili",
      "35-foca",
      "35-karsiyaka",
      "35-kemalpasa",
      "35-kinik",
      "35-menemen",
      "35-torbali"
    ]
  },
  {
    "id": "35-4",
    "name": "İzmir 4. Bölge",
    "ilId": "35",
    "mpCount": 5,
    "ilceIds": [
      "35-bayindir",
      "35-beydag",
      "35-bornova",
      "35-cesme",
      "35-guzelbahce",
      "35-karaburun",
      "35-kiraz",
      "35-odemis",
      "35-seferihisar",
      "35-selcuk",
      "35-tire",
      "35-urla"
    ]
  },
  {
    "id": "36",
    "name": "Kars",
    "ilId": "36",
    "mpCount": 6,
    "ilceIds": [
      "36-akyaka",
      "36-arpacay",
      "36-digor",
      "36-kagizman",
      "36-merkez",
      "36-sarikamis",
      "36-selim",
      "36-susuz",
      "75-cildir",
      "75-damal",
      "75-gole",
      "75-hanak",
      "75-merkez",
      "75-posof",
      "76-aralik",
      "76-karakoyunlu",
      "76-merkez",
      "76-tuzluca"
    ]
  },
  {
    "id": "37",
    "name": "Kastamonu",
    "ilId": "37",
    "mpCount": 4,
    "ilceIds": [
      "37-abana",
      "37-agli",
      "37-arac",
      "37-azdavay",
      "37-bozkurt",
      "37-catalzeytin",
      "37-cide",
      "37-daday",
      "37-devrekani",
      "37-doganyurt",
      "37-hanonu",
      "37-i-hsangazi",
      "37-i-nebolu",
      "37-kure",
      "37-merkez",
      "37-pinarbasi",
      "37-senpazar",
      "37-seydiler",
      "37-taskopru",
      "37-tosya"
    ]
  },
  {
    "id": "38-1",
    "name": "Kayseri 1. Bölge",
    "ilId": "38",
    "mpCount": 5,
    "ilceIds": [
      "38-hacilar",
      "38-i-ncesu",
      "38-kocasinan",
      "38-melikgazi",
      "38-talas",
      "38-yesilhisar"
    ]
  },
  {
    "id": "38-2",
    "name": "Kayseri 2. Bölge",
    "ilId": "38",
    "mpCount": 3,
    "ilceIds": [
      "38-akkisla",
      "38-bunyan",
      "38-develi",
      "38-felahiye",
      "38-ozvatan",
      "38-pinarbasi",
      "38-sarioglan",
      "38-sariz",
      "38-tomarza",
      "38-yahyali"
    ]
  },
  {
    "id": "39",
    "name": "Kırklareli",
    "ilId": "39",
    "mpCount": 3,
    "ilceIds": [
      "39-babaeski",
      "39-demirkoy",
      "39-kofcaz",
      "39-luleburgaz",
      "39-merkez",
      "39-pehlivankoy",
      "39-pinarhisar",
      "39-vize"
    ]
  },
  {
    "id": "40",
    "name": "Kırşehir",
    "ilId": "40",
    "mpCount": 3,
    "ilceIds": [
      "40-akcakent",
      "40-akpinar",
      "40-boztepe",
      "40-cicekdagi",
      "40-kaman",
      "40-merkez",
      "40-mucur"
    ]
  },
  {
    "id": "41-1",
    "name": "Kocaeli 1. Bölge",
    "ilId": "41",
    "mpCount": 4,
    "ilceIds": [
      "41-basiskele",
      "41-derince",
      "41-i-zmit",
      "41-kandira",
      "41-kartepe",
      "41-korfez"
    ]
  },
  {
    "id": "41-2",
    "name": "Kocaeli 2. Bölge",
    "ilId": "41",
    "mpCount": 3,
    "ilceIds": [
      "41-cayirova",
      "41-darica",
      "41-dilovasi",
      "41-gebze",
      "41-golcuk",
      "41-karamursel",
      "77-altinova"
    ]
  },
  {
    "id": "42-1",
    "name": "Konya 1. Bölge",
    "ilId": "42",
    "mpCount": 6,
    "ilceIds": [
      "42-akoren",
      "42-altinekin",
      "42-cihanbeyli",
      "42-cumra",
      "42-derbent",
      "42-guneysinir",
      "42-karatay",
      "42-kulu",
      "42-meram",
      "42-selcuklu"
    ]
  },
  {
    "id": "42-2",
    "name": "Konya 2. Bölge",
    "ilId": "42",
    "mpCount": 5,
    "ilceIds": [
      "42-ahirli",
      "42-aksehir",
      "42-beysehir",
      "42-bozkir",
      "42-celtik",
      "42-derebucak",
      "42-doganhisar",
      "42-hadim",
      "42-huyuk",
      "42-ilgin",
      "42-kadinhani",
      "42-sarayonu",
      "42-seydisehir",
      "42-taskent",
      "42-tuzlukcu",
      "42-yalihuyuk",
      "42-yunak"
    ]
  },
  {
    "id": "42-3",
    "name": "Konya 3. Bölge",
    "ilId": "42",
    "mpCount": 3,
    "ilceIds": [
      "42-emirgazi",
      "42-eregli",
      "42-halkapinar",
      "42-karapinar",
      "70-ayranci",
      "70-basyayla",
      "70-ermenek",
      "70-kazimkarabekir",
      "70-merkez",
      "70-sariveliler"
    ]
  },
  {
    "id": "43",
    "name": "Kütahya",
    "ilId": "43",
    "mpCount": 5,
    "ilceIds": [
      "43-altintas",
      "43-aslanapa",
      "43-cavdarhisar",
      "43-domanic",
      "43-dumlupinar",
      "43-emet",
      "43-gediz",
      "43-hisarcik",
      "43-merkez",
      "43-pazarlar",
      "43-saphane",
      "43-simav",
      "43-tavsanli"
    ]
  },
  {
    "id": "44",
    "name": "Malatya",
    "ilId": "44",
    "mpCount": 6,
    "ilceIds": [
      "44-akcadag",
      "44-arapgir",
      "44-arguvan",
      "44-battalgazi",
      "44-darende",
      "44-dogansehir",
      "44-doganyol",
      "44-hekimhan",
      "44-kale",
      "44-kuluncak",
      "44-puturge",
      "44-yazihan",
      "44-yesilyurt"
    ]
  },
  {
    "id": "45-1",
    "name": "Manisa 1. Bölge",
    "ilId": "45",
    "mpCount": 6,
    "ilceIds": [
      "45-ahmetli",
      "45-akhisar",
      "45-golmarmara",
      "45-gordes",
      "45-kirkagac",
      "45-koprubasi",
      "45-saruhanli",
      "45-sehzadeler",
      "45-soma",
      "45-turgutlu",
      "45-yunusemre"
    ]
  },
  {
    "id": "45-2",
    "name": "Manisa 2. Bölge",
    "ilId": "45",
    "mpCount": 3,
    "ilceIds": [
      "45-alasehir",
      "45-demirci",
      "45-kula",
      "45-salihli",
      "45-sarigol",
      "45-selendi"
    ]
  },
  {
    "id": "46-1",
    "name": "Kahramanmaraş 1. Bölge",
    "ilId": "46",
    "mpCount": 4,
    "ilceIds": [
      "46-caglayancerit",
      "46-dulkadiroglu",
      "46-onikisubat",
      "46-pazarcik",
      "46-turkoglu"
    ]
  },
  {
    "id": "46-2",
    "name": "Kahramanmaraş 2. Bölge",
    "ilId": "46",
    "mpCount": 3,
    "ilceIds": [
      "46-afsin",
      "46-andirin",
      "46-ekinozu",
      "46-elbistan",
      "46-goksun",
      "46-nurhak"
    ]
  },
  {
    "id": "47",
    "name": "Mardin",
    "ilId": "47",
    "mpCount": 6,
    "ilceIds": [
      "47-artuklu",
      "47-dargecit",
      "47-derik",
      "47-kiziltepe",
      "47-mazidagi",
      "47-midyat",
      "47-nusaybin",
      "47-omerli",
      "47-savur",
      "47-yesilli",
      "72-gercus",
      "72-hasankeyf",
      "73-cizre",
      "73-i-dil",
      "73-silopi"
    ]
  },
  {
    "id": "48",
    "name": "Muğla",
    "ilId": "48",
    "mpCount": 5,
    "ilceIds": [
      "48-bodrum",
      "48-dalaman",
      "48-datca",
      "48-fethiye",
      "48-kavaklidere",
      "48-koycegiz",
      "48-marmaris",
      "48-mentese",
      "48-milas",
      "48-ortaca",
      "48-seydikemer",
      "48-ula",
      "48-yatagan"
    ]
  },
  {
    "id": "49",
    "name": "Muş",
    "ilId": "49",
    "mpCount": 4,
    "ilceIds": [
      "49-bulanik",
      "49-haskoy",
      "49-korkut",
      "49-malazgirt",
      "49-merkez",
      "49-varto"
    ]
  },
  {
    "id": "50",
    "name": "Nevşehir",
    "ilId": "50",
    "mpCount": 3,
    "ilceIds": [
      "50-acigol",
      "50-avanos",
      "50-derinkuyu",
      "50-gulsehir",
      "50-hacibektas",
      "50-kozakli",
      "50-merkez",
      "50-urgup"
    ]
  },
  {
    "id": "51",
    "name": "Niğde",
    "ilId": "51",
    "mpCount": 5,
    "ilceIds": [
      "51-altunhisar",
      "51-bor",
      "51-camardi",
      "51-ciftlik",
      "51-merkez",
      "51-ulukisla",
      "68-eskil",
      "68-gulagac",
      "68-guzelyurt",
      "68-merkez",
      "68-ortakoy",
      "68-sultanhani"
    ]
  },
  {
    "id": "52-1",
    "name": "Ordu 1. Bölge",
    "ilId": "52",
    "mpCount": 4,
    "ilceIds": [
      "52-altinordu",
      "52-camas",
      "52-catalpinar",
      "52-fatsa",
      "52-golkoy",
      "52-gulyali",
      "52-gurgentepe",
      "52-kabaduz",
      "52-mesudiye",
      "52-persembe",
      "52-ulubey"
    ]
  },
  {
    "id": "52-2",
    "name": "Ordu 2. Bölge",
    "ilId": "52",
    "mpCount": 3,
    "ilceIds": [
      "52-akkus",
      "52-aybasti",
      "52-caybasi",
      "52-i-kizce",
      "52-kabatas",
      "52-korgan",
      "52-kumru",
      "52-unye"
    ]
  },
  {
    "id": "53",
    "name": "Rize",
    "ilId": "53",
    "mpCount": 4,
    "ilceIds": [
      "53-ardesen",
      "53-camlihemsin",
      "53-cayeli",
      "53-derepazari",
      "53-findikli",
      "53-guneysu",
      "53-hemsin",
      "53-i-kizdere",
      "53-i-yidere",
      "53-kalkandere",
      "53-merkez",
      "53-pazar"
    ]
  },
  {
    "id": "54",
    "name": "Sakarya",
    "ilId": "54",
    "mpCount": 6,
    "ilceIds": [
      "54-adapazari",
      "54-akyazi",
      "54-arifiye",
      "54-erenler",
      "54-ferizli",
      "54-geyve",
      "54-hendek",
      "54-karapurcek",
      "54-karasu",
      "54-kaynarca",
      "54-kocaali",
      "54-pamukova",
      "54-sapanca",
      "54-serdivan",
      "54-sogutlu",
      "54-tarakli"
    ]
  },
  {
    "id": "55-1",
    "name": "Samsun 1. Bölge",
    "ilId": "55",
    "mpCount": 6,
    "ilceIds": [
      "55-asarcik",
      "55-atakum",
      "55-ayvacik",
      "55-canik",
      "55-carsamba",
      "55-i-lkadim",
      "55-kavak",
      "55-ladik",
      "55-salipazari",
      "55-tekkekoy",
      "55-terme"
    ]
  },
  {
    "id": "55-2",
    "name": "Samsun 2. Bölge",
    "ilId": "55",
    "mpCount": 3,
    "ilceIds": [
      "55-19-mayis",
      "55-alacam",
      "55-bafra",
      "55-havza",
      "55-vezirkopru",
      "55-yakakent"
    ]
  },
  {
    "id": "56",
    "name": "Siirt",
    "ilId": "56",
    "mpCount": 5,
    "ilceIds": [
      "56-baykan",
      "56-eruh",
      "56-kurtalan",
      "56-merkez",
      "56-pervari",
      "56-sirvan",
      "56-tillo",
      "72-besiri",
      "72-kozluk",
      "72-merkez",
      "72-sason",
      "73-guclukonak",
      "73-merkez"
    ]
  },
  {
    "id": "57",
    "name": "Sinop",
    "ilId": "57",
    "mpCount": 3,
    "ilceIds": [
      "57-ayancik",
      "57-boyabat",
      "57-dikmen",
      "57-duragan",
      "57-erfelek",
      "57-gerze",
      "57-merkez",
      "57-sarayduzu",
      "57-turkeli"
    ]
  },
  {
    "id": "58-1",
    "name": "Sivas 1. Bölge",
    "ilId": "58",
    "mpCount": 4,
    "ilceIds": [
      "58-akincilar",
      "58-dogansar",
      "58-golova",
      "58-hafik",
      "58-i-mranli",
      "58-koyulhisar",
      "58-merkez",
      "58-susehri",
      "58-ulas",
      "58-zara"
    ]
  },
  {
    "id": "58-2",
    "name": "Sivas 2. Bölge",
    "ilId": "58",
    "mpCount": 3,
    "ilceIds": [
      "58-altinyayla",
      "58-divrigi",
      "58-gemerek",
      "58-gurun",
      "58-kangal",
      "58-sarkisla",
      "58-yildizeli"
    ]
  },
  {
    "id": "59",
    "name": "Tekirdağ",
    "ilId": "59",
    "mpCount": 4,
    "ilceIds": [
      "59-cerkezkoy",
      "59-corlu",
      "59-ergene",
      "59-hayrabolu",
      "59-kapakli",
      "59-malkara",
      "59-marmaraereglisi",
      "59-muratli",
      "59-saray",
      "59-sarkoy",
      "59-suleymanpasa"
    ]
  },
  {
    "id": "60",
    "name": "Tokat",
    "ilId": "60",
    "mpCount": 6,
    "ilceIds": [
      "60-almus",
      "60-artova",
      "60-basciftlik",
      "60-erbaa",
      "60-merkez",
      "60-niksar",
      "60-pazar",
      "60-resadiye",
      "60-sulusaray",
      "60-turhal",
      "60-yesilyurt",
      "60-zile"
    ]
  },
  {
    "id": "61-1",
    "name": "Trabzon 1. Bölge",
    "ilId": "61",
    "mpCount": 4,
    "ilceIds": [
      "61-akcaabat",
      "61-besikduzu",
      "61-carsibasi",
      "61-duzkoy",
      "61-ortahisar",
      "61-salpazari",
      "61-tonya",
      "61-vakfikebir"
    ]
  },
  {
    "id": "61-2",
    "name": "Trabzon 2. Bölge",
    "ilId": "61",
    "mpCount": 3,
    "ilceIds": [
      "61-arakli",
      "61-arsin",
      "61-caykara",
      "61-dernekpazari",
      "61-hayrat",
      "61-koprubasi",
      "61-macka",
      "61-of",
      "61-surmene",
      "61-yomra"
    ]
  },
  {
    "id": "62",
    "name": "Tunceli",
    "ilId": "62",
    "mpCount": 2,
    "ilceIds": [
      "62-cemisgezek",
      "62-hozat",
      "62-mazgirt",
      "62-merkez",
      "62-nazimiye",
      "62-ovacik",
      "62-pertek",
      "62-pulumur"
    ]
  },
  {
    "id": "63-1",
    "name": "Şanlıurfa 1. Bölge",
    "ilId": "63",
    "mpCount": 4,
    "ilceIds": [
      "63-birecik",
      "63-bozova",
      "63-eyyubiye",
      "63-halfeti",
      "63-haliliye",
      "63-karakopru",
      "63-suruc"
    ]
  },
  {
    "id": "63-2",
    "name": "Şanlıurfa 2. Bölge",
    "ilId": "63",
    "mpCount": 3,
    "ilceIds": [
      "63-akcakale",
      "63-ceylanpinar",
      "63-harran",
      "63-hilvan",
      "63-siverek",
      "63-viransehir"
    ]
  },
  {
    "id": "64",
    "name": "Uşak",
    "ilId": "64",
    "mpCount": 3,
    "ilceIds": [
      "64-banaz",
      "64-esme",
      "64-karahalli",
      "64-merkez",
      "64-sivasli",
      "64-ulubey"
    ]
  },
  {
    "id": "65",
    "name": "Van",
    "ilId": "65",
    "mpCount": 5,
    "ilceIds": [
      "65-bahcesaray",
      "65-baskale",
      "65-caldiran",
      "65-catak",
      "65-edremit",
      "65-ercis",
      "65-gevas",
      "65-gurpinar",
      "65-i-pekyolu",
      "65-muradiye",
      "65-ozalp",
      "65-saray",
      "65-tusba"
    ]
  },
  {
    "id": "66",
    "name": "Yozgat",
    "ilId": "66",
    "mpCount": 5,
    "ilceIds": [
      "66-akdagmadeni",
      "66-aydincik",
      "66-bogazliyan",
      "66-candir",
      "66-cayiralan",
      "66-cekerek",
      "66-kadisehri",
      "66-merkez",
      "66-saraykent",
      "66-sarikaya",
      "66-sefaatli",
      "66-sorgun",
      "66-yenifakili",
      "66-yerkoy"
    ]
  },
  {
    "id": "67-1",
    "name": "Zonguldak 1. Bölge",
    "ilId": "67",
    "mpCount": 6,
    "ilceIds": [
      "67-alapli",
      "67-caycuma",
      "67-eregli",
      "67-kilimli",
      "67-kozlu",
      "67-merkez",
      "74-amasra",
      "74-kurucasile",
      "74-merkez"
    ]
  },
  {
    "id": "67-2",
    "name": "Zonguldak 2. Bölge",
    "ilId": "67",
    "mpCount": 3,
    "ilceIds": [
      "67-devrek",
      "67-gokcebey",
      "74-ulus",
      "78-eflani",
      "78-merkez",
      "78-safranbolu",
      "78-yenice"
    ]
  }
];

export const CUSTOM_DISTRICTS_1991: CustomDistrictSpec[] = [
  {
    "id": "01-1",
    "name": "Adana 1. Bölge",
    "ilId": "01",
    "mpCount": 6,
    "ilceIds": [
      "01-aladag",
      "01-ceyhan",
      "01-feke",
      "01-i-mamoglu",
      "01-karaisali",
      "01-kozan",
      "01-pozanti",
      "01-saimbeyli",
      "01-tufanbeyli",
      "80-bahce",
      "80-duzici",
      "80-hasanbeyli",
      "80-kadirli",
      "80-merkez",
      "80-sumbas",
      "80-toprakkale"
    ]
  },
  {
    "id": "01-2",
    "name": "Adana 2. Bölge",
    "ilId": "01",
    "mpCount": 5,
    "ilceIds": [
      "01-cukurova",
      "01-seyhan"
    ]
  },
  {
    "id": "01-3",
    "name": "Adana 3. Bölge",
    "ilId": "01",
    "mpCount": 3,
    "ilceIds": [
      "01-karatas",
      "01-saricam",
      "01-yumurtalik",
      "01-yuregir"
    ]
  },
  {
    "id": "02",
    "name": "Adıyaman",
    "ilId": "02",
    "mpCount": 4,
    "ilceIds": [
      "02-besni",
      "02-celikhan",
      "02-gerger",
      "02-golbasi",
      "02-kahta",
      "02-merkez",
      "02-samsat",
      "02-sincik",
      "02-tut"
    ]
  },
  {
    "id": "03",
    "name": "Afyonkarahisar",
    "ilId": "03",
    "mpCount": 6,
    "ilceIds": [
      "03-basmakci",
      "03-bayat",
      "03-bolvadin",
      "03-cay",
      "03-cobanlar",
      "03-dazkiri",
      "03-dinar",
      "03-emirdag",
      "03-evciler",
      "03-hocalar",
      "03-i-hsaniye",
      "03-i-scehisar",
      "03-kiziloren",
      "03-merkez",
      "03-sandikli",
      "03-sinanpasa",
      "03-suhut",
      "03-sultandagi"
    ]
  },
  {
    "id": "04",
    "name": "Ağrı",
    "ilId": "04",
    "mpCount": 4,
    "ilceIds": [
      "04-diyadin",
      "04-dogubayazit",
      "04-eleskirt",
      "04-hamur",
      "04-merkez",
      "04-patnos",
      "04-taslicay",
      "04-tutak"
    ]
  },
  {
    "id": "05",
    "name": "Amasya",
    "ilId": "05",
    "mpCount": 3,
    "ilceIds": [
      "05-goynucek",
      "05-gumushacikoy",
      "05-hamamozu",
      "05-merkez",
      "05-merzifon",
      "05-suluova",
      "05-tasova"
    ]
  },
  {
    "id": "06-1",
    "name": "Ankara 1. Bölge",
    "ilId": "06",
    "mpCount": 6,
    "ilceIds": [
      "06-bala",
      "06-cankaya",
      "06-evren",
      "06-golbasi",
      "06-sereflikochisar"
    ]
  },
  {
    "id": "06-2",
    "name": "Ankara 2. Bölge",
    "ilId": "06",
    "mpCount": 6,
    "ilceIds": [
      "06-altindag",
      "06-mamak"
    ]
  },
  {
    "id": "06-3",
    "name": "Ankara 3. Bölge",
    "ilId": "06",
    "mpCount": 6,
    "ilceIds": [
      "06-ayas",
      "06-beypazari",
      "06-camlidere",
      "06-etimesgut",
      "06-gudul",
      "06-haymana",
      "06-kahramankazan",
      "06-kizilcahamam",
      "06-nallihan",
      "06-polatli",
      "06-sincan",
      "06-yenimahalle"
    ]
  },
  {
    "id": "06-4",
    "name": "Ankara 4. Bölge",
    "ilId": "06",
    "mpCount": 5,
    "ilceIds": [
      "06-akyurt",
      "06-cubuk",
      "06-elmadag",
      "06-kalecik",
      "06-kecioren",
      "06-pursaklar"
    ]
  },
  {
    "id": "07-1",
    "name": "Antalya 1. Bölge",
    "ilId": "07",
    "mpCount": 6,
    "ilceIds": [
      "07-aksu",
      "07-demre",
      "07-dosemealti",
      "07-elmali",
      "07-finike",
      "07-kas",
      "07-kemer",
      "07-kepez",
      "07-konyaalti",
      "07-korkuteli",
      "07-kumluca",
      "07-muratpasa",
      "07-serik"
    ]
  },
  {
    "id": "07-2",
    "name": "Antalya 2. Bölge",
    "ilId": "07",
    "mpCount": 3,
    "ilceIds": [
      "07-akseki",
      "07-alanya",
      "07-gazipasa",
      "07-gundogmus",
      "07-i-bradi",
      "07-manavgat"
    ]
  },
  {
    "id": "08",
    "name": "Artvin",
    "ilId": "08",
    "mpCount": 2,
    "ilceIds": [
      "08-ardanuc",
      "08-arhavi",
      "08-borcka",
      "08-hopa",
      "08-kemalpasa",
      "08-merkez",
      "08-murgul",
      "08-savsat",
      "08-yusufeli"
    ]
  },
  {
    "id": "09",
    "name": "Aydın",
    "ilId": "09",
    "mpCount": 6,
    "ilceIds": [
      "09-bozdogan",
      "09-buharkent",
      "09-cine",
      "09-didim",
      "09-efeler",
      "09-germencik",
      "09-i-ncirliova",
      "09-karacasu",
      "09-karpuzlu",
      "09-kocarli",
      "09-kosk",
      "09-kusadasi",
      "09-kuyucak",
      "09-nazilli",
      "09-soke",
      "09-sultanhisar",
      "09-yenipazar"
    ]
  },
  {
    "id": "10-1",
    "name": "Balıkesir 1. Bölge",
    "ilId": "10",
    "mpCount": 4,
    "ilceIds": [
      "10-altieylul",
      "10-ayvalik",
      "10-bigadic",
      "10-burhaniye",
      "10-edremit",
      "10-gomec",
      "10-havran",
      "10-karesi",
      "10-savastepe",
      "10-sindirgi"
    ]
  },
  {
    "id": "10-2",
    "name": "Balıkesir 2. Bölge",
    "ilId": "10",
    "mpCount": 3,
    "ilceIds": [
      "10-balya",
      "10-bandirma",
      "10-dursunbey",
      "10-erdek",
      "10-gonen",
      "10-i-vrindi",
      "10-kepsut",
      "10-manyas",
      "10-marmara",
      "10-susurluk"
    ]
  },
  {
    "id": "11",
    "name": "Bilecik",
    "ilId": "11",
    "mpCount": 2,
    "ilceIds": [
      "11-bozuyuk",
      "11-golpazari",
      "11-i-nhisar",
      "11-merkez",
      "11-osmaneli",
      "11-pazaryeri",
      "11-sogut",
      "11-yenipazar"
    ]
  },
  {
    "id": "12",
    "name": "Bingöl",
    "ilId": "12",
    "mpCount": 3,
    "ilceIds": [
      "12-adakli",
      "12-genc",
      "12-karliova",
      "12-kigi",
      "12-merkez",
      "12-solhan",
      "12-yayladere",
      "12-yedisu"
    ]
  },
  {
    "id": "13",
    "name": "Bitlis",
    "ilId": "13",
    "mpCount": 3,
    "ilceIds": [
      "13-adilcevaz",
      "13-ahlat",
      "13-guroymak",
      "13-hizan",
      "13-merkez",
      "13-mutki",
      "13-tatvan"
    ]
  },
  {
    "id": "14",
    "name": "Bolu",
    "ilId": "14",
    "mpCount": 5,
    "ilceIds": [
      "14-dortdivan",
      "14-gerede",
      "14-goynuk",
      "14-kibriscik",
      "14-mengen",
      "14-merkez",
      "14-mudurnu",
      "14-seben",
      "14-yenicaga",
      "81-akcakoca",
      "81-cilimli",
      "81-cumayeri",
      "81-golyaka",
      "81-gumusova",
      "81-kaynasli",
      "81-merkez",
      "81-yigilca"
    ]
  },
  {
    "id": "15",
    "name": "Burdur",
    "ilId": "15",
    "mpCount": 3,
    "ilceIds": [
      "15-aglasun",
      "15-altinyayla",
      "15-bucak",
      "15-cavdir",
      "15-celtikci",
      "15-golhisar",
      "15-karamanli",
      "15-kemer",
      "15-merkez",
      "15-tefenni",
      "15-yesilova"
    ]
  },
  {
    "id": "16-1",
    "name": "Bursa 1. Bölge",
    "ilId": "16",
    "mpCount": 6,
    "ilceIds": [
      "16-gursu",
      "16-harmancik",
      "16-i-negol",
      "16-keles",
      "16-kestel",
      "16-orhaneli",
      "16-osmangazi",
      "16-yenisehir"
    ]
  },
  {
    "id": "16-2",
    "name": "Bursa 2. Bölge",
    "ilId": "16",
    "mpCount": 6,
    "ilceIds": [
      "16-buyukorhan",
      "16-gemlik",
      "16-i-znik",
      "16-karacabey",
      "16-mudanya",
      "16-mustafakemalpasa",
      "16-nilufer",
      "16-orhangazi",
      "16-yildirim",
      "77-armutlu"
    ]
  },
  {
    "id": "17",
    "name": "Çanakkale",
    "ilId": "17",
    "mpCount": 4,
    "ilceIds": [
      "17-ayvacik",
      "17-bayramic",
      "17-biga",
      "17-bozcaada",
      "17-can",
      "17-eceabat",
      "17-ezine",
      "17-gelibolu",
      "17-gokceada",
      "17-lapseki",
      "17-merkez",
      "17-yenice"
    ]
  },
  {
    "id": "18",
    "name": "Çankırı",
    "ilId": "18",
    "mpCount": 3,
    "ilceIds": [
      "18-atkaracalar",
      "18-bayramoren",
      "18-cerkes",
      "18-eldivan",
      "18-ilgaz",
      "18-kizilirmak",
      "18-korgun",
      "18-kursunlu",
      "18-merkez",
      "18-orta",
      "18-sabanozu",
      "18-yaprakli",
      "78-eskipazar",
      "78-ovacik"
    ]
  },
  {
    "id": "19",
    "name": "Çorum",
    "ilId": "19",
    "mpCount": 5,
    "ilceIds": [
      "19-alaca",
      "19-bayat",
      "19-bogazkale",
      "19-dodurga",
      "19-i-skilip",
      "19-kargi",
      "19-lacin",
      "19-mecitozu",
      "19-merkez",
      "19-oguzlar",
      "19-ortakoy",
      "19-osmancik",
      "19-sungurlu",
      "19-ugurludag"
    ]
  },
  {
    "id": "20",
    "name": "Denizli",
    "ilId": "20",
    "mpCount": 6,
    "ilceIds": [
      "20-acipayam",
      "20-babadag",
      "20-baklan",
      "20-bekilli",
      "20-beyagac",
      "20-bozkurt",
      "20-buldan",
      "20-cal",
      "20-cameli",
      "20-cardak",
      "20-civril",
      "20-guney",
      "20-honaz",
      "20-kale",
      "20-merkezefendi",
      "20-pamukkale",
      "20-saraykoy",
      "20-serinhisar",
      "20-tavas"
    ]
  },
  {
    "id": "21-1",
    "name": "Diyarbakır 1. Bölge",
    "ilId": "21",
    "mpCount": 5,
    "ilceIds": [
      "21-baglar",
      "21-cermik",
      "21-cinar",
      "21-cungus",
      "21-egil",
      "21-ergani",
      "21-kayapinar",
      "21-kocakoy",
      "21-sur",
      "21-yenisehir"
    ]
  },
  {
    "id": "21-2",
    "name": "Diyarbakır 2. Bölge",
    "ilId": "21",
    "mpCount": 3,
    "ilceIds": [
      "21-bismil",
      "21-dicle",
      "21-hani",
      "21-hazro",
      "21-kulp",
      "21-lice",
      "21-silvan"
    ]
  },
  {
    "id": "22",
    "name": "Edirne",
    "ilId": "22",
    "mpCount": 4,
    "ilceIds": [
      "22-enez",
      "22-havsa",
      "22-i-psala",
      "22-kesan",
      "22-lalapasa",
      "22-meric",
      "22-merkez",
      "22-suloglu",
      "22-uzunkopru"
    ]
  },
  {
    "id": "23",
    "name": "Elazığ",
    "ilId": "23",
    "mpCount": 4,
    "ilceIds": [
      "23-agin",
      "23-alacakaya",
      "23-aricak",
      "23-baskil",
      "23-karakocan",
      "23-keban",
      "23-kovancilar",
      "23-maden",
      "23-merkez",
      "23-palu",
      "23-sivrice"
    ]
  },
  {
    "id": "24",
    "name": "Erzincan",
    "ilId": "24",
    "mpCount": 3,
    "ilceIds": [
      "24-cayirli",
      "24-i-lic",
      "24-kemah",
      "24-kemaliye",
      "24-merkez",
      "24-otlukbeli",
      "24-refahiye",
      "24-tercan",
      "24-uzumlu"
    ]
  },
  {
    "id": "25-1",
    "name": "Erzurum 1. Bölge",
    "ilId": "25",
    "mpCount": 4,
    "ilceIds": [
      "25-askale",
      "25-aziziye",
      "25-cat",
      "25-i-spir",
      "25-palandoken",
      "25-pazaryolu",
      "25-tortum",
      "25-uzundere",
      "25-yakutiye"
    ]
  },
  {
    "id": "25-2",
    "name": "Erzurum 2. Bölge",
    "ilId": "25",
    "mpCount": 3,
    "ilceIds": [
      "25-hinis",
      "25-horasan",
      "25-karacoban",
      "25-karayazi",
      "25-koprukoy",
      "25-narman",
      "25-oltu",
      "25-olur",
      "25-pasinler",
      "25-senkaya",
      "25-tekman"
    ]
  },
  {
    "id": "26",
    "name": "Eskişehir",
    "ilId": "26",
    "mpCount": 5,
    "ilceIds": [
      "26-alpu",
      "26-beylikova",
      "26-cifteler",
      "26-gunyuzu",
      "26-han",
      "26-i-nonu",
      "26-mahmudiye",
      "26-mihalgazi",
      "26-mihaliccik",
      "26-odunpazari",
      "26-saricakaya",
      "26-seyitgazi",
      "26-sivrihisar",
      "26-tepebasi"
    ]
  },
  {
    "id": "27-1",
    "name": "Gaziantep 1. Bölge",
    "ilId": "27",
    "mpCount": 6,
    "ilceIds": [
      "27-araban",
      "27-sahinbey",
      "27-sehitkamil",
      "27-yavuzeli"
    ]
  },
  {
    "id": "27-2",
    "name": "Gaziantep 2. Bölge",
    "ilId": "27",
    "mpCount": 3,
    "ilceIds": [
      "27-i-slahiye",
      "27-karkamis",
      "27-nizip",
      "27-nurdagi",
      "27-oguzeli",
      "79-elbeyli",
      "79-merkez",
      "79-musabeyli",
      "79-polateli"
    ]
  },
  {
    "id": "28",
    "name": "Giresun",
    "ilId": "28",
    "mpCount": 4,
    "ilceIds": [
      "28-alucra",
      "28-bulancak",
      "28-camoluk",
      "28-canakci",
      "28-dereli",
      "28-dogankent",
      "28-espiye",
      "28-eynesil",
      "28-gorele",
      "28-guce",
      "28-kesap",
      "28-merkez",
      "28-piraziz",
      "28-sebinkarahisar",
      "28-tirebolu",
      "28-yaglidere"
    ]
  },
  {
    "id": "29",
    "name": "Gümüşhane",
    "ilId": "29",
    "mpCount": 2,
    "ilceIds": [
      "29-kelkit",
      "29-kose",
      "29-kurtun",
      "29-merkez",
      "29-siran",
      "29-torul"
    ]
  },
  {
    "id": "30",
    "name": "Hakkari",
    "ilId": "30",
    "mpCount": 2,
    "ilceIds": [
      "30-cukurca",
      "30-derecik",
      "30-merkez",
      "30-semdinli",
      "30-yuksekova"
    ]
  },
  {
    "id": "31-1",
    "name": "Hatay 1. Bölge",
    "ilId": "31",
    "mpCount": 5,
    "ilceIds": [
      "31-altinozu",
      "31-antakya",
      "31-defne",
      "31-hassa",
      "31-kirikhan",
      "31-kumlu",
      "31-reyhanli",
      "31-samandag",
      "31-yayladagi"
    ]
  },
  {
    "id": "31-2",
    "name": "Hatay 2. Bölge",
    "ilId": "31",
    "mpCount": 3,
    "ilceIds": [
      "31-arsuz",
      "31-belen",
      "31-dortyol",
      "31-erzin",
      "31-i-skenderun",
      "31-payas"
    ]
  },
  {
    "id": "32",
    "name": "Isparta",
    "ilId": "32",
    "mpCount": 4,
    "ilceIds": [
      "32-aksu",
      "32-atabey",
      "32-egirdir",
      "32-gelendost",
      "32-gonen",
      "32-keciborlu",
      "32-merkez",
      "32-sarkikaraagac",
      "32-senirkent",
      "32-sutculer",
      "32-uluborlu",
      "32-yalvac",
      "32-yenisarbademli"
    ]
  },
  {
    "id": "33-1",
    "name": "Mersin 1. Bölge",
    "ilId": "33",
    "mpCount": 6,
    "ilceIds": [
      "33-akdeniz",
      "33-camliyayla",
      "33-mezitli",
      "33-tarsus",
      "33-toroslar",
      "33-yenisehir"
    ]
  },
  {
    "id": "33-2",
    "name": "Mersin 2. Bölge",
    "ilId": "33",
    "mpCount": 3,
    "ilceIds": [
      "33-anamur",
      "33-aydincik",
      "33-bozyazi",
      "33-erdemli",
      "33-gulnar",
      "33-mut",
      "33-silifke"
    ]
  },
  {
    "id": "34-1",
    "name": "İstanbul 1. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-adalar",
      "34-atasehir",
      "34-kadikoy",
      "77-ciftlikkoy",
      "77-cinarcik",
      "77-merkez",
      "77-termal"
    ]
  },
  {
    "id": "34-2",
    "name": "İstanbul 2. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-besiktas",
      "34-beyoglu",
      "34-fatih"
    ]
  },
  {
    "id": "34-3",
    "name": "İstanbul 3. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-kartal",
      "34-maltepe",
      "34-pendik",
      "34-sultanbeyli",
      "34-tuzla"
    ]
  },
  {
    "id": "34-4",
    "name": "İstanbul 4. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-beykoz",
      "34-cekmekoy",
      "34-sancaktepe",
      "34-sile",
      "34-umraniye",
      "34-uskudar"
    ]
  },
  {
    "id": "34-5",
    "name": "İstanbul 5. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-kagithane",
      "34-sariyer",
      "34-sisli",
      "34-zeytinburnu"
    ]
  },
  {
    "id": "34-6",
    "name": "İstanbul 6. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-bayrampasa",
      "34-eyupsultan",
      "34-gaziosmanpasa",
      "34-sultangazi"
    ]
  },
  {
    "id": "34-7",
    "name": "İstanbul 7. Bölge",
    "ilId": "34",
    "mpCount": 6,
    "ilceIds": [
      "34-arnavutkoy",
      "34-avcilar",
      "34-basaksehir",
      "34-beylikduzu",
      "34-buyukcekmece",
      "34-catalca",
      "34-esenyurt",
      "34-kucukcekmece",
      "34-silivri"
    ]
  },
  {
    "id": "34-8",
    "name": "İstanbul 8. Bölge",
    "ilId": "34",
    "mpCount": 5,
    "ilceIds": [
      "34-bakirkoy",
      "34-esenler",
      "34-gungoren"
    ]
  },
  {
    "id": "34-9",
    "name": "İstanbul 9. Bölge",
    "ilId": "34",
    "mpCount": 3,
    "ilceIds": [
      "34-bagcilar",
      "34-bahcelievler"
    ]
  },
  {
    "id": "35-1",
    "name": "İzmir 1. Bölge",
    "ilId": "35",
    "mpCount": 6,
    "ilceIds": [
      "35-balcova",
      "35-gaziemir",
      "35-guzelbahce",
      "35-karabaglar",
      "35-konak",
      "35-narlidere"
    ]
  },
  {
    "id": "35-2",
    "name": "İzmir 2. Bölge",
    "ilId": "35",
    "mpCount": 6,
    "ilceIds": [
      "35-aliaga",
      "35-bayindir",
      "35-bayrakli",
      "35-bergama",
      "35-cigli",
      "35-dikili",
      "35-foca",
      "35-karsiyaka",
      "35-kemalpasa",
      "35-kinik",
      "35-menemen"
    ]
  },
  {
    "id": "35-3",
    "name": "İzmir 3. Bölge",
    "ilId": "35",
    "mpCount": 4,
    "ilceIds": [
      "35-bornova",
      "35-buca",
      "35-torbali"
    ]
  },
  {
    "id": "35-4",
    "name": "İzmir 4. Bölge",
    "ilId": "35",
    "mpCount": 3,
    "ilceIds": [
      "35-beydag",
      "35-cesme",
      "35-karaburun",
      "35-kiraz",
      "35-menderes",
      "35-odemis",
      "35-seferihisar",
      "35-selcuk",
      "35-tire",
      "35-urla"
    ]
  },
  {
    "id": "36",
    "name": "Kars",
    "ilId": "36",
    "mpCount": 5,
    "ilceIds": [
      "36-akyaka",
      "36-arpacay",
      "36-digor",
      "36-kagizman",
      "36-merkez",
      "36-sarikamis",
      "36-selim",
      "36-susuz",
      "75-cildir",
      "75-damal",
      "75-gole",
      "75-hanak",
      "75-merkez",
      "75-posof",
      "76-aralik",
      "76-karakoyunlu",
      "76-merkez",
      "76-tuzluca"
    ]
  },
  {
    "id": "37",
    "name": "Kastamonu",
    "ilId": "37",
    "mpCount": 4,
    "ilceIds": [
      "37-abana",
      "37-agli",
      "37-arac",
      "37-azdavay",
      "37-bozkurt",
      "37-catalzeytin",
      "37-cide",
      "37-daday",
      "37-devrekani",
      "37-doganyurt",
      "37-hanonu",
      "37-i-hsangazi",
      "37-i-nebolu",
      "37-kure",
      "37-merkez",
      "37-pinarbasi",
      "37-senpazar",
      "37-seydiler",
      "37-taskopru",
      "37-tosya"
    ]
  },
  {
    "id": "38-1",
    "name": "Kayseri 1. Bölge",
    "ilId": "38",
    "mpCount": 4,
    "ilceIds": [
      "38-hacilar",
      "38-i-ncesu",
      "38-kocasinan",
      "38-melikgazi",
      "38-talas"
    ]
  },
  {
    "id": "38-2",
    "name": "Kayseri 2. Bölge",
    "ilId": "38",
    "mpCount": 3,
    "ilceIds": [
      "38-akkisla",
      "38-bunyan",
      "38-develi",
      "38-felahiye",
      "38-ozvatan",
      "38-pinarbasi",
      "38-sarioglan",
      "38-sariz",
      "38-tomarza",
      "38-yahyali",
      "38-yesilhisar"
    ]
  },
  {
    "id": "39",
    "name": "Kırklareli",
    "ilId": "39",
    "mpCount": 3,
    "ilceIds": [
      "39-babaeski",
      "39-demirkoy",
      "39-kofcaz",
      "39-luleburgaz",
      "39-merkez",
      "39-pehlivankoy",
      "39-pinarhisar",
      "39-vize"
    ]
  },
  {
    "id": "40",
    "name": "Kırşehir",
    "ilId": "40",
    "mpCount": 3,
    "ilceIds": [
      "40-akcakent",
      "40-akpinar",
      "40-boztepe",
      "40-cicekdagi",
      "40-kaman",
      "40-merkez",
      "40-mucur"
    ]
  },
  {
    "id": "41-1",
    "name": "Kocaeli 1. Bölge",
    "ilId": "41",
    "mpCount": 4,
    "ilceIds": [
      "41-basiskele",
      "41-derince",
      "41-golcuk",
      "41-i-zmit",
      "41-kandira",
      "41-kartepe"
    ]
  },
  {
    "id": "41-2",
    "name": "Kocaeli 2. Bölge",
    "ilId": "41",
    "mpCount": 3,
    "ilceIds": [
      "41-cayirova",
      "41-darica",
      "41-dilovasi",
      "41-gebze",
      "41-karamursel",
      "41-korfez",
      "77-altinova"
    ]
  },
  {
    "id": "42-1",
    "name": "Konya 1. Bölge",
    "ilId": "42",
    "mpCount": 6,
    "ilceIds": [
      "42-akoren",
      "42-altinekin",
      "42-cihanbeyli",
      "42-derbent",
      "42-karatay",
      "42-kulu",
      "42-meram",
      "42-sarayonu",
      "42-selcuklu"
    ]
  },
  {
    "id": "42-2",
    "name": "Konya 2. Bölge",
    "ilId": "42",
    "mpCount": 4,
    "ilceIds": [
      "42-aksehir",
      "42-beysehir",
      "42-celtik",
      "42-derebucak",
      "42-doganhisar",
      "42-huyuk",
      "42-ilgin",
      "42-kadinhani",
      "42-seydisehir",
      "42-tuzlukcu",
      "42-yunak"
    ]
  },
  {
    "id": "42-3",
    "name": "Konya 3. Bölge",
    "ilId": "42",
    "mpCount": 3,
    "ilceIds": [
      "42-ahirli",
      "42-bozkir",
      "42-cumra",
      "42-emirgazi",
      "42-eregli",
      "42-guneysinir",
      "42-hadim",
      "42-halkapinar",
      "42-karapinar",
      "42-taskent",
      "42-yalihuyuk"
    ]
  },
  {
    "id": "43",
    "name": "Kütahya",
    "ilId": "43",
    "mpCount": 5,
    "ilceIds": [
      "43-altintas",
      "43-aslanapa",
      "43-cavdarhisar",
      "43-domanic",
      "43-dumlupinar",
      "43-emet",
      "43-gediz",
      "43-hisarcik",
      "43-merkez",
      "43-pazarlar",
      "43-saphane",
      "43-simav",
      "43-tavsanli"
    ]
  },
  {
    "id": "44",
    "name": "Malatya",
    "ilId": "44",
    "mpCount": 6,
    "ilceIds": [
      "44-akcadag",
      "44-arapgir",
      "44-arguvan",
      "44-battalgazi",
      "44-darende",
      "44-dogansehir",
      "44-doganyol",
      "44-hekimhan",
      "44-kale",
      "44-kuluncak",
      "44-puturge",
      "44-yazihan",
      "44-yesilyurt"
    ]
  },
  {
    "id": "45-1",
    "name": "Manisa 1. Bölge",
    "ilId": "45",
    "mpCount": 6,
    "ilceIds": [
      "45-ahmetli",
      "45-akhisar",
      "45-golmarmara",
      "45-gordes",
      "45-kirkagac",
      "45-koprubasi",
      "45-saruhanli",
      "45-sehzadeler",
      "45-soma",
      "45-turgutlu",
      "45-yunusemre"
    ]
  },
  {
    "id": "45-2",
    "name": "Manisa 2. Bölge",
    "ilId": "45",
    "mpCount": 3,
    "ilceIds": [
      "45-alasehir",
      "45-demirci",
      "45-kula",
      "45-salihli",
      "45-sarigol",
      "45-selendi"
    ]
  },
  {
    "id": "46-1",
    "name": "Kahramanmaraş 1. Bölge",
    "ilId": "46",
    "mpCount": 4,
    "ilceIds": [
      "46-caglayancerit",
      "46-dulkadiroglu",
      "46-onikisubat",
      "46-pazarcik",
      "46-turkoglu"
    ]
  },
  {
    "id": "46-2",
    "name": "Kahramanmaraş 2. Bölge",
    "ilId": "46",
    "mpCount": 3,
    "ilceIds": [
      "46-afsin",
      "46-andirin",
      "46-ekinozu",
      "46-elbistan",
      "46-goksun",
      "46-nurhak"
    ]
  },
  {
    "id": "47",
    "name": "Mardin",
    "ilId": "47",
    "mpCount": 5,
    "ilceIds": [
      "47-artuklu",
      "47-dargecit",
      "47-derik",
      "47-kiziltepe",
      "47-mazidagi",
      "47-midyat",
      "47-nusaybin",
      "47-omerli",
      "47-savur",
      "47-yesilli"
    ]
  },
  {
    "id": "48",
    "name": "Muğla",
    "ilId": "48",
    "mpCount": 5,
    "ilceIds": [
      "48-bodrum",
      "48-dalaman",
      "48-datca",
      "48-fethiye",
      "48-kavaklidere",
      "48-koycegiz",
      "48-marmaris",
      "48-mentese",
      "48-milas",
      "48-ortaca",
      "48-seydikemer",
      "48-ula",
      "48-yatagan"
    ]
  },
  {
    "id": "49",
    "name": "Muş",
    "ilId": "49",
    "mpCount": 3,
    "ilceIds": [
      "49-bulanik",
      "49-haskoy",
      "49-korkut",
      "49-malazgirt",
      "49-merkez",
      "49-varto"
    ]
  },
  {
    "id": "50",
    "name": "Nevşehir",
    "ilId": "50",
    "mpCount": 3,
    "ilceIds": [
      "50-acigol",
      "50-avanos",
      "50-derinkuyu",
      "50-gulsehir",
      "50-hacibektas",
      "50-kozakli",
      "50-merkez",
      "50-urgup"
    ]
  },
  {
    "id": "51",
    "name": "Niğde",
    "ilId": "51",
    "mpCount": 3,
    "ilceIds": [
      "51-altunhisar",
      "51-bor",
      "51-camardi",
      "51-ciftlik",
      "51-merkez",
      "51-ulukisla"
    ]
  },
  {
    "id": "52",
    "name": "Ordu",
    "ilId": "52",
    "mpCount": 6,
    "ilceIds": [
      "52-akkus",
      "52-altinordu",
      "52-aybasti",
      "52-camas",
      "52-catalpinar",
      "52-caybasi",
      "52-fatsa",
      "52-golkoy",
      "52-gulyali",
      "52-gurgentepe",
      "52-i-kizce",
      "52-kabaduz",
      "52-kabatas",
      "52-korgan",
      "52-kumru",
      "52-mesudiye",
      "52-persembe",
      "52-ulubey",
      "52-unye"
    ]
  },
  {
    "id": "53",
    "name": "Rize",
    "ilId": "53",
    "mpCount": 3,
    "ilceIds": [
      "53-ardesen",
      "53-camlihemsin",
      "53-cayeli",
      "53-derepazari",
      "53-findikli",
      "53-guneysu",
      "53-hemsin",
      "53-i-kizdere",
      "53-i-yidere",
      "53-kalkandere",
      "53-merkez",
      "53-pazar"
    ]
  },
  {
    "id": "54",
    "name": "Sakarya",
    "ilId": "54",
    "mpCount": 6,
    "ilceIds": [
      "54-adapazari",
      "54-akyazi",
      "54-arifiye",
      "54-erenler",
      "54-ferizli",
      "54-geyve",
      "54-hendek",
      "54-karapurcek",
      "54-karasu",
      "54-kaynarca",
      "54-kocaali",
      "54-pamukova",
      "54-sapanca",
      "54-serdivan",
      "54-sogutlu",
      "54-tarakli"
    ]
  },
  {
    "id": "55-1",
    "name": "Samsun 1. Bölge",
    "ilId": "55",
    "mpCount": 6,
    "ilceIds": [
      "55-asarcik",
      "55-atakum",
      "55-ayvacik",
      "55-canik",
      "55-carsamba",
      "55-i-lkadim",
      "55-kavak",
      "55-ladik",
      "55-salipazari",
      "55-tekkekoy",
      "55-terme"
    ]
  },
  {
    "id": "55-2",
    "name": "Samsun 2. Bölge",
    "ilId": "55",
    "mpCount": 3,
    "ilceIds": [
      "55-19-mayis",
      "55-alacam",
      "55-bafra",
      "55-havza",
      "55-vezirkopru",
      "55-yakakent"
    ]
  },
  {
    "id": "56",
    "name": "Siirt",
    "ilId": "56",
    "mpCount": 3,
    "ilceIds": [
      "56-baykan",
      "56-eruh",
      "56-kurtalan",
      "56-merkez",
      "56-pervari",
      "56-sirvan",
      "56-tillo"
    ]
  },
  {
    "id": "57",
    "name": "Sinop",
    "ilId": "57",
    "mpCount": 3,
    "ilceIds": [
      "57-ayancik",
      "57-boyabat",
      "57-dikmen",
      "57-duragan",
      "57-erfelek",
      "57-gerze",
      "57-merkez",
      "57-sarayduzu",
      "57-turkeli"
    ]
  },
  {
    "id": "58",
    "name": "Sivas",
    "ilId": "58",
    "mpCount": 6,
    "ilceIds": [
      "58-akincilar",
      "58-altinyayla",
      "58-divrigi",
      "58-dogansar",
      "58-gemerek",
      "58-golova",
      "58-gurun",
      "58-hafik",
      "58-i-mranli",
      "58-kangal",
      "58-koyulhisar",
      "58-merkez",
      "58-sarkisla",
      "58-susehri",
      "58-ulas",
      "58-yildizeli",
      "58-zara"
    ]
  },
  {
    "id": "59",
    "name": "Tekirdağ",
    "ilId": "59",
    "mpCount": 4,
    "ilceIds": [
      "59-cerkezkoy",
      "59-corlu",
      "59-ergene",
      "59-hayrabolu",
      "59-kapakli",
      "59-malkara",
      "59-marmaraereglisi",
      "59-muratli",
      "59-saray",
      "59-sarkoy",
      "59-suleymanpasa"
    ]
  },
  {
    "id": "60",
    "name": "Tokat",
    "ilId": "60",
    "mpCount": 6,
    "ilceIds": [
      "60-almus",
      "60-artova",
      "60-basciftlik",
      "60-erbaa",
      "60-merkez",
      "60-niksar",
      "60-pazar",
      "60-resadiye",
      "60-sulusaray",
      "60-turhal",
      "60-yesilyurt",
      "60-zile"
    ]
  },
  {
    "id": "61",
    "name": "Trabzon",
    "ilId": "61",
    "mpCount": 6,
    "ilceIds": [
      "61-akcaabat",
      "61-arakli",
      "61-arsin",
      "61-besikduzu",
      "61-carsibasi",
      "61-caykara",
      "61-dernekpazari",
      "61-duzkoy",
      "61-hayrat",
      "61-koprubasi",
      "61-macka",
      "61-of",
      "61-ortahisar",
      "61-salpazari",
      "61-surmene",
      "61-tonya",
      "61-vakfikebir",
      "61-yomra"
    ]
  },
  {
    "id": "62",
    "name": "Tunceli",
    "ilId": "62",
    "mpCount": 2,
    "ilceIds": [
      "62-cemisgezek",
      "62-hozat",
      "62-mazgirt",
      "62-merkez",
      "62-nazimiye",
      "62-ovacik",
      "62-pertek",
      "62-pulumur"
    ]
  },
  {
    "id": "63-1",
    "name": "Şanlıurfa 1. Bölge",
    "ilId": "63",
    "mpCount": 5,
    "ilceIds": [
      "63-birecik",
      "63-bozova",
      "63-eyyubiye",
      "63-halfeti",
      "63-haliliye",
      "63-karakopru",
      "63-suruc"
    ]
  },
  {
    "id": "63-2",
    "name": "Şanlıurfa 2. Bölge",
    "ilId": "63",
    "mpCount": 3,
    "ilceIds": [
      "63-akcakale",
      "63-ceylanpinar",
      "63-harran",
      "63-hilvan",
      "63-siverek",
      "63-viransehir"
    ]
  },
  {
    "id": "64",
    "name": "Uşak",
    "ilId": "64",
    "mpCount": 3,
    "ilceIds": [
      "64-banaz",
      "64-esme",
      "64-karahalli",
      "64-merkez",
      "64-sivasli",
      "64-ulubey"
    ]
  },
  {
    "id": "65",
    "name": "Van",
    "ilId": "65",
    "mpCount": 5,
    "ilceIds": [
      "65-bahcesaray",
      "65-baskale",
      "65-caldiran",
      "65-catak",
      "65-edremit",
      "65-ercis",
      "65-gevas",
      "65-gurpinar",
      "65-i-pekyolu",
      "65-muradiye",
      "65-ozalp",
      "65-saray",
      "65-tusba"
    ]
  },
  {
    "id": "66",
    "name": "Yozgat",
    "ilId": "66",
    "mpCount": 5,
    "ilceIds": [
      "66-akdagmadeni",
      "66-aydincik",
      "66-bogazliyan",
      "66-candir",
      "66-cayiralan",
      "66-cekerek",
      "66-kadisehri",
      "66-merkez",
      "66-saraykent",
      "66-sarikaya",
      "66-sefaatli",
      "66-sorgun",
      "66-yenifakili",
      "66-yerkoy"
    ]
  },
  {
    "id": "67-1",
    "name": "Zonguldak 1. Bölge",
    "ilId": "67",
    "mpCount": 4,
    "ilceIds": [
      "67-caycuma",
      "67-eregli",
      "67-kilimli",
      "67-kozlu",
      "67-merkez"
    ]
  },
  {
    "id": "67-2",
    "name": "Zonguldak 2. Bölge",
    "ilId": "67",
    "mpCount": 3,
    "ilceIds": [
      "67-alapli",
      "67-devrek",
      "67-gokcebey",
      "78-eflani",
      "78-merkez",
      "78-safranbolu",
      "78-yenice"
    ]
  },
  {
    "id": "68",
    "name": "Aksaray",
    "ilId": "68",
    "mpCount": 3,
    "ilceIds": [
      "68-agacoren",
      "68-eskil",
      "68-gulagac",
      "68-guzelyurt",
      "68-merkez",
      "68-ortakoy",
      "68-sariyahsi",
      "68-sultanhani"
    ]
  },
  {
    "id": "69",
    "name": "Bayburt",
    "ilId": "69",
    "mpCount": 2,
    "ilceIds": [
      "69-aydintepe",
      "69-demirozu",
      "69-merkez"
    ]
  },
  {
    "id": "70",
    "name": "Karaman",
    "ilId": "70",
    "mpCount": 2,
    "ilceIds": [
      "70-ayranci",
      "70-basyayla",
      "70-ermenek",
      "70-kazimkarabekir",
      "70-merkez",
      "70-sariveliler"
    ]
  },
  {
    "id": "71",
    "name": "Kırıkkale",
    "ilId": "71",
    "mpCount": 3,
    "ilceIds": [
      "71-bahsili",
      "71-baliseyh",
      "71-celebi",
      "71-delice",
      "71-karakecili",
      "71-keskin",
      "71-merkez",
      "71-sulakyurt",
      "71-yahsihan"
    ]
  },
  {
    "id": "72",
    "name": "Batman",
    "ilId": "72",
    "mpCount": 3,
    "ilceIds": [
      "72-besiri",
      "72-gercus",
      "72-hasankeyf",
      "72-kozluk",
      "72-merkez",
      "72-sason"
    ]
  },
  {
    "id": "73",
    "name": "Şırnak",
    "ilId": "73",
    "mpCount": 3,
    "ilceIds": [
      "73-beytussebap",
      "73-cizre",
      "73-guclukonak",
      "73-i-dil",
      "73-merkez",
      "73-silopi",
      "73-uludere"
    ]
  },
  {
    "id": "74",
    "name": "Bartın",
    "ilId": "74",
    "mpCount": 2,
    "ilceIds": [
      "74-amasra",
      "74-kurucasile",
      "74-merkez",
      "74-ulus"
    ]
  }
];

/** 1983 General Election (6 Nov 1983, Law 2839): 83 electoral circles covering all 973 modern ilce geometries (399 seated MPs incl. Bingol 2-seat vacancy) */
export const CUSTOM_DISTRICTS_1983: CustomDistrictSpec[] = [
  {
    "id": "01-1",
    "name": "Adana 1. Bölge",
    "ilId": "01",
    "mpCount": 7,
    "ilceIds": [
      "01-aladag",
      "01-cukurova",
      "01-feke",
      "01-karaisali",
      "01-karatas",
      "01-pozanti",
      "01-saimbeyli",
      "01-saricam",
      "01-seyhan",
      "01-tufanbeyli",
      "01-yuregir"
    ]
  },
  {
    "id": "01-2",
    "name": "Adana 2. Bölge",
    "ilId": "01",
    "mpCount": 5,
    "ilceIds": [
      "01-ceyhan",
      "01-i-mamoglu",
      "01-kozan",
      "01-yumurtalik",
      "80-bahce",
      "80-duzici",
      "80-hasanbeyli",
      "80-kadirli",
      "80-merkez",
      "80-sumbas",
      "80-toprakkale"
    ]
  },
  {
    "id": "02",
    "name": "Adıyaman",
    "ilId": "02",
    "mpCount": 4,
    "ilceIds": [
      "02-besni",
      "02-celikhan",
      "02-gerger",
      "02-golbasi",
      "02-kahta",
      "02-merkez",
      "02-samsat",
      "02-sincik",
      "02-tut"
    ]
  },
  {
    "id": "03",
    "name": "Afyonkarahisar",
    "ilId": "03",
    "mpCount": 5,
    "ilceIds": [
      "03-basmakci",
      "03-bayat",
      "03-bolvadin",
      "03-cay",
      "03-cobanlar",
      "03-dazkiri",
      "03-dinar",
      "03-emirdag",
      "03-evciler",
      "03-hocalar",
      "03-i-hsaniye",
      "03-i-scehisar",
      "03-kiziloren",
      "03-merkez",
      "03-sandikli",
      "03-sinanpasa",
      "03-suhut",
      "03-sultandagi"
    ]
  },
  {
    "id": "04",
    "name": "Ağrı",
    "ilId": "04",
    "mpCount": 4,
    "ilceIds": [
      "04-diyadin",
      "04-dogubayazit",
      "04-eleskirt",
      "04-hamur",
      "04-merkez",
      "04-patnos",
      "04-taslicay",
      "04-tutak"
    ]
  },
  {
    "id": "05",
    "name": "Amasya",
    "ilId": "05",
    "mpCount": 4,
    "ilceIds": [
      "05-goynucek",
      "05-gumushacikoy",
      "05-hamamozu",
      "05-merkez",
      "05-merzifon",
      "05-suluova",
      "05-tasova"
    ]
  },
  {
    "id": "06-1",
    "name": "Ankara 1. Bölge",
    "ilId": "06",
    "mpCount": 7,
    "ilceIds": [
      "06-cankaya",
      "06-golbasi",
      "06-mamak"
    ]
  },
  {
    "id": "06-2",
    "name": "Ankara 2. Bölge",
    "ilId": "06",
    "mpCount": 6,
    "ilceIds": [
      "06-ayas",
      "06-beypazari",
      "06-camlidere",
      "06-gudul",
      "06-haymana",
      "06-kizilcahamam",
      "06-nallihan",
      "06-polatli",
      "06-yenimahalle"
    ]
  },
  {
    "id": "06-3",
    "name": "Ankara 3. Bölge",
    "ilId": "06",
    "mpCount": 5,
    "ilceIds": [
      "06-altindag",
      "06-kecioren",
      "06-pursaklar"
    ]
  },
  {
    "id": "06-4",
    "name": "Ankara 4. Bölge",
    "ilId": "06",
    "mpCount": 4,
    "ilceIds": [
      "06-akyurt",
      "06-bala",
      "06-cubuk",
      "06-elmadag",
      "06-etimesgut",
      "06-evren",
      "06-kahramankazan",
      "06-kalecik",
      "06-sereflikochisar",
      "06-sincan",
      "68-agacoren",
      "68-sariyahsi",
      "71-bahsili",
      "71-baliseyh",
      "71-celebi",
      "71-delice",
      "71-karakecili",
      "71-keskin",
      "71-merkez",
      "71-sulakyurt",
      "71-yahsihan"
    ]
  },
  {
    "id": "07",
    "name": "Antalya",
    "ilId": "07",
    "mpCount": 7,
    "ilceIds": [
      "07-akseki",
      "07-aksu",
      "07-alanya",
      "07-demre",
      "07-dosemealti",
      "07-elmali",
      "07-finike",
      "07-gazipasa",
      "07-gundogmus",
      "07-i-bradi",
      "07-kas",
      "07-kemer",
      "07-kepez",
      "07-konyaalti",
      "07-korkuteli",
      "07-kumluca",
      "07-manavgat",
      "07-muratpasa",
      "07-serik"
    ]
  },
  {
    "id": "08",
    "name": "Artvin",
    "ilId": "08",
    "mpCount": 3,
    "ilceIds": [
      "08-ardanuc",
      "08-arhavi",
      "08-borcka",
      "08-hopa",
      "08-kemalpasa",
      "08-merkez",
      "08-murgul",
      "08-savsat",
      "08-yusufeli"
    ]
  },
  {
    "id": "09",
    "name": "Aydın",
    "ilId": "09",
    "mpCount": 6,
    "ilceIds": [
      "09-bozdogan",
      "09-buharkent",
      "09-cine",
      "09-didim",
      "09-efeler",
      "09-germencik",
      "09-i-ncirliova",
      "09-karacasu",
      "09-karpuzlu",
      "09-kocarli",
      "09-kosk",
      "09-kusadasi",
      "09-kuyucak",
      "09-nazilli",
      "09-soke",
      "09-sultanhisar",
      "09-yenipazar"
    ]
  },
  {
    "id": "10",
    "name": "Balıkesir",
    "ilId": "10",
    "mpCount": 7,
    "ilceIds": [
      "10-altieylul",
      "10-ayvalik",
      "10-balya",
      "10-bandirma",
      "10-bigadic",
      "10-burhaniye",
      "10-dursunbey",
      "10-edremit",
      "10-erdek",
      "10-gomec",
      "10-gonen",
      "10-havran",
      "10-i-vrindi",
      "10-karesi",
      "10-kepsut",
      "10-manyas",
      "10-marmara",
      "10-savastepe",
      "10-sindirgi",
      "10-susurluk"
    ]
  },
  {
    "id": "11",
    "name": "Bilecik",
    "ilId": "11",
    "mpCount": 2,
    "ilceIds": [
      "11-bozuyuk",
      "11-golpazari",
      "11-i-nhisar",
      "11-merkez",
      "11-osmaneli",
      "11-pazaryeri",
      "11-sogut",
      "11-yenipazar"
    ]
  },
  {
    "id": "12",
    "name": "Bingöl",
    "ilId": "12",
    "mpCount": 2,
    "ilceIds": [
      "12-adakli",
      "12-genc",
      "12-karliova",
      "12-kigi",
      "12-merkez",
      "12-solhan",
      "12-yayladere",
      "12-yedisu"
    ]
  },
  {
    "id": "13",
    "name": "Bitlis",
    "ilId": "13",
    "mpCount": 3,
    "ilceIds": [
      "13-adilcevaz",
      "13-ahlat",
      "13-guroymak",
      "13-hizan",
      "13-merkez",
      "13-mutki",
      "13-tatvan"
    ]
  },
  {
    "id": "14",
    "name": "Bolu",
    "ilId": "14",
    "mpCount": 5,
    "ilceIds": [
      "14-dortdivan",
      "14-gerede",
      "14-goynuk",
      "14-kibriscik",
      "14-mengen",
      "14-merkez",
      "14-mudurnu",
      "14-seben",
      "14-yenicaga",
      "81-akcakoca",
      "81-cilimli",
      "81-cumayeri",
      "81-golyaka",
      "81-gumusova",
      "81-kaynasli",
      "81-merkez",
      "81-yigilca"
    ]
  },
  {
    "id": "15",
    "name": "Burdur",
    "ilId": "15",
    "mpCount": 3,
    "ilceIds": [
      "15-aglasun",
      "15-altinyayla",
      "15-bucak",
      "15-cavdir",
      "15-celtikci",
      "15-golhisar",
      "15-karamanli",
      "15-kemer",
      "15-merkez",
      "15-tefenni",
      "15-yesilova"
    ]
  },
  {
    "id": "16-1",
    "name": "Bursa 1. Bölge",
    "ilId": "16",
    "mpCount": 7,
    "ilceIds": [
      "16-gursu",
      "16-karacabey",
      "16-kestel",
      "16-mudanya",
      "16-mustafakemalpasa",
      "16-nilufer",
      "16-osmangazi",
      "16-yildirim"
    ]
  },
  {
    "id": "16-2",
    "name": "Bursa 2. Bölge",
    "ilId": "16",
    "mpCount": 3,
    "ilceIds": [
      "16-buyukorhan",
      "16-gemlik",
      "16-harmancik",
      "16-i-negol",
      "16-i-znik",
      "16-keles",
      "16-orhaneli",
      "16-orhangazi",
      "16-yenisehir",
      "77-armutlu"
    ]
  },
  {
    "id": "17",
    "name": "Çanakkale",
    "ilId": "17",
    "mpCount": 4,
    "ilceIds": [
      "17-ayvacik",
      "17-bayramic",
      "17-biga",
      "17-bozcaada",
      "17-can",
      "17-eceabat",
      "17-ezine",
      "17-gelibolu",
      "17-gokceada",
      "17-lapseki",
      "17-merkez",
      "17-yenice"
    ]
  },
  {
    "id": "18",
    "name": "Çankırı",
    "ilId": "18",
    "mpCount": 3,
    "ilceIds": [
      "18-atkaracalar",
      "18-bayramoren",
      "18-cerkes",
      "18-eldivan",
      "18-ilgaz",
      "18-kizilirmak",
      "18-korgun",
      "18-kursunlu",
      "18-merkez",
      "18-orta",
      "18-sabanozu",
      "18-yaprakli",
      "78-eskipazar",
      "78-ovacik"
    ]
  },
  {
    "id": "19",
    "name": "Çorum",
    "ilId": "19",
    "mpCount": 5,
    "ilceIds": [
      "19-alaca",
      "19-bayat",
      "19-bogazkale",
      "19-dodurga",
      "19-i-skilip",
      "19-kargi",
      "19-lacin",
      "19-mecitozu",
      "19-merkez",
      "19-oguzlar",
      "19-ortakoy",
      "19-osmancik",
      "19-sungurlu",
      "19-ugurludag"
    ]
  },
  {
    "id": "20",
    "name": "Denizli",
    "ilId": "20",
    "mpCount": 5,
    "ilceIds": [
      "20-acipayam",
      "20-babadag",
      "20-baklan",
      "20-bekilli",
      "20-beyagac",
      "20-bozkurt",
      "20-buldan",
      "20-cal",
      "20-cameli",
      "20-cardak",
      "20-civril",
      "20-guney",
      "20-honaz",
      "20-kale",
      "20-merkezefendi",
      "20-pamukkale",
      "20-saraykoy",
      "20-serinhisar",
      "20-tavas"
    ]
  },
  {
    "id": "21",
    "name": "Diyarbakır",
    "ilId": "21",
    "mpCount": 7,
    "ilceIds": [
      "21-baglar",
      "21-bismil",
      "21-cermik",
      "21-cinar",
      "21-cungus",
      "21-dicle",
      "21-egil",
      "21-ergani",
      "21-hani",
      "21-hazro",
      "21-kayapinar",
      "21-kocakoy",
      "21-kulp",
      "21-lice",
      "21-silvan",
      "21-sur",
      "21-yenisehir"
    ]
  },
  {
    "id": "22",
    "name": "Edirne",
    "ilId": "22",
    "mpCount": 4,
    "ilceIds": [
      "22-enez",
      "22-havsa",
      "22-i-psala",
      "22-kesan",
      "22-lalapasa",
      "22-meric",
      "22-merkez",
      "22-suloglu",
      "22-uzunkopru"
    ]
  },
  {
    "id": "23",
    "name": "Elazığ",
    "ilId": "23",
    "mpCount": 4,
    "ilceIds": [
      "23-agin",
      "23-alacakaya",
      "23-aricak",
      "23-baskil",
      "23-karakocan",
      "23-keban",
      "23-kovancilar",
      "23-maden",
      "23-merkez",
      "23-palu",
      "23-sivrice"
    ]
  },
  {
    "id": "24",
    "name": "Erzincan",
    "ilId": "24",
    "mpCount": 3,
    "ilceIds": [
      "24-cayirli",
      "24-i-lic",
      "24-kemah",
      "24-kemaliye",
      "24-merkez",
      "24-otlukbeli",
      "24-refahiye",
      "24-tercan",
      "24-uzumlu"
    ]
  },
  {
    "id": "25",
    "name": "Erzurum",
    "ilId": "25",
    "mpCount": 7,
    "ilceIds": [
      "25-askale",
      "25-aziziye",
      "25-cat",
      "25-hinis",
      "25-horasan",
      "25-i-spir",
      "25-karacoban",
      "25-karayazi",
      "25-koprukoy",
      "25-narman",
      "25-oltu",
      "25-olur",
      "25-palandoken",
      "25-pasinler",
      "25-pazaryolu",
      "25-senkaya",
      "25-tekman",
      "25-tortum",
      "25-uzundere",
      "25-yakutiye"
    ]
  },
  {
    "id": "26",
    "name": "Eskişehir",
    "ilId": "26",
    "mpCount": 5,
    "ilceIds": [
      "26-alpu",
      "26-beylikova",
      "26-cifteler",
      "26-gunyuzu",
      "26-han",
      "26-i-nonu",
      "26-mahmudiye",
      "26-mihalgazi",
      "26-mihaliccik",
      "26-odunpazari",
      "26-saricakaya",
      "26-seyitgazi",
      "26-sivrihisar",
      "26-tepebasi"
    ]
  },
  {
    "id": "27",
    "name": "Gaziantep",
    "ilId": "27",
    "mpCount": 7,
    "ilceIds": [
      "27-araban",
      "27-i-slahiye",
      "27-karkamis",
      "27-nizip",
      "27-nurdagi",
      "27-oguzeli",
      "27-sahinbey",
      "27-sehitkamil",
      "27-yavuzeli",
      "79-elbeyli",
      "79-merkez",
      "79-musabeyli",
      "79-polateli"
    ]
  },
  {
    "id": "28",
    "name": "Giresun",
    "ilId": "28",
    "mpCount": 5,
    "ilceIds": [
      "28-alucra",
      "28-bulancak",
      "28-camoluk",
      "28-canakci",
      "28-dereli",
      "28-dogankent",
      "28-espiye",
      "28-eynesil",
      "28-gorele",
      "28-guce",
      "28-kesap",
      "28-merkez",
      "28-piraziz",
      "28-sebinkarahisar",
      "28-tirebolu",
      "28-yaglidere"
    ]
  },
  {
    "id": "29",
    "name": "Gümüşhane",
    "ilId": "29",
    "mpCount": 3,
    "ilceIds": [
      "29-kelkit",
      "29-kose",
      "29-kurtun",
      "29-merkez",
      "29-siran",
      "29-torul",
      "69-aydintepe",
      "69-demirozu",
      "69-merkez"
    ]
  },
  {
    "id": "30",
    "name": "Hakkari",
    "ilId": "30",
    "mpCount": 2,
    "ilceIds": [
      "30-cukurca",
      "30-derecik",
      "30-merkez",
      "30-semdinli",
      "30-yuksekova",
      "73-beytussebap",
      "73-uludere"
    ]
  },
  {
    "id": "31",
    "name": "Hatay",
    "ilId": "31",
    "mpCount": 7,
    "ilceIds": [
      "31-altinozu",
      "31-antakya",
      "31-arsuz",
      "31-belen",
      "31-defne",
      "31-dortyol",
      "31-erzin",
      "31-hassa",
      "31-i-skenderun",
      "31-kirikhan",
      "31-kumlu",
      "31-payas",
      "31-reyhanli",
      "31-samandag",
      "31-yayladagi"
    ]
  },
  {
    "id": "32",
    "name": "Isparta",
    "ilId": "32",
    "mpCount": 4,
    "ilceIds": [
      "32-aksu",
      "32-atabey",
      "32-egirdir",
      "32-gelendost",
      "32-gonen",
      "32-keciborlu",
      "32-merkez",
      "32-sarkikaraagac",
      "32-senirkent",
      "32-sutculer",
      "32-uluborlu",
      "32-yalvac",
      "32-yenisarbademli"
    ]
  },
  {
    "id": "33",
    "name": "Mersin",
    "ilId": "33",
    "mpCount": 7,
    "ilceIds": [
      "33-akdeniz",
      "33-anamur",
      "33-aydincik",
      "33-bozyazi",
      "33-camliyayla",
      "33-erdemli",
      "33-gulnar",
      "33-mezitli",
      "33-mut",
      "33-silifke",
      "33-tarsus",
      "33-toroslar",
      "33-yenisehir"
    ]
  },
  {
    "id": "34-1",
    "name": "İstanbul 1. Bölge",
    "ilId": "34",
    "mpCount": 5,
    "ilceIds": [
      "34-adalar",
      "34-atasehir",
      "34-kadikoy",
      "77-ciftlikkoy",
      "77-cinarcik",
      "77-merkez",
      "77-termal"
    ]
  },
  {
    "id": "34-2",
    "name": "İstanbul 2. Bölge",
    "ilId": "34",
    "mpCount": 7,
    "ilceIds": [
      "34-beykoz",
      "34-cekmekoy",
      "34-kartal",
      "34-maltepe",
      "34-pendik",
      "34-sancaktepe",
      "34-sile",
      "34-sultanbeyli",
      "34-tuzla",
      "34-umraniye",
      "34-uskudar"
    ]
  },
  {
    "id": "34-3",
    "name": "İstanbul 3. Bölge",
    "ilId": "34",
    "mpCount": 7,
    "ilceIds": [
      "34-avcilar",
      "34-bagcilar",
      "34-bahcelievler",
      "34-bakirkoy",
      "34-basaksehir",
      "34-esenler",
      "34-gungoren",
      "34-kucukcekmece",
      "34-silivri"
    ]
  },
  {
    "id": "34-4",
    "name": "İstanbul 4. Bölge",
    "ilId": "34",
    "mpCount": 5,
    "ilceIds": [
      "34-arnavutkoy",
      "34-beylikduzu",
      "34-buyukcekmece",
      "34-catalca",
      "34-esenyurt",
      "34-kagithane",
      "34-sariyer",
      "34-sisli"
    ]
  },
  {
    "id": "34-5",
    "name": "İstanbul 5. Bölge",
    "ilId": "34",
    "mpCount": 5,
    "ilceIds": [
      "34-besiktas",
      "34-beyoglu",
      "34-gaziosmanpasa",
      "34-sultangazi"
    ]
  },
  {
    "id": "34-6",
    "name": "İstanbul 6. Bölge",
    "ilId": "34",
    "mpCount": 7,
    "ilceIds": [
      "34-bayrampasa",
      "34-eyupsultan",
      "34-fatih",
      "34-zeytinburnu"
    ]
  },
  {
    "id": "35-1",
    "name": "İzmir 1. Bölge",
    "ilId": "35",
    "mpCount": 7,
    "ilceIds": [
      "35-balcova",
      "35-buca",
      "35-gaziemir",
      "35-guzelbahce",
      "35-karabaglar",
      "35-konak",
      "35-menderes",
      "35-narlidere",
      "35-seferihisar"
    ]
  },
  {
    "id": "35-2",
    "name": "İzmir 2. Bölge",
    "ilId": "35",
    "mpCount": 6,
    "ilceIds": [
      "35-aliaga",
      "35-bayrakli",
      "35-bergama",
      "35-bornova",
      "35-cesme",
      "35-cigli",
      "35-dikili",
      "35-foca",
      "35-karaburun",
      "35-karsiyaka",
      "35-kinik",
      "35-menemen",
      "35-urla"
    ]
  },
  {
    "id": "35-3",
    "name": "İzmir 3. Bölge",
    "ilId": "35",
    "mpCount": 3,
    "ilceIds": [
      "35-bayindir",
      "35-beydag",
      "35-kemalpasa",
      "35-kiraz",
      "35-odemis",
      "35-selcuk",
      "35-tire",
      "35-torbali"
    ]
  },
  {
    "id": "36",
    "name": "Kars",
    "ilId": "36",
    "mpCount": 6,
    "ilceIds": [
      "36-akyaka",
      "36-arpacay",
      "36-digor",
      "36-kagizman",
      "36-merkez",
      "36-sarikamis",
      "36-selim",
      "36-susuz",
      "75-cildir",
      "75-damal",
      "75-gole",
      "75-hanak",
      "75-merkez",
      "75-posof",
      "76-aralik",
      "76-karakoyunlu",
      "76-merkez",
      "76-tuzluca"
    ]
  },
  {
    "id": "37",
    "name": "Kastamonu",
    "ilId": "37",
    "mpCount": 4,
    "ilceIds": [
      "37-abana",
      "37-agli",
      "37-arac",
      "37-azdavay",
      "37-bozkurt",
      "37-catalzeytin",
      "37-cide",
      "37-daday",
      "37-devrekani",
      "37-doganyurt",
      "37-hanonu",
      "37-i-hsangazi",
      "37-i-nebolu",
      "37-kure",
      "37-merkez",
      "37-pinarbasi",
      "37-senpazar",
      "37-seydiler",
      "37-taskopru",
      "37-tosya"
    ]
  },
  {
    "id": "38",
    "name": "Kayseri",
    "ilId": "38",
    "mpCount": 7,
    "ilceIds": [
      "38-akkisla",
      "38-bunyan",
      "38-develi",
      "38-felahiye",
      "38-hacilar",
      "38-i-ncesu",
      "38-kocasinan",
      "38-melikgazi",
      "38-ozvatan",
      "38-pinarbasi",
      "38-sarioglan",
      "38-sariz",
      "38-talas",
      "38-tomarza",
      "38-yahyali",
      "38-yesilhisar"
    ]
  },
  {
    "id": "39",
    "name": "Kırklareli",
    "ilId": "39",
    "mpCount": 3,
    "ilceIds": [
      "39-babaeski",
      "39-demirkoy",
      "39-kofcaz",
      "39-luleburgaz",
      "39-merkez",
      "39-pehlivankoy",
      "39-pinarhisar",
      "39-vize"
    ]
  },
  {
    "id": "40",
    "name": "Kırşehir",
    "ilId": "40",
    "mpCount": 3,
    "ilceIds": [
      "40-akcakent",
      "40-akpinar",
      "40-boztepe",
      "40-cicekdagi",
      "40-kaman",
      "40-merkez",
      "40-mucur"
    ]
  },
  {
    "id": "41",
    "name": "Kocaeli",
    "ilId": "41",
    "mpCount": 5,
    "ilceIds": [
      "41-basiskele",
      "41-cayirova",
      "41-darica",
      "41-derince",
      "41-dilovasi",
      "41-gebze",
      "41-golcuk",
      "41-i-zmit",
      "41-kandira",
      "41-karamursel",
      "41-kartepe",
      "41-korfez",
      "77-altinova"
    ]
  },
  {
    "id": "42-1",
    "name": "Konya 1. Bölge",
    "ilId": "42",
    "mpCount": 7,
    "ilceIds": [
      "42-aksehir",
      "42-altinekin",
      "42-celtik",
      "42-cihanbeyli",
      "42-derbent",
      "42-doganhisar",
      "42-ilgin",
      "42-kadinhani",
      "42-karatay",
      "42-kulu",
      "42-meram",
      "42-sarayonu",
      "42-selcuklu",
      "42-tuzlukcu",
      "42-yunak"
    ]
  },
  {
    "id": "42-2",
    "name": "Konya 2. Bölge",
    "ilId": "42",
    "mpCount": 6,
    "ilceIds": [
      "42-ahirli",
      "42-akoren",
      "42-beysehir",
      "42-bozkir",
      "42-cumra",
      "42-derebucak",
      "42-emirgazi",
      "42-eregli",
      "42-guneysinir",
      "42-hadim",
      "42-halkapinar",
      "42-huyuk",
      "42-karapinar",
      "42-seydisehir",
      "42-taskent",
      "42-yalihuyuk",
      "70-ayranci",
      "70-basyayla",
      "70-ermenek",
      "70-kazimkarabekir",
      "70-merkez",
      "70-sariveliler"
    ]
  },
  {
    "id": "43",
    "name": "Kütahya",
    "ilId": "43",
    "mpCount": 5,
    "ilceIds": [
      "43-altintas",
      "43-aslanapa",
      "43-cavdarhisar",
      "43-domanic",
      "43-dumlupinar",
      "43-emet",
      "43-gediz",
      "43-hisarcik",
      "43-merkez",
      "43-pazarlar",
      "43-saphane",
      "43-simav",
      "43-tavsanli"
    ]
  },
  {
    "id": "44",
    "name": "Malatya",
    "ilId": "44",
    "mpCount": 6,
    "ilceIds": [
      "44-akcadag",
      "44-arapgir",
      "44-arguvan",
      "44-battalgazi",
      "44-darende",
      "44-dogansehir",
      "44-doganyol",
      "44-hekimhan",
      "44-kale",
      "44-kuluncak",
      "44-puturge",
      "44-yazihan",
      "44-yesilyurt"
    ]
  },
  {
    "id": "45-1",
    "name": "Manisa 1. Bölge",
    "ilId": "45",
    "mpCount": 5,
    "ilceIds": [
      "45-ahmetli",
      "45-alasehir",
      "45-salihli",
      "45-sarigol",
      "45-saruhanli",
      "45-sehzadeler",
      "45-soma",
      "45-turgutlu",
      "45-yunusemre"
    ]
  },
  {
    "id": "45-2",
    "name": "Manisa 2. Bölge",
    "ilId": "45",
    "mpCount": 3,
    "ilceIds": [
      "45-akhisar",
      "45-demirci",
      "45-golmarmara",
      "45-gordes",
      "45-kirkagac",
      "45-koprubasi",
      "45-kula",
      "45-selendi"
    ]
  },
  {
    "id": "46",
    "name": "Kahramanmaraş",
    "ilId": "46",
    "mpCount": 6,
    "ilceIds": [
      "46-afsin",
      "46-andirin",
      "46-caglayancerit",
      "46-dulkadiroglu",
      "46-ekinozu",
      "46-elbistan",
      "46-goksun",
      "46-nurhak",
      "46-onikisubat",
      "46-pazarcik",
      "46-turkoglu"
    ]
  },
  {
    "id": "47",
    "name": "Mardin",
    "ilId": "47",
    "mpCount": 5,
    "ilceIds": [
      "47-artuklu",
      "47-dargecit",
      "47-derik",
      "47-kiziltepe",
      "47-mazidagi",
      "47-midyat",
      "47-nusaybin",
      "47-omerli",
      "47-savur",
      "47-yesilli",
      "72-gercus",
      "72-hasankeyf",
      "73-cizre",
      "73-i-dil",
      "73-silopi"
    ]
  },
  {
    "id": "48",
    "name": "Muğla",
    "ilId": "48",
    "mpCount": 4,
    "ilceIds": [
      "48-bodrum",
      "48-dalaman",
      "48-datca",
      "48-fethiye",
      "48-kavaklidere",
      "48-koycegiz",
      "48-marmaris",
      "48-mentese",
      "48-milas",
      "48-ortaca",
      "48-seydikemer",
      "48-ula",
      "48-yatagan"
    ]
  },
  {
    "id": "49",
    "name": "Muş",
    "ilId": "49",
    "mpCount": 3,
    "ilceIds": [
      "49-bulanik",
      "49-haskoy",
      "49-korkut",
      "49-malazgirt",
      "49-merkez",
      "49-varto"
    ]
  },
  {
    "id": "50",
    "name": "Nevşehir",
    "ilId": "50",
    "mpCount": 3,
    "ilceIds": [
      "50-acigol",
      "50-avanos",
      "50-derinkuyu",
      "50-gulsehir",
      "50-hacibektas",
      "50-kozakli",
      "50-merkez",
      "50-urgup"
    ]
  },
  {
    "id": "51",
    "name": "Niğde",
    "ilId": "51",
    "mpCount": 5,
    "ilceIds": [
      "51-altunhisar",
      "51-bor",
      "51-camardi",
      "51-ciftlik",
      "51-merkez",
      "51-ulukisla",
      "68-eskil",
      "68-gulagac",
      "68-guzelyurt",
      "68-merkez",
      "68-ortakoy",
      "68-sultanhani"
    ]
  },
  {
    "id": "52",
    "name": "Ordu",
    "ilId": "52",
    "mpCount": 6,
    "ilceIds": [
      "52-akkus",
      "52-altinordu",
      "52-aybasti",
      "52-camas",
      "52-catalpinar",
      "52-caybasi",
      "52-fatsa",
      "52-golkoy",
      "52-gulyali",
      "52-gurgentepe",
      "52-i-kizce",
      "52-kabaduz",
      "52-kabatas",
      "52-korgan",
      "52-kumru",
      "52-mesudiye",
      "52-persembe",
      "52-ulubey",
      "52-unye"
    ]
  },
  {
    "id": "53",
    "name": "Rize",
    "ilId": "53",
    "mpCount": 4,
    "ilceIds": [
      "53-ardesen",
      "53-camlihemsin",
      "53-cayeli",
      "53-derepazari",
      "53-findikli",
      "53-guneysu",
      "53-hemsin",
      "53-i-kizdere",
      "53-i-yidere",
      "53-kalkandere",
      "53-merkez",
      "53-pazar"
    ]
  },
  {
    "id": "54",
    "name": "Sakarya",
    "ilId": "54",
    "mpCount": 5,
    "ilceIds": [
      "54-adapazari",
      "54-akyazi",
      "54-arifiye",
      "54-erenler",
      "54-ferizli",
      "54-geyve",
      "54-hendek",
      "54-karapurcek",
      "54-karasu",
      "54-kaynarca",
      "54-kocaali",
      "54-pamukova",
      "54-sapanca",
      "54-serdivan",
      "54-sogutlu",
      "54-tarakli"
    ]
  },
  {
    "id": "55-1",
    "name": "Samsun 1. Bölge",
    "ilId": "55",
    "mpCount": 5,
    "ilceIds": [
      "55-atakum",
      "55-ayvacik",
      "55-canik",
      "55-carsamba",
      "55-i-lkadim",
      "55-salipazari",
      "55-tekkekoy",
      "55-terme"
    ]
  },
  {
    "id": "55-2",
    "name": "Samsun 2. Bölge",
    "ilId": "55",
    "mpCount": 3,
    "ilceIds": [
      "55-19-mayis",
      "55-alacam",
      "55-asarcik",
      "55-bafra",
      "55-havza",
      "55-kavak",
      "55-ladik",
      "55-vezirkopru",
      "55-yakakent"
    ]
  },
  {
    "id": "56",
    "name": "Siirt",
    "ilId": "56",
    "mpCount": 4,
    "ilceIds": [
      "56-baykan",
      "56-eruh",
      "56-kurtalan",
      "56-merkez",
      "56-pervari",
      "56-sirvan",
      "56-tillo",
      "72-besiri",
      "72-kozluk",
      "72-merkez",
      "72-sason",
      "73-guclukonak",
      "73-merkez"
    ]
  },
  {
    "id": "57",
    "name": "Sinop",
    "ilId": "57",
    "mpCount": 3,
    "ilceIds": [
      "57-ayancik",
      "57-boyabat",
      "57-dikmen",
      "57-duragan",
      "57-erfelek",
      "57-gerze",
      "57-merkez",
      "57-sarayduzu",
      "57-turkeli"
    ]
  },
  {
    "id": "58",
    "name": "Sivas",
    "ilId": "58",
    "mpCount": 7,
    "ilceIds": [
      "58-akincilar",
      "58-altinyayla",
      "58-divrigi",
      "58-dogansar",
      "58-gemerek",
      "58-golova",
      "58-gurun",
      "58-hafik",
      "58-i-mranli",
      "58-kangal",
      "58-koyulhisar",
      "58-merkez",
      "58-sarkisla",
      "58-susehri",
      "58-ulas",
      "58-yildizeli",
      "58-zara"
    ]
  },
  {
    "id": "59",
    "name": "Tekirdağ",
    "ilId": "59",
    "mpCount": 4,
    "ilceIds": [
      "59-cerkezkoy",
      "59-corlu",
      "59-ergene",
      "59-hayrabolu",
      "59-kapakli",
      "59-malkara",
      "59-marmaraereglisi",
      "59-muratli",
      "59-saray",
      "59-sarkoy",
      "59-suleymanpasa"
    ]
  },
  {
    "id": "60",
    "name": "Tokat",
    "ilId": "60",
    "mpCount": 6,
    "ilceIds": [
      "60-almus",
      "60-artova",
      "60-basciftlik",
      "60-erbaa",
      "60-merkez",
      "60-niksar",
      "60-pazar",
      "60-resadiye",
      "60-sulusaray",
      "60-turhal",
      "60-yesilyurt",
      "60-zile"
    ]
  },
  {
    "id": "61",
    "name": "Trabzon",
    "ilId": "61",
    "mpCount": 6,
    "ilceIds": [
      "61-akcaabat",
      "61-arakli",
      "61-arsin",
      "61-besikduzu",
      "61-carsibasi",
      "61-caykara",
      "61-dernekpazari",
      "61-duzkoy",
      "61-hayrat",
      "61-koprubasi",
      "61-macka",
      "61-of",
      "61-ortahisar",
      "61-salpazari",
      "61-surmene",
      "61-tonya",
      "61-vakfikebir",
      "61-yomra"
    ]
  },
  {
    "id": "62",
    "name": "Tunceli",
    "ilId": "62",
    "mpCount": 2,
    "ilceIds": [
      "62-cemisgezek",
      "62-hozat",
      "62-mazgirt",
      "62-merkez",
      "62-nazimiye",
      "62-ovacik",
      "62-pertek",
      "62-pulumur"
    ]
  },
  {
    "id": "63",
    "name": "Şanlıurfa",
    "ilId": "63",
    "mpCount": 5,
    "ilceIds": [
      "63-akcakale",
      "63-birecik",
      "63-bozova",
      "63-ceylanpinar",
      "63-eyyubiye",
      "63-halfeti",
      "63-haliliye",
      "63-harran",
      "63-hilvan",
      "63-karakopru",
      "63-siverek",
      "63-suruc",
      "63-viransehir"
    ]
  },
  {
    "id": "64",
    "name": "Uşak",
    "ilId": "64",
    "mpCount": 3,
    "ilceIds": [
      "64-banaz",
      "64-esme",
      "64-karahalli",
      "64-merkez",
      "64-sivasli",
      "64-ulubey"
    ]
  },
  {
    "id": "65",
    "name": "Van",
    "ilId": "65",
    "mpCount": 4,
    "ilceIds": [
      "65-bahcesaray",
      "65-baskale",
      "65-caldiran",
      "65-catak",
      "65-edremit",
      "65-ercis",
      "65-gevas",
      "65-gurpinar",
      "65-i-pekyolu",
      "65-muradiye",
      "65-ozalp",
      "65-saray",
      "65-tusba"
    ]
  },
  {
    "id": "66",
    "name": "Yozgat",
    "ilId": "66",
    "mpCount": 5,
    "ilceIds": [
      "66-akdagmadeni",
      "66-aydincik",
      "66-bogazliyan",
      "66-candir",
      "66-cayiralan",
      "66-cekerek",
      "66-kadisehri",
      "66-merkez",
      "66-saraykent",
      "66-sarikaya",
      "66-sefaatli",
      "66-sorgun",
      "66-yenifakili",
      "66-yerkoy"
    ]
  },
  {
    "id": "67-1",
    "name": "Zonguldak 1. Bölge",
    "ilId": "67",
    "mpCount": 4,
    "ilceIds": [
      "67-alapli",
      "67-caycuma",
      "67-eregli",
      "67-kilimli",
      "67-kozlu",
      "67-merkez"
    ]
  },
  {
    "id": "67-2",
    "name": "Zonguldak 2. Bölge",
    "ilId": "67",
    "mpCount": 4,
    "ilceIds": [
      "67-devrek",
      "67-gokcebey",
      "74-amasra",
      "74-kurucasile",
      "74-merkez",
      "74-ulus",
      "78-eflani",
      "78-merkez",
      "78-safranbolu",
      "78-yenice"
    ]
  }
];
