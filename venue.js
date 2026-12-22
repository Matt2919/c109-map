// Approximate public wayfinding from Tokyo Big Sight's visitor and exhibition plans.
// Coordinates use the same schematic grid as the first-floor halls.
const venueFloorOrder = ['B1', '1F', '2F', '3F', '4F', '5F', '6F', '7F', '8F'];

const venueFacilityTypes = {
  wc: ['Restrooms', 'WC', '#387094'],
  accessible: ['Accessible restrooms', 'WC+', '#387094'],
  stairs: ['Stairs', 'ST', '#5f51a2'],
  ramp: ['Ramps', 'RP', '#5f51a2'],
  escalator: ['Escalators', 'ES', '#5f51a2'],
  elevator: ['Elevators', 'EL', '#5f51a2'],
  info: ['Information', 'i', '#1c756d'],
  aid: ['First aid', '+', '#1c756d'],
  locker: ['Coin lockers', 'LK', '#1c756d'],
  food: ['Food and drink', 'FD', '#945d38'],
  entry: ['Entrances', 'IN', '#1c756d'],
  station: ['Train stations', 'TR', '#a0573a'],
  bus: ['Bus stops', 'BUS', '#2d7d46'],
  taxi: ['Taxi stands', 'TAXI', '#9a7a1c'],
  ferry: ['Water bus', 'WB', '#2a6f9e'],
  shop: ['Shops', 'SH', '#7a5aa8'],
  atm: ['ATMs', '¥', '#3b7a57'],
  parking: ['Parking', 'P', '#387094'],
  // C109 only (official C109 pages, see the README): cosplay areas, changing rooms and the paid cloakrooms
  cosplay: ['C109 cosplay areas', 'COS', '#a8407c'],
  changing: ['C109 changing rooms', 'CHG', '#a8407c'],
  cloak: ['C109 paid cloakrooms', 'CLK', '#6f5a9e'],
  queue: ['C109 receptions & waiting areas', 'Q', '#c0641d'],
  ticket: ['C109 eplus ticket exchange', 'QR', '#c0641d'],
  intl: ['C109 International Desk', 'INT', '#1c756d'],
  hq: ['C109 HQ, information & lost and found', 'HQ', '#c0641d'],
};

