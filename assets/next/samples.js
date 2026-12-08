// Concept preview: pretend venue search and pretend menu reading. Every place and menu here is made up.
import { billFromPicks, extrasFor, hostTab, newParty, say, treat } from '../core/party.js';
import { HOST_ID } from '../core/share.js';
import { moods } from '../core/voice.js';
import { newId } from '../static/dom.js';
import { load, save, saveMe, saveProfile, signIn } from './cloud.js';

export const VENUES = [
  ['Osteria Nove', '812 Lantern St', 'Chicago', 'IL', '60607'],
  ['Juniper & Rye', '44 Mulberry Row', 'New York', 'NY', '10012'],
  ['Casa Luma', '1900 Bayfront Way', 'Miami', 'FL', '33132'],
  ['Marigold Room', '305 Pecan Alley', 'Austin', 'TX', '78701'],
  ['Little Ember', '720 Foundry Ave', 'Houston', 'TX', '77002'],
  ['Kin Table', '1515 Elm Court', 'Dallas', 'TX', '75201'],
  ['Palm Social Rooftop', '88 Sunset Terrace', 'Los Angeles', 'CA', '90028'],
  ['The Blue Door Brunch', '21 Peachtree Mews', 'Atlanta', 'GA', '30308'],
  ['The Copper Table', '140 Wharf Lane', 'Chicago', 'IL', '60607'],
  ['Night Owl Noodles', '77 Alder Walk', 'Chicago', 'IL', '60614'],
  ['Juno Rooftop Supper', '9 Skyline Row', 'Chicago', 'IL', '60611'],
  ['Magnolia Porch', '18 Dogwood Bend', 'Atlanta', 'GA', '30312'],
  ['Second Helping', '260 Mill Yard', 'Atlanta', 'GA', '30307'],
].map(([name, address, city, state, zip]) => ({ name, address, city, state, zip }));

// Spots and ideas for a guest's profile.
export const TRENDING = [
  { venue: 6, line: 'Golden hour, every hour' }, { venue: 2, line: 'Big tables, bigger playlists' }, { venue: 4, line: 'Everything comes off the fire' }, { venue: 1, line: 'Low lights, long dinners' },
];
const LINES = { 0: 'Handmade pasta, long goodbyes', 7: 'Pancakes worth the wait', 8: 'One big table, no corners', 9: 'For when nobody wants to go home', 10: 'Bring a jacket, stay for dessert', 11: 'Rocking chairs and sweet tea', 12: 'You will want one' };

/** Other spots in the party's own city. */
export const spotsNear = (plan) => VENUES.flatMap((v, i) => (v.city.toLowerCase() === plan.venueCity.toLowerCase() && v.state === plan.venueState && v.name !== plan.venueName ? [{ venue: i, line: LINES[i] ?? '' }] : [])).slice(0, 3);

export const IDEAS = [
  { title: "Guys' night", line: 'Steak, stories, no speeches', occasion: 'dinner', themeId: 'after-hours', tone: 'lowkey' },
  { title: 'Bottomless brunch', line: 'Sunglasses encouraged', occasion: 'brunch', themeId: 'brunch-club' },
  { title: 'Birthday dinner', line: 'Sprinkles are mandatory', occasion: 'dinner', themeId: 'birthday-cake' },
  { title: 'Last night in town', line: 'Make it count', occasion: 'night_out', themeId: 'spritz-hour' },
];
export const PAST = [{ title: 'Taco Tuesday', when: 'Last month', venue: 4 }, { title: "Jordan's send-off", when: 'Last summer', venue: 3 }];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function searchVenues(query) {
  await wait(180);
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return VENUES.filter((v) => words.every((w) => `${v.name} ${v.city} ${v.address}`.toLowerCase().includes(w))).slice(0, 5);
}

const DINNER = [
  ['To share', 'shared', [['Burrata and roasted tomatoes', 1900], ['Charred octopus', 2200], ['Truffle fries', 1400]]],
  ['Mains', 'plate', [['Steak frites', 4200], ['Cacio e pepe', 2600], ['Roast salmon', 3400], ['Wild mushroom risotto', 2800]]],
  ['Drinks', 'plate', [['House spritz', 1400], ['Spicy margarita', 1600], ['Zero-proof paloma', 1100]]],
  ['Something sweet', 'plate', [['Tiramisu', 1200], ['Basque cheesecake', 1300]]],
];
const BRUNCH = [
  ['To share', 'shared', [['Warm cinnamon rolls', 1600], ['Fruit and honey yogurt', 1400]]],
  ['Mains', 'plate', [['Chicken and waffles', 2100], ['Lemon ricotta pancakes', 1800], ['Smoked salmon benedict', 2200], ['Avocado toast', 1700]]],
  ['Drinks', 'plate', [['Mimosa', 1200], ['Bloody Mary', 1400], ['Iced latte', 650]]],
];

