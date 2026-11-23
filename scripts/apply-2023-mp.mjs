import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const RAW_MP_PATH = path.join(ROOT, 'scripts', 'data', 'mp_2023_raw.json');
const ABROAD_PATH = path.join(ROOT, 'src', 'data', 'abroadCountries2023.json');
const BASELINE_2023_PATH = path.join(ROOT, 'src', 'data', 'baseline2023.json');

const raw = JSON.parse(fs.readFileSync(RAW_MP_PATH, 'utf8'));
const abroadCountries = JSON.parse(fs.readFileSync(ABROAD_PATH, 'utf8'));
const b23 = JSON.parse(fs.readFileSync(BASELINE_2023_PATH, 'utf8'));

if (b23.nationalBaseShares?.MP !== undefined) {
  throw new Error('baseline2023.json already has MP key; aborting to avoid double patch.');
}

// 1. Patch abroadCountries2023.json
let totalAddedAbroadMp = 0;
let abroadValidSum = 0;

for (const c of abroadCountries) {
  if (c.partyVotes.MP !== undefined) {
    throw new Error(`abroadCountries2023.json entry ${c.id} already has MP key; aborting.`);
  }
  const fetchedMpVotes =
    c.id === 'CUSTOMS'
      ? raw.customs?.mpVotes ?? 0
      : raw.abroadCountries?.[c.id]?.mpVotes ?? 0;

  const existingOtherVotes = c.partyVotes.OTHER ?? 0;
  const existingOtherShare = c.partyShares.OTHER ?? 0;

  const addedMp = Math.min(fetchedMpVotes, existingOtherVotes);
  const rawShare = c.validVotes > 0 ? Number(((addedMp / c.validVotes) * 100).toFixed(3)) : 0;
  const clampedMpShare = Math.min(rawShare, existingOtherShare);
  const newOtherShare = Number((existingOtherShare - clampedMpShare).toFixed(3));

  c.partyVotes.MP = addedMp;
  c.partyVotes.OTHER = existingOtherVotes - addedMp;
  c.partyShares.MP = clampedMpShare;
  c.partyShares.OTHER = newOtherShare;

  totalAddedAbroadMp += addedMp;
  abroadValidSum += c.validVotes;

  const voteSum = Object.values(c.partyVotes).reduce((a, b) => a + b, 0);
  if (voteSum !== c.validVotes) {
    throw new Error(`Vote sum mismatch for ${c.id}: ${voteSum} !== ${c.validVotes}`);
  }
  const shareSum = Object.values(c.partyShares).reduce((a, b) => a + b, 0);
  if (shareSum < 99.9 || shareSum > 100.1) {
    throw new Error(`Share sum out of bounds for ${c.id}: ${shareSum}`);
  }
  if (c.partyVotes.OTHER < 0 || c.partyShares.OTHER < 0) {
    throw new Error(`Negative OTHER for ${c.id}`);
  }
}

if (abroadValidSum !== 1814443) {
  throw new Error(`Expected abroad validVotes sum 1814443, got ${abroadValidSum}`);
}

fs.writeFileSync(ABROAD_PATH, `${JSON.stringify(abroadCountries, null, 2)}\n`, 'utf8');

// 2. Patch baseline2023.json
let totalDomesticValid = 0;
let totalDomesticMpWeighted = 0;
let cappedIlceCount = 0;

for (const ilce of b23.ilceler) {
  const rawMpShare = raw.ilceler?.[ilce.id]?.mpShare ?? 0;
  const existingOther = ilce.partyShares.OTHER ?? 0;

  const addedShare = Number(Math.min(rawMpShare, existingOther).toFixed(2));
  if (rawMpShare > existingOther) {
    cappedIlceCount += 1;
  }
  const newOther = Number((existingOther - addedShare).toFixed(2));

  ilce.partyShares.MP = addedShare;
  ilce.partyShares.OTHER = newOther;

  const shareSum = Object.values(ilce.partyShares).reduce((a, b) => a + b, 0);
  if (shareSum < 99.9 || shareSum > 100.1) {
    throw new Error(`Ilce ${ilce.id} shareSum out of bounds: ${shareSum}`);
  }
  if (ilce.partyShares.MP < 0 || ilce.partyShares.OTHER < 0) {
    throw new Error(`Negative MP/OTHER in ilce ${ilce.id}`);
  }

  const valid = ilce.registeredVoters * (ilce.turnout / 100) * (ilce.validVoteRatio / 100);
  totalDomesticValid += valid;
  totalDomesticMpWeighted += valid * addedShare;
}

const existingAbroadOther = b23.abroad.partyShares.OTHER ?? 0;
const abroadMpShare = Number(
  Math.min((totalAddedAbroadMp / 1814443) * 100, existingAbroadOther).toFixed(2)
);
b23.abroad.partyShares.MP = abroadMpShare;
b23.abroad.partyShares.OTHER = Number((existingAbroadOther - abroadMpShare).toFixed(2));

const abroadValidWeight =
  b23.abroad.registeredVoters *
  (b23.abroad.turnout / 100) *
  (b23.abroad.validVoteRatio / 100);
const weightedNatMp =
  (totalDomesticMpWeighted + abroadValidWeight * abroadMpShare) /
  (totalDomesticValid + abroadValidWeight);

const existingNatOther = b23.nationalBaseShares.OTHER ?? 0;
const natMpShare = Number(Math.min(weightedNatMp, existingNatOther).toFixed(2));
b23.nationalBaseShares.MP = natMpShare;
b23.nationalBaseShares.OTHER = Number((existingNatOther - natMpShare).toFixed(2));

const natSum = Object.values(b23.nationalBaseShares).reduce((a, b) => a + b, 0);
if (Math.abs(natSum - 100) > 0.02) {
  throw new Error(`nationalBaseShares sum out of bounds: ${natSum}`);
}
if (b23.nationalBaseShares.MP < 0 || b23.nationalBaseShares.OTHER < 0) {
  throw new Error('Negative MP/OTHER in nationalBaseShares');
}

fs.writeFileSync(BASELINE_2023_PATH, JSON.stringify(b23), 'utf8');

console.log('Successfully applied 2023 MP data:');
console.log(`- Abroad validVotes sum: ${abroadValidSum}, total added MP votes: ${totalAddedAbroadMp}`);
console.log(`- b23.abroad.partyShares: MP=${b23.abroad.partyShares.MP}%, OTHER=${b23.abroad.partyShares.OTHER}%`);
console.log(`- Capped ilceler count: ${cappedIlceCount}`);
console.log(`- b23.nationalBaseShares: MP=${b23.nationalBaseShares.MP}%, OTHER=${b23.nationalBaseShares.OTHER}%, sum=${natSum.toFixed(2)}`);