const venueRoom = (x, y, w, h, label, kind = 'hall') => ({
  points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], label, kind,
});
const venueWalk = (points, label) => ({ points, label, kind: 'walk' });
// The Conference Tower's floor plates. The tower is four upside-down pyramids that meet at the top, so the plates grow with
// the height: 6F and 7F are four corner blocks around a center, 8F is the full square. Sizes: the surveyed pyramids
// (data/venue_structure.js) and Tokyo Big Sight's floor map.
const towerPlate = (size, corner, notch) => {
  const [x0, y0] = [768 - size / 2, 477 - size / 2], [x1, y1] = [x0 + size, y0 + size];
  const points = notch ? [
    [x0, y0], [x0 + corner, y0], [x0 + corner, y0 + notch], [x1 - corner, y0 + notch], [x1 - corner, y0], [x1, y0],
    [x1, y0 + corner], [x1 - notch, y0 + corner], [x1 - notch, y1 - corner], [x1, y1 - corner], [x1, y1],
    [x1 - corner, y1], [x1 - corner, y1 - notch], [x0 + corner, y1 - notch], [x0 + corner, y1], [x0, y1],
    [x0, y1 - corner], [x0 + notch, y1 - corner], [x0 + notch, y0 + corner], [x0, y0 + corner],
  ] : [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return { points, label: '', kind: 'room', plate: true };
};

// C109 West–South reception (C109 catalog notes, p18–19)
const WEST_SOUTH_RECEPTION = "C109 West–South early-entry reception · Entrance Plaza 2F beside Tully's (by the Event Plaza) · early entry with a West–South ticket: reception from 8:00, then wait on the West rooftop until the 10:30 opening · morning entry (from 11:00) has no reception and waits in Promenade Park or the East parking lot; afternoon entry (about 12:30) waits in Promenade Park and comes in from the West side only · same-day afternoon wristbands on sale from 12:30 near the big screen on this plaza (position approximate)";
const C109_INFO_MAP = 'https://comiket.co.jp/info-a/TAFO/C109TAFO/C109_InternationalMap.pdf';
const C109_ENTRY_HELP = new Set(['queue', 'ticket', 'intl']);
// Each facility entry is [type, x, y, location, optional connecting floors, optional short name for its map label].
const venueLevels = {
  // Keep 1F places clear of the booths: the halls' inside is drawn to the catalog's booth plan. In South 1-2 the lift, the
  // escalator and the restroom stand in the concourse along the east wall (x > 865), where the surveyed escalators and side
  // doors are, and the desks stand in the free strip between the booths and the walls. The West lift stands in the atrium.
  '1F': {
    name: 'Exhibition halls',
    rooms: [
      { points: [[660, 444], [760, 444], [760, 515], [718, 515], [718, 572], [660, 572]], label: 'Conference Tower', kind: 'room' },
      venueRoom(662, 507, 53, 63, 'Reception Hall', 'walk'),
      venueRoom(662, 458, 45, 28, '101–102', 'walk'),
      venueRoom(709, 458, 24, 28, '103–104', 'walk'),
      venueRoom(717, 529, 103, 73, 'Central Terminal', 'walk'),
      venueRoom(599, 469, 58, 28, 'Restaurant Avenue', 'walk'),
      venueRoom(846, 200, 44, 34, 'South lobby', 'walk'),
      venueRoom(864.5, 57, 14, 143, '', 'walk'),
      venueRoom(760, 440, 18, 89, '', 'walk'),
      venueRoom(793, 414, 24, 22, '', 'walk'),
      venueRoom(794, 10, 72, 26, 'South Parking', 'room'),
    ],
    facilities: [
      ['entry', 163, 484, 'East 7–8 Link Space', ['OUT'], 'East 7–8'],
      ['wc', 154, 471, 'East 7–8 Link Space'],
      ['accessible', 177, 472, 'East 7–8 Link Space'],
      ['locker', 172, 496, 'East 7–8 Link Space'],
      ['wc', 245, 480, 'East Galleria · East 3 / 6'],
      ['wc', 333, 472, 'East Galleria · East 2 / 5'],
      ['locker', 352, 485, 'East Galleria · Center'],
      ['accessible', 444, 478, 'East Galleria · East 1 / 4'],
      ['wc', 504, 480, 'East Galleria · Entrance end'],
      ['aid', 516, 498, 'East Galleria · Entrance end · Tokyo Big Sight first aid point; on C109 days the first aid rooms are in East 1, Conference Tower 1F and South 1 2F'],
      ['accessible', 730, 318, 'West Atrium · inner corner, West 1 side'],
      ['wc', 811, 318, 'West Atrium · inner corner, West 2 side'],
      ['wc', 722, 418, 'West Atrium entrance · beside the lift'],
      ['locker', 775, 412, 'West Atrium entrance'],
      ['aid', 739, 414, 'West Atrium entrance · Tokyo Big Sight first aid point; on C109 days the first aid rooms are in East 1, Conference Tower 1F and South 1 2F'],
            ['wc', 822, 24, 'South Parking 1F, behind South 2'],
      ['accessible', 853, 206, 'South lobby'],
      ['food', 625, 480, 'North Concourse Restaurant Avenue'],
      ['entry', 751, 508, 'Conference Tower entrance', ['OUT'], 'Tower'],
      ['food', 803, 424, 'Food court beside West 2 (Eat iT!)'],
      ['accessible', 738, 482, 'Conference Tower · beside room 104'],
      ['wc', 664, 496, 'Conference Tower · beside room 101'],
      // C109
      ['changing', 688, 540, "C109 women's changing room · Conference Tower 1F · cosplay registration here until 15:30 (¥500 a day) · 10:30–17:30, Day 3 until 17:00", null, 'Changing'],
      ['aid', 712, 500, 'C109 first aid room · Conference Tower 1F, beside the changing room (position approximate)'],
      ['aid', 439, 456, 'C109 first aid room · East 1 Hall organiser office, Galleria side'],
      ['hq', 345, 456, 'C109 East Area HQ · East 2 Hall, Galleria side · information, lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00, valuables handed in here · official shop', null, 'HQ'],
      ['hq', 158, 476, 'C109 information · East 7 by the Link Space · lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00', null, 'Info'],
      ['hq', 748, 350, 'C109 West Area HQ · West Atrium · information, lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00 · official shop (the Organizer\'s HQ is upstairs on 2F)', null, 'HQ'],
      ['intl', 758, 342, 'International Desk · West Atrium, between West 1 and 2 · Help in English, Chinese and Korean (position approximate)'],
      ['hq', 861.7, 117, 'C109 information · South 2 Hall · lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00', null, 'Info'],
      ['hq', 847.5, 197.6, 'C109 South Area HQ · South 1 Hall, entrance end', null, 'HQ'],
      ['cosplay', 156, 430, 'C109 cosplay area · East 8, inside and outside the hall · Days 1–2 10:30–16:30, Day 3 10:30–16:00', null, 'Cosplay'],
      ['cosplay', 4, 648, 'C109 cosplay area · "antenna site" outside East 7 · Days 1–3 13:00–16:00 (position approximate)', null, 'Cosplay'],
      ['cosplay', 672, 556, 'C109 cosplay area · garden outside the Conference Tower 1F (its north side) · Days 1–2 10:30–16:30, Day 3 10:30–16:00 (position approximate)', null, 'Cosplay'],
    ],
  },
  '2F': {
    name: 'Entrances & concourses',
    rooms: [
      venueWalk([[178, 457], [521, 457], [521, 507], [178, 507]], 'East Galleria'),
      venueWalk([[488, 480], [582, 532], [634, 501], [666, 501], [644, 526], [584, 582], [563, 560], [486, 507]], 'North Concourse'),
      venueRoom(604, 447, 134, 61, 'Entrance Hall', 'walk'),
      // the deck in front of and under the Conference Tower, over the Central Terminal; its south part follows the
      // edge of the deck walkways in OpenStreetMap
      { points: [[745, 459], [780, 459], [780, 424], [819, 424], [819, 503], [856, 502], [855, 508], [861, 514], [867, 514], [867, 547], [865, 550], [859, 552],
        [818, 551], [818, 578], [819, 588], [818, 602], [715, 601], [716, 528], [745, 528]], label: 'Entrance Plaza', kind: 'court' },
      // the covered deck east of the tower, as OpenStreetMap maps it
      { points: [[819, 447], [866, 448], [867, 502], [856, 502], [819, 503]], label: 'Event Plaza', kind: 'court' },
      venueWalk([[680, 412], [730, 412], [730, 382], [776, 382], [776, 424], [730, 424], [730, 446], [680, 446]], 'South Concourse'),
      venueWalk([[868, 478], [879, 478], [879, 200], [868, 200]], 'South Connecting Passage'),
      venueRoom(793, 199, 75, 21, 'South 1–2 entrance', 'walk'),
      venueRoom(868, 57, 12, 187, 'South Concourse', 'walk'),
      venueRoom(794, 10, 72, 26, 'South Parking', 'room'),
      venueRoom(846, 200, 44, 34, 'South lobby', 'walk'),
    ],
    facilities: [
      ['wc', 192, 484, 'East Galleria · Link Space end'],
      ['accessible', 257, 474, 'East Galleria · East 3 / 6'],
      ['wc', 344, 486, 'East Galleria · Center'],
      ['food', 410, 472, 'East Galleria restaurants'],
      ['wc', 515, 497, 'East Galleria · Entrance end'],
      ['info', 512, 488, 'East exhibition information'],
      ['locker', 654, 448, 'North Concourse'],
      ['wc', 692, 420, 'Entrance Hall'],
      ['info', 716, 490, 'Entrance Hall information counter'],
      ['entry', 743, 480, 'Main Gate', ['OUT'], 'Main Gate'],
      ['food', 786, 422, 'South Concourse restaurants'],
      ['entry', 825, 210, 'South 1–2 entrance', ['OUT'], 'South'],
      ['info', 849, 199, 'South Concourse information'],
      ['accessible', 852, 206, 'South Concourse'],
      ['wc', 868, 112, 'South Concourse · South 2'],
      ['wc', 822, 24, 'South Parking 2F'],
      ['locker', 878, 212, 'South Concourse'],
      // C109
      ['hq', 742, 392, "C109 Organizer's HQ · West Atrium 2F (position approximate)", null, 'HQ'],
      ['intl', 524, 477, 'International Desk · East Galleria, near the connecting bridge by East 1 · Help in English, Chinese and Korean (position approximate)'],
      ['aid', 815, 196, 'C109 first aid room · South 1 Hall 2F (position approximate)'],
      ['queue', 800, 485, WEST_SOUTH_RECEPTION, null, 'W–S reception'],
      ['ticket', 809, 518, 'eplus QR exchange · Entrance Plaza under the Conference Tower · Same-day exchange from 12:30. Exchange for later days from 13:30 (position approximate).'],
    ],
  },
  '3F': {
    name: 'East dining & South rooftop terrace',
    rooms: [
      // East 3F is one restaurant above the west end of the Galleria. The terrace is the roof of the South Connecting Passage.
      venueRoom(180, 465, 28, 34, 'East 3F restaurant', 'court'),
      venueRoom(868, 230, 12, 188, 'South Rooftop Terrace', 'walk'),
      venueRoom(846, 200, 44, 34, 'South 3F lobby', 'court'),
    ],
    facilities: [
      ['food', 188, 472, 'East Galleria restaurant'],
      ['food', 856, 222, 'South box lunch stand'],
      ['accessible', 853, 206, 'South 3F lobby'],
    ],
  },
  '4F': {
    name: 'West and South upper halls',
    rooms: [
      ...c109VenueGeometry.exterior.filter(([, , floor]) => floor === 4).map(([id, , , points]) => ({
        points, label: `${id[0] === 'W' ? 'West' : 'South'} ${id[1]} · C109 company booths`, kind: 'hall',
      })),
      ...c109VenueGeometry.roofDecks.map(([label, points]) => venueWalk(points, label)),
      venueRoom(865, 40, 15, 160, 'South Concourse', 'walk'),
      { points: [[724, 312], [818, 311], [798.5, 339], [745, 339], [745, 388], [749.6, 397], [727, 411], [724, 411]], label: 'West 3–4 corridor', kind: 'walk' },
      venueRoom(846, 200, 44, 32, 'South 3 lobby', 'walk'),
      venueRoom(792, 26, 88, 17, '', 'walk'),
    ],
    facilities: [
      ['locker', 716, 418, 'West Hall 3 entrance'],
      ['wc', 834, 399, 'West Rooftop Exhibition Area'],
      ['accessible', 853, 204, 'South Hall 3 lobby'],
      ['wc', 871, 124, 'South Halls concourse'],
      ['wc', 873, 50, 'South Hall 4 · Parking end'],
      ['food', 856, 224, 'South Hall 3 food court'],
      ['cosplay', 835, 340, 'C109 cosplay area · West rooftop exhibition area · Days 1–2 12:00–16:30, Day 3 12:00–16:00', null, 'Cosplay'],
      ['queue', 840, 282, 'C109 early-entry waiting area (West–South tickets) · West rooftop exhibition area, after reception until the 10:30 opening', null, 'Waiting'],
    ],
  },
  '5F': {
    name: 'South parking access',
    rooms: [venueRoom(794, 10, 72, 26, 'South Parking', 'room')],
    facilities: [
      ['parking', 812, 23, 'South Halls parking access · no parking for general visitors at C109 (come by public transport)'],
    ],
  },
  '6F': {
    name: 'Conference Tower',
    rooms: [towerPlate(74, 30, 7), venueRoom(757, 466, 24, 22, '605–608'), venueRoom(752, 499, 32, 7, '601–604'), venueRoom(752, 448, 32, 7, '609–610')],
    facilities: [
      ['wc', 751, 510, 'Conference Tower 6F · north leg'],
      ['wc', 753, 445, 'Conference Tower 6F · beside room 609'],
      ['accessible', 794, 503, 'Conference Tower 6F · west leg'],
      ['accessible', 794, 451, 'Conference Tower 6F · south leg'],
      ['changing', 788, 477, "C109 men's changing room · Conference Tower 6F · 10:30–17:30, Day 3 until 17:00 (room position approximate)", null, 'Changing'],
    ],
  },
  '7F': {
    name: 'International Conference Hall',
    rooms: [towerPlate(91, 37, 6), venueRoom(746, 455, 44, 44, 'International Conference Hall'), venueRoom(724, 508, 13, 13, '701–702'), venueRoom(724, 434, 14, 10, '703')],
    facilities: [
      ['accessible', 751, 516, 'Conference Tower 7F · north leg'],
      ['accessible', 754, 439, 'Conference Tower 7F · beside room 703'],
      ['cloak', 728, 488, 'C109 paid cloakroom · Conference Tower 7F · 10:30–16:30, Day 3 until 16:00 · ¥500 an item, +¥300 over 120 cm (position approximate)', null, 'Cloak'],
    ],
  },
  '8F': {
    name: 'Conference rooms 801–805',
    rooms: [towerPlate(106), venueRoom(757, 437, 16, 12, '801'), venueRoom(776, 428, 26, 11, '802–803'), venueRoom(806, 458, 11, 28, '804–805'), venueRoom(752, 510, 38, 16, 'Restaurant', 'court')],
    facilities: [
      ['wc', 750, 432, 'Conference Tower 8F · beside room 801'],
      ['accessible', 748, 492, 'Conference Tower 8F · beside the lift'],
      ['food', 771, 519, 'Conference Tower restaurant'],
    ],
  },
  // Outdoor view: the site around the building. Positions come from OpenStreetMap (see site.js and
  // tools/osm_site.mjs), placed on this grid by the same fitted transform; the East 7-8 Link Space entrance is not
  // mapped in OpenStreetMap and stays approximate.
  'OUT': {
    name: 'Outdoor entrances',
    rooms: [venueRoom(-260, 20, 1400, 1090, '', 'ground')],
    // the home view and the zoom fades are set on this box; the ground reaches further west to the East parking lot
    view: [-60, 20, 1200, 1090],
    facilities: [
      ['entry', 744, 480, 'Main entrance · 2F Entrance Plaza', ['2F'], 'Main · 2F'],
      ['entry', 751, 510, 'Conference Tower entrance', ['1F'], 'Tower'],
      ['entry', 764, 390, 'West Exhibition Halls entrance', ['1F'], 'West'],
      ['entry', 843, 231, 'South Exhibition Halls entrance', ['1F'], 'South'],
      ['entry', 500, 476, 'East Galleria · Access to East 1–3. East 4–6 are closed during C109.', ['1F', '2F'], 'East 1–3'],
      ['entry', 140, 482, 'East 7–8 Link Space entrance (approximate)', ['1F'], 'East 7–8'],
      ['station', 958, 663, 'Yurikamome · Tokyo Big Sight Station (U-11, formerly Kokusai-tenjijo-seimon) · elevated, 3 min walk on the deck to the 2F Entrance Plaza'],
      ['station', 519, 987, 'Yurikamome · Ariake Station'],
      ['station', 653, 1062, 'Rinkai Line · Kokusai-tenjijo Station (R03, underground) · about 7 min via the East Promenade. Comiket recommends this station for C109.'],
      ['ferry', 917, 516, 'Water bus · Tokyo Big Sight stop (Ariake Passenger Terminal) · from Hinode Pier, about 20 min · 2 min walk'],
      ['bus', 840, 578, 'Bus · Central Terminal (1F, under the Entrance Plaza) · C109: temporary direct Toei buses from Tokyo Station (Marunouchi South Exit) and JR Bus Kanto from the Yaesu side, about 30 min'],
      ['bus', 971, 644, 'Bus · Tokyo Big Sight Station'],
      ['bus', 603, 645, 'Bus · Tokyo Big Sight East Halls'],
      ['bus', 718, 993, 'Bus · Kokusai-tenjijo Station'],
      ['taxi', 755, 567, 'Taxi stand · Central Terminal (1F, under the Entrance Plaza) · C109: please avoid coming by taxi; if you must, get off where the staff direct you, and do not call a taxi to go home'],
      ['taxi', 622, 1016, 'Taxi stand · Kokusai-tenjijo Station · C109: please avoid coming by taxi; if you must, get off where the staff direct you, and do not call a taxi to go home'],
      // C109
      ['changing', 1098, 742, 'C109 changing rooms · TFT West wing 2F: women Hall 1000, men Hall 500 · from 8:00 for early changing-room tickets (A 8:00–9:30, B 9:30–11:00), then the garden cosplay area; on the way home everyone can use them until 17:30, Day 3 until 17:00', null, 'Changing'],
      ['cloak', 1098, 800, 'C109 paid cloakroom · TFT West wing 2F · 8:30–16:30, Day 3 until 16:00 · ¥500 an item', null, 'Cloak'],
      ['queue', -130, 750, 'C109 East-area reception and waiting area · East parking lot (temporary outdoor lot past East 7) · early entry with an East-area ticket: reception from 8:00, wait here, in at 10:30 · morning entry (from 11:00) can choose to wait here instead of Promenade Park · from 12:00, East-area tickets enter through the West–South area (position approximate)', null, 'East reception'],
      ['ticket', 758, 1042, 'eplus QR exchange · Near Kokusai-tenjijo Station · Same-day exchange from 8:00 to 12:30. After 12:30, use the Entrance Plaza exchange (position approximate).'],
      ['cosplay', 156, 430, 'C109 cosplay area · East 8, inside and outside the hall · Days 1–2 10:30–16:30, Day 3 10:30–16:00', null, 'Cosplay'],
      ['cosplay', 4, 648, 'C109 cosplay area · "antenna site" outside East 7 · Days 1–3 13:00–16:00 (position approximate)', null, 'Cosplay'],
      ['cosplay', 672, 556, 'C109 cosplay area · garden outside the Conference Tower 1F (its north side) · Days 1–2 10:30–16:30, Day 3 10:30–16:00 (position approximate)', null, 'Cosplay'],
    ],
  },
  'B1': {
    name: 'Underground parking',
    rooms: [venueRoom(272, 477, 208, 92, 'East Underground Parking', 'room'), venueRoom(685, 465, 148, 84, 'Conference Tower Parking', 'room')],
    facilities: [
      ['parking', 354, 520, 'East Halls underground parking · no parking for general visitors at C109 (come by public transport)'],
      ['parking', 742, 515, 'Conference Tower underground parking · no parking for general visitors at C109 (come by public transport)'],
    ],
  },
};

// Every way between floors that is not in the survey (data/venue_structure.js), read from Tokyo Big Sight's own floor map
// (https://www.bigsight.jp/english/visitor/floormap/). [kind, name, [floor, x, y], [floor, x, y]]; a lift is [name, x, y, floors].
// One list for all floors, so a lift cannot stand in two places or serve different floors depending on where you look.
const venueFlights = [
  ['escalator', 'Entrance Hall · straight up to the Conference Tower 6F', ['2F', 676, 497], ['6F', 734, 497]],
  ['escalator', 'Entrance Hall · down to the Reception Hall', ['2F', 690, 490], ['1F', 702, 490]],
  ['escalator', 'Event Plaza · down to the Central Terminal side', ['2F', 767, 462], ['1F', 767, 474]],
  ['escalator', 'North Concourse · down to Restaurant Avenue', ['2F', 650, 485], ['1F', 637, 485]],
  ['escalator', 'East Galleria · up to the 3F restaurant', ['2F', 216, 482], ['3F', 203, 482]],
  ['escalator', 'Conference Tower · 6F to 7F', ['6F', 736, 480], ['7F', 736, 468]],
  ['escalator', 'South lobby · 2F to 3F', ['2F', 883, 226], ['3F', 883, 214]],
  ['escalator', 'South lobby · 3F to 4F', ['3F', 876, 226], ['4F', 876, 214]],
];
const venueLifts = [
  ['East Galleria · west end', 214, 461, ['1F', '2F']],
  ['East Galleria · between East 2 and 3', 299.6, 457, ['1F', '2F']],
  ['East Galleria · between East 4 and 5', 371, 503, ['1F', '2F']],
  ['East Galleria · entrance end', 486, 503, ['1F', '2F']],
  ['East Halls parking', 448, 499, ['B1', '1F']],
  ['North Concourse · Restaurant Avenue', 652, 494, ['1F', '2F']],
  ['Conference Tower · north leg', 742.6, 502.7, ['B1', '1F', '2F', '6F', '7F', '8F']],
  ['Conference Tower · east leg', 742.4, 450.8, ['1F', '2F', '6F', '7F', '8F']],
  ['Entrance Plaza · Central Terminal', 812, 592, ['1F', '2F']],
  ['West Halls · West 1 and 3 entrance', 708, 417, ['1F', '2F', '4F']],
  ['South Halls · West–South link', 800, 206, ['1F', '2F', '4F']],
  ['South lobby', 884, 205, ['1F', '2F', '3F', '4F']],
  ['South Halls · between 1 / 3 and 2 / 4', 869, 145, ['1F', '2F', '4F']],
  ['South Halls · South 2 and 4', 869, 63, ['1F', '2F', '4F']],
  ['South Parking', 860, 28, ['1F', '2F', '4F', '5F']],
  ['South Connecting Passage · Rooftop Terrace', 874, 411, ['2F', '3F']],
];

// Walking routes from the two stations to each hall block, on the same grid. A route is the station's legs (to the Main
// Gate on the 2F Entrance Plaza) followed by the hall's legs (from the Main Gate). Each leg is on one floor; 1F legs
// outside are at street level, 2F legs outside are on the raised deck. "via" says how you reach the leg, "inside" marks
// legs inside a building. The outdoor legs follow the walkways in OpenStreetMap (site.js) and the arrows on the venue's
// own facility guide and Comiket's C109 map of the way from Kokusai-tenjijo Station (East Promenade, Yagura Bridge);
// the indoor legs follow the concourses above. The East 7-8 Link Space end is approximate.
const venueRoutes = {
  from: {
    yurikamome: {
      name: 'Tokyo Big Sight Sta. (Yurikamome)',
      legs: [
        { floor: '2F', step: 'Walk the raised deck from the station to the Entrance Plaza',
          points: [[903, 660], [888, 641], [873, 633], [817, 578], [813, 560], [810, 537], [780, 500], [758, 482]] },
      ],
    },
    rinkai: {
      name: 'Kokusai-tenjijo Sta. (Rinkai Line)',
      legs: [
        { floor: '1F', step: 'Leave the station to the right and follow the East Promenade (イーストプロムナード) toward Tokyo Big Sight',
          points: [[699, 1048], [699, 1040], [713, 1040], [722, 1031], [734, 1031], [772, 1032], [770, 934], [769, 845], [769.9, 734]] },
        { floor: '2F', via: 'Up onto the deck', step: 'Cross Yagura Bridge (やぐら橋) over the main road to the Entrance Plaza',
          points: [[769.9, 699], [766, 650], [762, 600], [760, 560], [765, 537], [762, 500], [758, 482]] },
      ],
    },
  },
  to: {
    e123: {
      name: 'East 1–3',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, then the North Concourse to the East Galleria',
          points: [[758, 482], [743, 480], [722, 478], [690, 480], [655, 494], [638, 502], [584, 540], [540, 514], [508, 490], [502.5, 467]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to East 1',
          points: [[479.5, 467.2], [478.6, 453]] },
      ],
    },
    e7: {
      name: 'East 7',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, along the North Concourse and the whole East Galleria',
          points: [[758, 482], [743, 480], [722, 478], [690, 480], [655, 494], [638, 502], [584, 540], [540, 514], [505, 488], [470, 483], [262, 484], [246, 499]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to the Link Space, then East 7 (approximate)',
          points: [[222.2, 500.7], [196, 486], [165, 483], [151.5, 490], [151.5, 506]] },
      ],
    },
    e8: {
      name: 'East 8 · Indoor cosplay',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, along the North Concourse and the whole East Galleria',
          points: [[758, 482], [743, 480], [722, 478], [690, 480], [655, 494], [638, 502], [584, 540], [540, 514], [505, 488], [470, 483], [262, 484], [246, 499]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to the Link Space, then East 8 (approximate)',
          points: [[222.2, 500.7], [196, 486], [166, 481], [159, 474], [159, 452]] },
      ],
    },
    w12: {
      name: 'West 1–2',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate into the Entrance Hall and the South Concourse',
          points: [[758, 482], [743, 480], [722, 474], [716, 444], [730, 412], [757, 392], [766.5, 382]] },
        { floor: '1F', inside: true, via: 'Escalator down to 1F', step: 'West Atrium, between West 1 and West 2',
          points: [[766.3, 370.8], [766, 352]] },
      ],
    },
    // C109-day routes (C109 catalog notes, p18–19): where to queue, not the everyday way in. "only" lists the
    // stations a route starts from; "direct" replaces the station's own legs.
    c109ws: {
      name: 'C109 West–South reception',
      event: true,
      note: 'C109 day: this reception is for early entry with a West–South ticket (from 8:00; you then wait on the West rooftop until 10:30). Morning and afternoon entry have no reception: staff send you from the station to Promenade Park or, for morning entry, the East parking lot. Follow the staff; they may change the way.',
      legs: [
        { floor: '2F', step: "C109 West–South reception, beside Tully's by the Event Plaza (position approximate)", points: [[758, 482], [788, 480], [800, 485]] },
      ],
    },
    c109east: {
      name: 'C109 East-area reception',
      event: true,
      only: ['rinkai'],
      note: 'C109 day: the reception for early entry with an East-area ticket (from 8:00, in at 10:30); morning entry can also choose to wait here. From 12:00, East-area tickets enter through the West–South area. Comiket draws this way from Kokusai-tenjijo Station. Follow the staff; the last stretch into the parking lot is approximate.',
      direct: {
        rinkai: [
          { floor: '1F', step: 'Leave the station to the right and follow the East Promenade toward Tokyo Big Sight',
            points: [[699, 1048], [699, 1040], [713, 1040], [722, 1031], [734, 1031], [772, 1032], [770, 934]] },
          { floor: '1F', step: 'Turn left past Ariake Park Building, then right toward the road along the East halls',
            points: [[770, 934], [711, 934], [681, 939], [643, 940], [593, 923], [548, 919], [543, 849], [541, 784], [537, 690], [541, 645]] },
          { floor: '1F', step: 'Follow the road along the East halls to the East parking lot past East 7. The reception is at the far end.',
            points: [[541, 645], [490, 644], [108, 649], [44, 652], [10, 658], [-17, 674], [-36, 694], [-48, 718], [-90, 745], [-130, 750]] },
        ],
      },
    },
    s12: {
      name: 'South 1–2',
      legs: [
        { floor: '2F', step: 'Across the Entrance Plaza under the tower, past the Event Plaza, then the South Connecting Passage',
          points: [[758, 482], [800, 476], [860, 476], [873, 466], [873.5, 240], [874, 180], [866, 169]] },
        { floor: '1F', inside: true, via: 'Escalator down to 1F', step: 'Through the side door into South 1; South 2 is to the right (approximate)',
          points: [[865.7, 158], [868.5, 163], [868.5, 174.5], [861.5, 174.5]] },
      ],
    },
  },
};
