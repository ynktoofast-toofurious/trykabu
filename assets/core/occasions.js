// Occasions: Kabu is for any meal out, not only dinner. Pure data + copy helpers.
















export const OCCASIONS                          = [
  {
    id: 'brunch', label: 'Brunch', noun: 'brunch', whenQuestion: "When's brunch?", whereQuestion: 'Where are you having brunch?',
    defaultTime: '11:00', timeChips: ['10:00', '10:30', '11:00', '11:30', '12:00', '12:30'],
    titleChips: ['Birthday brunch', 'Bottomless brunch', 'Bridal brunch', 'Sunday brunch'], titlePlaceholder: "Maya's birthday brunch",
    itemsWord: 'plates', suggestedTheme: 'brunch-club',
  },
  {
    id: 'lunch', label: 'Lunch', noun: 'lunch', whenQuestion: "When's lunch?", whereQuestion: 'Where are you having lunch?',
    defaultTime: '12:30', timeChips: ['11:30', '12:00', '12:30', '13:00', '13:30', '14:00'],
    titleChips: ['Team lunch', 'Birthday lunch', 'Long lunch', 'Farewell lunch'], titlePlaceholder: "Ana's farewell lunch",
    itemsWord: 'plates', suggestedTheme: 'coastal',
  },
  {
    id: 'dinner', label: 'Dinner', noun: 'dinner', whenQuestion: "When's the big night?", whereQuestion: 'Where are you eating?',
    defaultTime: '19:30', timeChips: ['18:00', '18:30', '19:00', '19:30', '20:00', '20:30'],
    titleChips: ['Birthday dinner', 'Bachelorette', 'Grad dinner', 'Just because'], titlePlaceholder: "Maya's 25th",
    itemsWord: 'plates', suggestedTheme: 'supper-club',
  },
  {
    id: 'night_out', label: 'Night out', noun: 'night out', whenQuestion: "When's the night out?", whereQuestion: 'Where are you meeting?',
    defaultTime: '21:00', timeChips: ['20:00', '20:30', '21:00', '21:30', '22:00', '22:30'],
    titleChips: ['Birthday drinks', 'Bachelorette', 'Last night in town', 'Just because'], titlePlaceholder: "Maya's birthday drinks",
    itemsWord: 'drinks', suggestedTheme: 'after-hours',
  },
  {
    id: 'other', label: 'Something else', noun: 'get-together', whenQuestion: 'When is it?', whereQuestion: 'Where is it?',
    defaultTime: '19:00', timeChips: ['12:00', '15:00', '18:00', '19:00', '20:00', '21:00'],
    titleChips: ['Birthday', 'Send-off', 'Reunion', 'Just because'], titlePlaceholder: "Maya's send-off",
    itemsWord: 'plates', suggestedTheme: 'supper-club',
  },
];

export const OCCASION_IDS = OCCASIONS.map((o) => o.id);
const BY_ID = new Map(OCCASIONS.map((o) => [o.id, o]));

export function occasionInfo(id        )               {
  return BY_ID.get(id            ) ?? (BY_ID.get('dinner')                );
}

/** "Plan a brunch", "Plan a night out". */
export const planLabel = (id        )         => `Plan a ${occasionInfo(id).noun}`;
/** "Your brunch", "Your night out". */
export const yourLabel = (id        )         => `Your ${occasionInfo(id).noun}`;
/** "After brunch", "After the night out". */
export function afterLabel(id        )         {
  const o = occasionInfo(id);
  return o.id === 'night_out' || o.id === 'other' ? `After the ${o.noun}` : `After ${o.noun}`;
}

/** "11:00" -> "11:00 AM" (no timezone math: wall time). */
export function timeLabel(hhmm        )         {
  const [h, m] = hhmm.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}
