export type LogoCatalogCategory = 'current' | 'historical' | 'kktc' | 'other';

export interface LogoCatalogEntry {
  id: string;
  logoUrl: string;
  shortLabel: string;
  nameTr: string;
  nameEn: string;
  category: LogoCatalogCategory;
  keywords: string;
}

export const LOGO_CATALOG: readonly LogoCatalogEntry[] = [
  // Current Parties (21)
  { id: 'AKP', logoUrl: 'logos/AKP.svg', shortLabel: 'AKP', nameTr: 'Adalet ve Kalkınma Partisi', nameEn: 'AK Party', category: 'current', keywords: 'ak parti akp ampul' },
  { id: 'CHP', logoUrl: 'logos/CHP.svg', shortLabel: 'CHP', nameTr: 'Cumhuriyet Halk Partisi', nameEn: 'CHP', category: 'current', keywords: 'chp altı ok altılı' },
  { id: 'YENI', logoUrl: 'logos/YENI.svg', shortLabel: 'YENİ', nameTr: 'Yeni / Ortak Liste Amblemi', nameEn: 'New / Joint Emblem', category: 'current', keywords: 'yeni yeni parti' },
  { id: 'YENI2', logoUrl: 'logos/YENI2.svg', shortLabel: 'YENİ DEĞİŞİM', nameTr: 'Yeni Değişim Partisi', nameEn: 'New Change Party', category: 'current', keywords: 'yeni değişim partisi yeni2 ydp' },
  { id: 'MHP', logoUrl: 'logos/MHP.svg', shortLabel: 'MHP', nameTr: 'Milliyetçi Hareket Partisi', nameEn: 'MHP', category: 'current', keywords: 'mhp üç hilal' },
  { id: 'DEM', logoUrl: 'logos/DEM.svg', shortLabel: 'DEM', nameTr: 'DEM Parti', nameEn: 'DEM Party', category: 'current', keywords: 'dem halkların eşitlik ysp' },
  { id: 'IYI', logoUrl: 'logos/IYI.svg', shortLabel: 'İYİ', nameTr: 'İYİ Parti', nameEn: 'İYİ Party', category: 'current', keywords: 'iyi parti güneş' },
  { id: 'YRP', logoUrl: 'logos/YRP.svg', shortLabel: 'YRP', nameTr: 'Yeniden Refah Partisi', nameEn: 'New Welfare Party', category: 'current', keywords: 'yrp yeniden refah' },
  { id: 'SAADET', logoUrl: 'logos/SAADET.svg', shortLabel: 'SAADET', nameTr: 'Saadet Partisi', nameEn: 'Felicity Party', category: 'current', keywords: 'saadet sp hilal' },
  { id: 'HUDAPAR', logoUrl: 'logos/HUDAPAR.svg', shortLabel: 'HÜDA PAR', nameTr: 'Hür Dava Partisi', nameEn: 'HÜDA PAR', category: 'current', keywords: 'hüda par hudapar' },
  { id: 'A', logoUrl: 'logos/A.svg', shortLabel: 'ANAHTAR', nameTr: 'Anahtar Parti', nameEn: 'Key Party', category: 'current', keywords: 'anahtar a parti ağıralioğlu' },
  { id: 'ZP', logoUrl: 'logos/ZP.svg', shortLabel: 'ZAFER', nameTr: 'Zafer Partisi', nameEn: 'Victory Party', category: 'current', keywords: 'zafer zp özdağ' },
  { id: 'TIP', logoUrl: 'logos/TIP.svg', shortLabel: 'TİP', nameTr: 'Türkiye İşçi Partisi', nameEn: "Workers' Party of Turkey", category: 'current', keywords: 'tip işçi yıldız başak' },
  { id: 'BBP', logoUrl: 'logos/BBP.svg', shortLabel: 'BBP', nameTr: 'Büyük Birlik Partisi', nameEn: 'Great Unity Party', category: 'current', keywords: 'bbp büyük birlik' },
  { id: 'DEVA', logoUrl: 'logos/DEVA.svg', shortLabel: 'DEVA', nameTr: 'DEVA Partisi', nameEn: 'DEVA Party', category: 'current', keywords: 'deva demokrasi ve atılım' },
  { id: 'DP', logoUrl: 'logos/DP.svg', shortLabel: 'DP', nameTr: 'Demokrat Parti', nameEn: 'Democrat Party', category: 'current', keywords: 'dp demokrat kırat' },
  { id: 'MP', logoUrl: 'logos/MP.svg', shortLabel: 'MP', nameTr: 'Memleket Partisi', nameEn: 'Homeland Party', category: 'current', keywords: 'memleket mp ince' },
  { id: 'TKP', logoUrl: 'logos/TKP.svg', shortLabel: 'TKP', nameTr: 'Türkiye Komünist Partisi', nameEn: 'Communist Party of Turkey', category: 'current', keywords: 'tkp komünist' },
  { id: 'BTP', logoUrl: 'logos/BTP.svg', shortLabel: 'BTP', nameTr: 'Bağımsız Türkiye Partisi', nameEn: 'Independent Turkey Party', category: 'current', keywords: 'btp bağımsız türkiye' },
  { id: 'VP', logoUrl: 'logos/VP.svg', shortLabel: 'VATAN', nameTr: 'Vatan Partisi', nameEn: 'Patriotic Party', category: 'current', keywords: 'vatan vp perinçek' },
  { id: 'ABP', logoUrl: 'logos/ABP.svg', shortLabel: 'ABP', nameTr: 'Anadolu Birliği Partisi', nameEn: 'Anatolian Union Party', category: 'current', keywords: 'abp anadolu birliği el sıkışma tokalaşma' },

  // Historical Parties (36)
  { id: 'AP', logoUrl: 'logos/AP.svg', shortLabel: 'AP', nameTr: 'Adalet Partisi', nameEn: 'Justice Party', category: 'historical', keywords: 'ap adalet kırat 1961 1977' },
  { id: 'DYP', logoUrl: 'logos/DYP.svg', shortLabel: 'DYP', nameTr: 'Doğru Yol Partisi', nameEn: 'True Path Party', category: 'historical', keywords: 'dyp doğru yol kırat 1987 2002' },
  { id: 'ANAP', logoUrl: 'logos/ANAP.svg', shortLabel: 'ANAP', nameTr: 'Anavatan Partisi', nameEn: 'Motherland Party', category: 'historical', keywords: 'anap anavatan arı 1983 1999' },
  { id: 'SHP', logoUrl: 'logos/SHP.svg', shortLabel: 'SHP', nameTr: 'Sosyaldemokrat Halkçı Parti', nameEn: 'SHP', category: 'historical', keywords: 'shp sosyaldemokrat 1987 1991' },
  { id: 'SHP2004', logoUrl: 'logos/SHP2004.svg', shortLabel: 'SHP (2004)', nameTr: 'Sosyaldemokrat Halk Partisi (2004)', nameEn: "Social Democratic People's Party (2004)", category: 'historical', keywords: 'shp dehap 2004 yerel' },
  { id: 'SODEP', logoUrl: 'logos/SODEP.svg', shortLabel: 'SODEP', nameTr: 'Sosyal Demokrasi Partisi (1984)', nameEn: 'Social Democracy Party (1984)', category: 'historical', keywords: 'sodep sosyal demokrasi 1984 yerel' },
  { id: 'DSP', logoUrl: 'logos/DSP.svg', shortLabel: 'DSP', nameTr: 'Demokratik Sol Parti', nameEn: 'Democratic Left Party', category: 'historical', keywords: 'dsp demokratik sol ak güvercin' },
  { id: 'HP', logoUrl: 'logos/HP.svg', shortLabel: 'HP', nameTr: 'Halkçı Parti (1983)', nameEn: 'Populist Party (1983)', category: 'historical', keywords: 'hp halkçı 1983' },
  { id: 'HPold', logoUrl: 'logos/HPold.svg', shortLabel: 'HP (1957)', nameTr: 'Hürriyet Partisi (1957)', nameEn: 'Freedom Party (1957)', category: 'historical', keywords: 'hp hürriyet partisi 1957 eski' },
  { id: 'DPold', logoUrl: 'logos/DPold.svg', shortLabel: 'DP (1950)', nameTr: 'Demokrat Parti (1950–1957)', nameEn: 'Democrat Party (1950–1957)', category: 'historical', keywords: 'dp demokrat parti 1950 1954 1957 menderes eski' },
  { id: 'CMP', logoUrl: 'logos/CMP.svg', shortLabel: 'CMP', nameTr: 'Cumhuriyetçi Millet Partisi (1954–1957)', nameEn: 'Republican Nation Party (1954–1957)', category: 'historical', keywords: 'cmp cumhuriyetçi millet 1954 1957' },
  { id: 'MPold', logoUrl: 'logos/MPold.svg', shortLabel: 'MP (1950)', nameTr: 'Millet Partisi (1950)', nameEn: 'Nation Party (1950)', category: 'historical', keywords: 'mp millet partisi 1950 eski' },
  { id: 'TKPold', logoUrl: 'logos/TKPold.svg', shortLabel: 'TKP (1954)', nameTr: 'Türkiye Köylü Partisi (1954)', nameEn: "Peasants' Party of Turkey (1954)", category: 'historical', keywords: 'tkp türkiye köylü partisi 1954 eski' },
  { id: 'DIP', logoUrl: 'logos/DIP.svg', shortLabel: 'DİP', nameTr: 'Demokrat İşçi Partisi (Tarihsel)', nameEn: "Democratic Workers' Party (Historical)", category: 'historical', keywords: 'dip demokrat işçi partisi 1950' },
  { id: 'VPold', logoUrl: 'logos/VPold.svg', shortLabel: 'VP (1954)', nameTr: 'Vatan Partisi (1954–1957)', nameEn: 'Homeland Party (1954–1957)', category: 'historical', keywords: 'vp vatan partisi 1954 1957 eski' },
  { id: 'RP', logoUrl: 'logos/RP.svg', shortLabel: 'RP', nameTr: 'Refah Partisi', nameEn: 'Welfare Party', category: 'historical', keywords: 'rp refah 1987 1995' },
  { id: 'FP', logoUrl: 'logos/FP.svg', shortLabel: 'FP', nameTr: 'Fazilet Partisi (1999)', nameEn: 'Virtue Party (1999)', category: 'historical', keywords: 'fp fazilet 1999' },
  { id: 'MSP', logoUrl: 'logos/MSP.svg', shortLabel: 'MSP', nameTr: 'Millî Selamet Partisi (1973–1977)', nameEn: 'National Salvation Party', category: 'historical', keywords: 'msp milli selamet 1973 1977' },
  { id: 'GP', logoUrl: 'logos/GP.svg', shortLabel: 'GP', nameTr: 'Genç Parti', nameEn: 'Young Party', category: 'historical', keywords: 'gp genç parti 2002 2007' },
  { id: 'BDP', logoUrl: 'logos/BDP.svg', shortLabel: 'BDP', nameTr: 'Barış ve Demokrasi Partisi', nameEn: 'Peace and Democracy Party', category: 'historical', keywords: 'bdp barış demokrasi 2011' },
  { id: 'HDP', logoUrl: 'logos/HDP.svg', shortLabel: 'HDP', nameTr: 'Halkların Demokratik Partisi', nameEn: "Peoples' Democratic Party", category: 'historical', keywords: 'hdp 2015 2018 2019' },
  { id: 'HADEP', logoUrl: 'logos/HADEP.svg', shortLabel: 'HADEP', nameTr: 'Halkın Demokrasi Partisi (1995–2002)', nameEn: 'HADEP', category: 'historical', keywords: 'hadep dehap 1995 1999 2002' },
  { id: 'HAS', logoUrl: 'logos/HAS.svg', shortLabel: 'HAS', nameTr: 'Halkın Sesi Partisi (2011)', nameEn: "People's Voice Party", category: 'historical', keywords: 'has parti 2011' },
  { id: 'ODP', logoUrl: 'logos/ODP.svg', shortLabel: 'ÖDP', nameTr: 'Özgürlük ve Dayanışma Partisi', nameEn: 'Freedom and Solidarity Party', category: 'historical', keywords: 'ödp odp 1999' },
  { id: 'YTP', logoUrl: 'logos/YTP.svg', shortLabel: 'YTP (2002)', nameTr: 'Yeni Türkiye Partisi (2002)', nameEn: 'New Turkey Party (2002)', category: 'historical', keywords: 'ytp yeni türkiye 2002 cem' },
  { id: 'ytpold', logoUrl: 'logos/ytpold.svg', shortLabel: 'YTP (1961)', nameTr: 'Yeni Türkiye Partisi (1961–1969)', nameEn: 'New Turkey Party (1961–1969)', category: 'historical', keywords: 'ytp 1961 1965 1969 eski' },
  { id: 'milletold', logoUrl: 'logos/milletold.svg', shortLabel: 'MP (1965)', nameTr: 'Millet Partisi (1965–1973)', nameEn: 'Nation Party (1965–1973)', category: 'historical', keywords: 'mp millet partisi 1965 1969 1973 eski' },
  { id: 'millet', logoUrl: 'logos/millet.svg', shortLabel: 'MP (1995)', nameTr: 'Millet Partisi (1995–1999)', nameEn: 'Nation Party (1995–1999)', category: 'historical', keywords: 'mp millet partisi 1995 1999' },
  { id: 'tipold', logoUrl: 'logos/tipold.svg', shortLabel: 'TİP (1965)', nameTr: 'Türkiye İşçi Partisi (1965–1977)', nameEn: "Workers' Party (1965–1977)", category: 'historical', keywords: 'tip 1965 1969 1977 eski' },
  { id: 'CKMP', logoUrl: 'logos/CKMP.svg', shortLabel: 'CKMP', nameTr: 'Cumhuriyetçi Köylü Millet Partisi', nameEn: 'CKMP (1961–1965)', category: 'historical', keywords: 'ckmp 1961 1965' },
  { id: 'MCP', logoUrl: 'logos/MCP.svg', shortLabel: 'MÇP', nameTr: 'Milliyetçi Çalışma Partisi (1987–1991)', nameEn: 'Nationalist Task Party', category: 'historical', keywords: 'mçp mcp 1987 1991' },
  { id: 'IDP', logoUrl: 'logos/IDP.svg', shortLabel: 'IDP', nameTr: 'Islahatçı Demokrasi Partisi (1987–1991)', nameEn: 'Reformist Democracy Party', category: 'historical', keywords: 'idp 1987 1991' },
  { id: 'MDP', logoUrl: 'logos/MDP.svg', shortLabel: 'MDP', nameTr: 'Milliyetçi Demokrasi Partisi (1983)', nameEn: 'Nationalist Democracy Party (1983)', category: 'historical', keywords: 'mdp 1983' },
  { id: 'DEMP', logoUrl: 'logos/DEMP.svg', shortLabel: 'DP (1973)', nameTr: 'Demokratik Parti (1973–1977)', nameEn: 'Democratic Party (1973–1977)', category: 'historical', keywords: 'dp demokratik parti 1973 1977' },
  { id: 'CGP', logoUrl: 'logos/CGP.svg', shortLabel: 'CGP / GP', nameTr: 'Cumhuriyetçi Güven Partisi (1969–1977)', nameEn: 'Republican Reliance Party', category: 'historical', keywords: 'cgp gp güven partisi 1969 1973 1977' },
  { id: 'TBP', logoUrl: 'logos/TBP.svg', shortLabel: 'TBP / BP', nameTr: 'Türkiye Birlik Partisi (1969–1977)', nameEn: 'Unity Party of Turkey', category: 'historical', keywords: 'tbp bp birlik partisi 1969 1973 1977' },

  // KKTC Parties (9)
  { id: 'UBP', logoUrl: 'logos/UBP.svg', shortLabel: 'UBP', nameTr: 'Ulusal Birlik Partisi (KKTC)', nameEn: 'National Unity Party (TRNC)', category: 'kktc', keywords: 'kktc ubp kıbrıs' },
  { id: 'CTP', logoUrl: 'logos/CTP.svg', shortLabel: 'CTP', nameTr: 'Cumhuriyetçi Türk Partisi (KKTC)', nameEn: 'Republican Turkish Party (TRNC)', category: 'kktc', keywords: 'kktc ctp kıbrıs' },
  { id: 'DPKKTC', logoUrl: 'logos/DPKKTC.svg', shortLabel: 'DP (KKTC)', nameTr: 'Demokrat Parti (KKTC)', nameEn: 'Democrat Party (TRNC)', category: 'kktc', keywords: 'kktc dp kıbrıs' },
  { id: 'HPKKTC', logoUrl: 'logos/HPKKTC.svg', shortLabel: 'HP (KKTC)', nameTr: 'Halkın Partisi (KKTC)', nameEn: "People's Party (TRNC)", category: 'kktc', keywords: 'kktc hp kıbrıs' },
  { id: 'YDP', logoUrl: 'logos/YDP.svg', shortLabel: 'YDP', nameTr: 'Yeniden Doğuş Partisi (KKTC)', nameEn: 'Rebirth Party (TRNC)', category: 'kktc', keywords: 'kktc ydp kıbrıs' },
  { id: 'TDP', logoUrl: 'logos/TDP.svg', shortLabel: 'TDP', nameTr: 'Toplumcu Demokrasi Partisi (KKTC)', nameEn: 'Communal Democracy Party (TRNC)', category: 'kktc', keywords: 'kktc tdp kıbrıs' },
  { id: 'TKPKKTC', logoUrl: 'logos/TKPKKTC.svg', shortLabel: 'TKP-YG', nameTr: 'TKP Yeni Güçler (KKTC)', nameEn: 'TKP New Forces (TRNC)', category: 'kktc', keywords: 'kktc tkp yeni güçler kıbrıs' },
  { id: 'TAM', logoUrl: 'logos/TAM.svg', shortLabel: 'TAM', nameTr: 'Toplumsal Adalet ve Mücadele Partisi (KKTC)', nameEn: 'Social Justice and Struggle Party (TRNC)', category: 'kktc', keywords: 'kktc tam toplumsal adalet mücadele kıbrıs' },
  { id: 'BY', logoUrl: 'logos/BY.svg', shortLabel: 'BĞMSZ', nameTr: 'Bağımsızlık Yolu (KKTC)', nameEn: 'Independence Path (TRNC)', category: 'kktc', keywords: 'kktc by bağımsızlık yolu kıbrıs' },

  // Other / Referendum (2)
  { id: 'evet2017', logoUrl: 'logos/evet2017.svg', shortLabel: 'EVET', nameTr: 'Evet Pusulası (Referandum)', nameEn: 'Yes Ballot Emblem', category: 'other', keywords: 'evet referandum 2017' },
  { id: 'hayir2017', logoUrl: 'logos/hayir2017.svg', shortLabel: 'HAYIR', nameTr: 'Hayır Pusulası (Referandum)', nameEn: 'No Ballot Emblem', category: 'other', keywords: 'hayır referandum 2017' },
];
