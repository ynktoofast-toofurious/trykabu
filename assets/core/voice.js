// How a party talks to its guests. The host picks one voice, and the whole invite speaks it. Pure functions, no I/O.
// Voices are personalities, never a guess about anyone's gender. {host}, {name} and friends are filled in by voice().


export const TONES = ['playful', 'lowkey', 'polished']         ;


export const TONE_INFO                                                              = {
  playful: { name: 'Playful', for: 'Warm and a little cheeky', sample: "Look at you. You're all set." },
  lowkey: { name: 'Low-key', for: 'Short, dry, no fuss', sample: "Good to go. Don't be late." },
  polished: { name: 'Polished', for: 'For work and formal dinners', sample: 'Thank you. Your seat is confirmed.' },
};

/** Every line three ways: playful, low-key, polished. */
const LINES = {
  // --- the invite ---
  message: ["You're invited: {title}\n{when} at {venue}\nAre you in? {url}", '{title}. {when}, {venue}.\nYou in? {url}', 'You are invited to join {host} for {title}.\n{when} at {venue}\nKindly reply here: {url}'],
  invited: ["You're invited", "You're invited", 'You are cordially invited'],
  in: ["You're in", "You're in", 'Your seat is reserved'],
  seeMenu: ['See the menu', 'See the menu', 'View the menu'],

  // --- are you coming? ---
  ask: ['Are you in?', 'You in?', 'Will you be joining us?'],
  nameField: ['Name or nickname', 'Name or nickname', 'Your name'],
  nameHint: ['What do your friends call you?', 'What do people call you?', 'First and last name'],
  yes: ["I'm in", 'Count me in', "I'll be there"],
  no: ["Can't make it", "Can't make it", 'With regrets, no'],
  found: ['Found you! {host} saved you a seat.', 'There you are. {host} saved you a seat.', '{host} has reserved a seat for you.'],
  again: ['Welcome back, {name}. Same seat, no doubles.', 'Welcome back, {name}. Same seat.', 'Welcome back, {name}. Your seat is unchanged.'],
  taken: ['{name} is already at the table. Is that you?', '{name} already answered. That you?', 'We already have a reply from {name}. Is that you?'],
  another: ['Another {name}? Love it. Add a nickname or a last initial, so {host} can tell you apart.', 'Another {name}. Throw in a last initial so {host} knows who is who.', 'There is already a guest named {name}. Please add a last initial.'],
  missed: ["We'll miss you.", 'Next time, then.', 'Thank you for letting us know.'],
  missedMore: ["{host} knows you can't make it.", "{host} knows you can't make it.", '{host} has received your reply.'],
  changed: ['Actually, I can come', "Scratch that, I'm in", 'My plans have changed'],

  // --- where to reach you ---
  confirm: ['Yay, {name}! Where should we send the details?', 'Nice, {name}. Where do we send the details?', 'Thank you, {name}. Where may we send the details?'],
  confirmLead: ["Your seat's saved either way. This keeps all your parties in one place, no password.", "Seat's yours either way. This just keeps your plans in one place.", 'Your seat is reserved either way. This keeps your events in one place, with no password.'],
  confirmGo: ['Send me the details', 'Send it', 'Send me the details'],
  confirmSkip: ['Skip for now', 'Skip it', 'Not now'],

  // --- the menu ---
  menu: ['You know you can pre-order, right?', 'Order now, eat sooner.', 'Would you care to pre-order?'],
  menuMore: ['Tap what you love. Change your mind anytime.', 'Tap what you want. Nothing is final.', 'Please select anything you would like. You may change it at any time.'],
  onlyHost: ['Only {host} sees this', 'Only {host} sees this', 'Visible only to {host}'],
  pass: ['Pass it to {host}', 'Send it to {host}', 'Share with {host}'],
  keep: ['Keep it to myself', 'Keep it to myself', 'Keep it private'],
  skipMenu: ["Skip, I'll decide there", "I'll wing it", 'Decide at the table'],
  alone: ['All yours so far. More forks, smaller bill.', 'All yours so far.', 'Yours alone so far.'],

  // --- words to the table ---
  words: ['Last thing. Any words for the table?', 'Last thing. Got anything to say?', 'Would you like to leave a note for the table?'],
  wordsField: ['Say it your way', 'Keep it short', 'Your note'],
  wordsHint: ['One line. Make it good.', 'One line.', 'One line'],
  wordsGo: ['Take my seat', 'Grab my seat', 'Take my seat'],
  wordsSkip: ['Nah, surprise them', "Nah, I'm good", 'No, thank you'],
  everyone: ["Everyone who's coming can see it.", 'The whole table can see it.', 'All guests will be able to see it.'],
  secretly: ["{host} is keeping names a secret for now, so nobody will know it's you.", "Names are hidden for now, so it won't be traced back to you.", 'Guest names are private for now, so your note will be anonymous.'],

  // --- the finale ---
  pulling: ['Pulling up a chair…', 'Grabbing you a chair…', 'Preparing your place…'],
  yours: ["There. That one's yours, {name}.", "That one's yours, {name}.", 'Your place is set, {name}.'],
  set: ['Look at you, {name}. All set.', "{name}, you're good to go.", "Thank you, {name}. You're all set."],
  seatQ: ['Seat?', 'Seat?', 'Your seat:'],
  seatA: ['Saved.', 'Locked in.', 'Confirmed.'],
  orderQ: ['Pre-order?', 'Order?', 'Your pre-order:'],
  orderA: ["{host}'s got it.", '{host} has it.', 'Shared with {host}.'],
  picksQ: ['Your picks?', 'Your picks?', 'Your selections:'],
  picksA: ['Our little secret.', 'Between us.', 'Kept private.'],
  profileQ: ['Your profile?', 'Profile?', 'Your profile:'],
  profileA: ['Made, and all yours.', 'Done.', 'Created.'],
  sleeps: ['{n} sleeps to go.', '{n} days out.', 'In {n} days.'],
  sleep: ['One sleep to go.', 'Tomorrow.', 'Tomorrow.'],
  tonight: ["It's today!", "It's today.", 'It is today.'],
  hungry: ['Come hungry.', 'Come hungry.', 'We look forward to seeing you.'],
  thirsty: ['Come thirsty.', 'Come thirsty.', 'We look forward to seeing you.'],
  asYouAre: ['Come as you are.', 'Come as you are.', 'We look forward to seeing you.'],
  plan: ['See my plan', 'See my plan', 'View my reply'],
  lost: ["Hmm, that didn't stick.", "That didn't save.", "We couldn't save your reply."],
  seeYou: ['See you there, {name}.', 'See you there, {name}.', 'We look forward to seeing you, {name}.'],

  // --- whenever they feel like it ---
  extras: ['Whenever you feel like it', 'No rush', 'At your convenience'],
  extrasMore: ['No homework here. Your seat is already yours.', "You're done. These are just here if you want them.", 'Entirely optional. Your seat is confirmed.'],
  chipBig: ['Big table, one bill. Wanna chip in early?', 'Big table, one check. Get ahead of it?', 'You may settle your share in advance.'],
  chipSmall: ['Wanna get your part out of the way?', 'Get your part out of the way?', 'You may settle your share in advance.'],
  chipGo: ['Chip in', 'Chip in', 'Settle early'],
  listen: ["I'm listening", "I'm listening", 'Tell me more'],
  tabOpen: ["{left} of {host}'s tab is up for grabs", "{left} of {host}'s tab is open", "You may contribute to {host}'s meal"],
  tabMine: ["You've got {mine} of {host}'s tab. {host} has no idea.", "You've got {mine} of {host}'s tab. {host} doesn't know.", "You are covering {mine} of {host}'s meal. It remains private."],
  tabTaken: ["{host}'s tab is taken care of. Shh.", "{host}'s tab is handled. Say nothing.", "{host}'s meal has been taken care of, in confidence."],
  tabKnown: ["You got {mine} of {host}'s tab. {host} knows now!", "You got {mine} of {host}'s tab. {host} knows.", "You covered up to {mine} of {host}'s meal. {host} has been told."],

  // --- chipping in ---
  chip: ['Big table, one bill', 'Big table, one check', 'Settling the bill'],
  chipWhy: ['{host} is bringing {seats} of us together. Chipping in early means {host} gets to enjoy the night too, instead of doing the math.', "{seats} people, one check. Chip in early and {host} isn't stuck covering it.", '{host} is hosting a party of {seats}. Settling in advance makes the evening easier for everyone.'],
  chipAsk: ['How do you want to handle your part?', 'How do you want to pay?', 'How would you like to settle your share?'],
  chipNow: ['Chip in now', 'Chip in now', 'Settle now'],
  chipLater: ["I'll settle up that day", "I'll pay that day", 'Settle that day'],
  chipFine: ['Both are great. Only {host} sees your answer.', 'Either works. Only {host} sees it.', 'Either is fine. Only {host} will see your answer.'],
  pay: ["Aw, {host}'s going to love this.", '{host} owes you one.', 'Thank you. {host} will appreciate it.'],
  payTax: ['Want to chime in on tax and tip too? ;)', 'Throw in tax and tip?', 'Include tax and tip'],
  payFine: ["Totally optional now. Otherwise it's part of your share after the meal.", "Up to you. Otherwise it's in your share later.", 'Optional. Otherwise it will be part of your share after the meal.'],

  // --- treating the host ---
  treat: ['Can you keep a secret?', 'Want to be a legend?', 'A quiet gesture'],
  treatMore: ["{host}'s order is already in: about {tab} with tax and tip. Wanna make {host}'s tab disappear?", "{host}'s meal comes to about {tab} with tax and tip. Want to get it?", "{host}'s meal comes to about {tab} with tax and tip. Would you like to contribute?"],
  treatAll: ["I've got all of it", 'I got it', 'Cover it in full'],
  treatRest: ["I've got the rest", "I'll get the rest", 'Cover the remainder'],
  treatPart: ["I'll take a piece", "I'll get some of it", 'Contribute a portion'],
  treatNo: ['Not this time', 'Not this time', 'No, thank you'],
  treatDown: ["You're down for {mine}", "You're in for {mine}", 'You have offered {mine}'],
  treatLeft: ['Someone got part of it. {left} to go!', 'Someone got part of it. {left} left.', 'Part of it has been covered. {left} remains.'],
  piece: ['How big a piece?', 'How much?', 'How much would you like to contribute?'],
  pieceOver: ["Easy there, big spender. There's {left} left.", 'Easy. Only {left} left.', 'Only {left} remains.'],
  pieceGo: ['Deal', 'Done', 'Confirm'],
  beaten: ['Ooh, so close.', 'Too slow.', 'It has been taken care of.'],
  beatenMore: ["Someone just got {host}'s whole tab. Act surprised.", "Someone just got {host}'s whole tab. Act surprised.", "Another guest has covered {host}'s meal. Please keep it between us."],
  slice: ['Someone beat you to a slice.', 'Someone got there first.', 'Part of it was just covered.'],
  sliceMore: ["So you're in for {mine}. {host} still has no idea.", "So you're in for {mine}. {host} doesn't know.", 'Your contribution is {mine}. It remains private.'],
  sealed: ['My lips are sealed', 'Got it', 'Understood'],

  // --- the party ---
  galaxy: ["Look who's here", "Who's in", 'Your table'],
  sayField: ['Say something to the table', 'Say something', 'A note to the table'],
  sayGo: ['Say it', 'Send', 'Post'],
  said: ["It's out there. The whole table can see it.", "It's out there.", 'Your note has been posted.'],

  // --- after ---
  nudge: ['So… what are you planning next?', "What's next?", 'Planning something of your own?'],
  nudgeNear: ['There are some really nice spots around {city}. Just saying.', 'A few good spots around {city}.', 'A few venues around {city} may interest you.'],
  nudgeFar: ["We've got a few ideas with your name on them. Just saying.", 'Got a few ideas for you.', 'We have a few ideas that may interest you.'],
  nudgeYes: ['Ooh, show me', 'Show me', 'Show me'],
  nudgeNo: ['Let me enjoy this one', 'Not now', 'Not now'],
  sheetNear: ['Psst. Around {city}:', 'Around {city}:', 'Around {city}'],
  sheetFar: ['Okay, so hear me out:', 'Try one of these:', 'Some ideas'],
  sheetMood: ['Or go by mood', 'Or go by mood', 'Or by occasion'],
  sheetNo: ['Never mind', 'Never mind', 'Close'],

  // --- the host's surprise ---
  wallet: ['Put your wallet down, {host}.', 'Put your wallet away, {host}.', 'A gift from your guests, {host}.'],
  walletOne: ['{who} secretly got your tab.', '{who} got your tab.', '{who} has contributed to your meal.'],
  walletMany: ['{who} secretly teamed up on your tab.', '{who} teamed up on your tab.', '{who} have contributed to your meal.'],
  walletThanks: ['Aw, thank you', 'Legends', 'How kind'],
}                                                                                                ;