export const sampleMenu = (occasion) => (occasion === 'brunch' ? BRUNCH : DINNER).flatMap(([section, kind, dishes]) => dishes.map(([name, cents]) => ({ id: newId('d-'), name, cents, kind, section })));

/** Stands in for reading the photo. The picture itself is never looked at or kept. */
export async function readMenuPhoto(_files, occasion) {
  await wait(1800);
  return sampleMenu(occasion);
}

/** A guest one tap away from being done, to see the finale. Or, `back`: one who's all done and returning to the invite. */
export function sampleGuest(id, back = false) {
  const it = load(id);
  const guestId = newId('g-');
  it.table.guests.push({ id: guestId, name: 'Sam', rsvp: 'yes', paid: false, early: 0 });
  Object.assign(extrasFor(it.party, guestId), { picks: [it.party.menu[0].id, it.party.menu[3].id], shared: true });
  if (back) say(it.party, guestId, 'Saving room for dessert', Date.now());
  save(it);
  saveProfile({ name: 'Sam', label: 'a pretend number' });
  saveMe(id, { guestId, name: 'Sam', at: Date.now(), ...(back ? { stage: 'done', finished: true, nudged: true } : { stage: 'words' }) });
  return id;
}

// The same big table, the way other hosts would throw it.
const OTHERS = { lowkey: { title: "Dre's 30th", hostName: 'Dre', themeId: 'gothic-dinner' }, polished: { title: 'Partners dinner', hostName: 'Claire', themeId: 'clean-plate' } };

/** A ready-made party to click around in. `tonight`: it's today, the bill is in, and friends secretly got the host's tab. */
export function sampleParty(big, tonight = false, tone = 'playful') {
  const id = newId();
  const d = new Date();
  if (!tonight) d.setDate(d.getDate() + (((6 - d.getDay() + 7) % 7) || 7) + 7);
  const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const table = {
    plan: {
      id, title: big ? "Maya's 25th" : 'Brunch with the crew', occasion: big ? 'dinner' : 'brunch', billing: 'split', hostName: 'Maya', startsAtLocal: `${date}T${big ? '19:30' : '11:00'}`, timezone: 'America/Chicago',
      venueName: big ? 'Osteria Nove' : 'The Blue Door Brunch', venueAddress: big ? '812 Lantern St' : '21 Peachtree Mews', venueCity: big ? 'Chicago' : 'Atlanta', venueState: big ? 'IL' : 'GA',
      capacity: big ? 12 : 5, themeId: big ? 'after-hours' : 'brunch-club', customTheme: null, ...OTHERS[tone],
    },
    taxRate: big ? 11_000 : 8900, tipRate: 20_000, taxSource: 'Sample', guests: [], items: [], taxCents: null, tipCents: null, cover: { mode: 'none' }, treats: [], unclaimed: 'split_evenly', handles: { venmo: 'sample-host', cashApp: 'samplehost' },
  };
  const party = newParty(id, sampleMenu(table.plan.occasion), true, undefined, tone);
  const dish = (n) => party.menu[n].id;
  party.hostPicks = [dish(0), dish(4)];
  party.ready = true;
  if (big) party.invited = ['Andre', 'Marcus', 'Tasha'];
  const calm = tone === 'polished' && moods(tone, 'dinner');
  say(party, HOST_ID, calm ? 'Delighted to have you all' : big ? 'Best table in the house is ours' : 'Pancakes are on', Date.now() - (big ? 2 * 24 * 60 : 9) * 60_000);
  for (const [i, [name, picks, chip, cents, words, minutes]] of [['Ana', [0, 3, 6], 'sent', 8500, big ? 'Already starving' : 'Coffee first', big ? 190 : 6], ['Jordan', [4, 7], 'later', 0, 'Fashionably late, as usual', big ? 25 : 4], ['Priya', [0, 5], 'none', 0, 'Wait, do we dress up?', 8]].slice(0, big ? 3 : 2).entries()) {
    const g = newId('g-');
    table.guests.push({ id: g, name, rsvp: 'yes', paid: false, early: 0 });
    Object.assign(extrasFor(party, g), { picks: picks.map(dish), shared: true, chip, chipCents: cents });
    say(party, g, calm ? calm[i] : words, Date.now() - minutes * 60_000);
  }
  // Someone already took a piece of the host's tab. The host has no idea.
  if (big) treat(table, party, table.guests[1].id, 1500, Date.now());
  if (tonight) {
    treat(table, party, table.guests[0].id, hostTab(table, party), Date.now());
    table.items = billFromPicks(table, party, () => newId('i-'));
  }
  save({ table, party });
  signIn('a pretend number');
  return id;
}
