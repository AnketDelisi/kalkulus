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