export const LINE_NAMES = Object.keys(LINES)              ;


/** A voice that already knows some words ("host", "name"). What people typed is dropped in as is: it never fills anything else in. */
export const voice = (tone      , known                                  = {})        => (line, words = {}) => {
  const all                                  = { ...known, ...words };
  return LINES[line][TONES.indexOf(tone)].replace(/\{(\w+)\}/g, (_m, key        ) => String(all[key] ?? ''));
};

const CALM = ['Looking forward to it', 'Thank you for having me', 'See you there'];
const MOODS                                           = {
  playful: {
    brunch: ['Pancakes or bust', 'Sunglasses on', 'Not a morning person'],
    lunch: ['Already hungry', 'Long lunch energy', "Can't wait"],
    dinner: ['Already hungry', "Outfit's picked", 'Fashionably late'],
    night_out: ['Dancing shoes on', 'Out past bedtime', 'Fashionably late'],
    other: ["Can't wait", 'So ready', 'Fashionably late'],
  },
  lowkey: {
    brunch: ['Coffee first', "I'll be there", 'Too early, worth it'],
    lunch: ['Starving', "I'll be there", 'Taking the afternoon off'],
    dinner: ['Starving', 'First round on me', 'Running late already'],
    night_out: ['First round on me', 'No plans tomorrow', 'Running late already'],
    other: ['Ready', "I'll be there", 'Running late already'],
  },
  polished: { brunch: CALM, lunch: CALM, dinner: CALM, night_out: CALM, other: CALM },
};

/** Ready-made words for the table. */
export const moods = (tone      , occasion          )           => MOODS[tone][occasion] ?? MOODS[tone].other;
