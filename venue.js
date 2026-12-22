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
      { points: [[664.6, 458], [757.6, 458], [757.6, 506.6], [723.6, 506.6], [723.2, 553], [667.4, 553], [667.4, 506], [664.6, 506]], label: 'Conference Tower', kind: 'room' },
      venueRoom(675, 508, 40, 44, 'Reception Hall', 'walk'),
      venueRoom(674, 463, 39.5, 13, '101–102', 'walk'),
      venueRoom(723.6, 460, 9.6, 11, '103–104', 'walk'),
      venueRoom(717, 529, 103, 73, 'Central Terminal', 'walk'),
      { points: [[566, 579], [609, 580], [651.6, 536], [651.6, 520], [663, 509], [634, 508], [606, 514], [572, 548], [560, 570]], label: 'Restaurant Avenue', kind: 'walk' },
      { points: [[847, 217], [858, 206], [875, 206], [876.6, 219], [887, 229.6], [866, 250], [847, 231]], label: 'South lobby', kind: 'walk' },
      { points: [[800.6, 407], [832, 438], [821, 447], [771, 447], [774.6, 433.4]], label: 'Food court', kind: 'walk' },
      venueRoom(788, 2, 82, 34, 'South Parking', 'room'),
    ],
    facilities: [
      ['entry', 163, 484, 'East 7–8 Link Space', ['OUT'], 'East 7–8'],
      ['wc', 156, 472, 'East 7–8 Link Space · East 8 side'],
      ['accessible', 156, 489.6, 'East 7–8 Link Space · East 7 side'],
      ['locker', 118, 473.4, 'East 7–8 Link Space'],
      ['accessible', 197.5, 497.6, 'East Galleria · by East 6'],
      ['locker', 207.5, 500.6, 'East Galleria · by East 6'],
      ['accessible', 292.2, 498, 'East Galleria · between East 5 and 6'],
      ['locker', 303.8, 500.6, 'East Galleria · between East 5 and 6'],
      ['accessible', 310.5, 463, 'East Galleria · between East 2 and 3'],
      ['locker', 298.4, 459.6, 'East Galleria · between East 2 and 3'],
      ['wc', 386.5, 498.4, 'East Galleria · between East 4 and 5'],
      ['accessible', 405.5, 463.4, 'East Galleria · between East 1 and 2'],
      ['locker', 393.4, 460, 'East Galleria · between East 1 and 2'],
      ['accessible', 469.8, 491, 'East Galleria · by East 4'],
      ['locker', 486.7, 460.5, 'East Galleria · by East 1'],
      ['aid', 478.6, 505.4, 'East Galleria · by East 4 · Tokyo Big Sight first aid point; on C109 days the first aid rooms are in East 1, Conference Tower 1F and South 1 2F (position approximate)'],
      ['accessible', 730.5, 317.6, 'West Atrium · inner corner, West 1 side'],
      ['wc', 802.5, 317.6, 'West Atrium · inner corner, West 2 side'],
      ['wc', 742.8, 403, 'West Atrium · by the entrance'],
      ['accessible', 755.6, 406.6, 'West Atrium · by the entrance'],
      ['locker', 727.4, 330, 'West Atrium · West 1 side'],
      ['locker', 806, 330, 'West Atrium · West 2 side'],
      ['aid', 754, 398.2, 'West Atrium · by the entrance · Tokyo Big Sight first aid point; on C109 days the first aid rooms are in East 1, Conference Tower 1F and South 1 2F (position approximate)'],
      ['wc', 864, 31.6, 'South Parking 1F, behind South 2'],
      ['accessible', 848, 220, 'South lobby'],
      ['food', 644, 527, 'Starbucks Coffee · Restaurant Avenue (place in the row approximate)', null, 'Starbucks'],
      ['food', 613, 533, 'Udon to Omusubi Daikichi · Restaurant Avenue (place in the row approximate)', null, 'Daikichi'],
      ['food', 587, 567, 'Hibiya Matsumotoro · Restaurant Avenue (place in the row approximate)', null, 'Matsumotoro'],
      ['food', 613, 568, 'Cafeteria Mermaid · Restaurant Avenue (place in the row approximate)', null, 'Mermaid'],
      ['food', 804, 441, 'Food court and beer Eat iT!, beside West 2', null, 'Eat iT!'],
      ['entry', 728.4, 505, 'Conference Tower entrance', ['OUT'], 'Tower'],
      ['accessible', 743, 479.4, 'Conference Tower · beside the lifts'],
      ['wc', 670, 488.4, 'Conference Tower · beside room 101'],
      // C109
      ['changing', 695, 530, "C109 women's changing room · Conference Tower 1F · cosplay registration here until 15:30 (¥500 a day) · 10:30–17:30, Day 3 until 17:00", null, 'Changing'],
      ['aid', 719, 484, 'C109 first aid room · Conference Tower 1F, beside the changing room (position approximate)'],
      ['aid', 438, 462.6, 'C109 first aid room · East 1 Hall organiser office, Galleria side'],
      ['hq', 343, 462.6, 'C109 East Area HQ · East 2 Hall, Galleria side · information, lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00, valuables handed in here · official shop', null, 'HQ'],
      ['hq', 158, 476, 'C109 information · East 7 by the Link Space · lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00', null, 'Info'],
      ['hq', 752.6, 346, 'C109 West Area HQ · West Atrium · information, lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00 · official shop (the Organizer\'s HQ is upstairs on 2F)', null, 'HQ'],
      ['intl', 762, 342, 'International Desk · West Atrium, between West 1 and 2 · Help in English, Chinese and Korean (position approximate)'],
      ['hq', 861.4, 112.4, 'C109 information · South 2 Hall · lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00', null, 'Info'],
      ['hq', 852, 201.4, 'C109 South Area HQ · South 1 Hall, entrance end', null, 'HQ'],
      ['cosplay', 156, 430, 'C109 cosplay area · East 8, inside and outside the hall · Days 1–2 10:30–16:30, Day 3 10:30–16:00', null, 'Cosplay'],
      ['cosplay', 4, 648, 'C109 cosplay area · "antenna site" outside East 7 · Days 1–3 13:00–16:00 (position approximate)', null, 'Cosplay'],
      ['cosplay', 672, 556, 'C109 cosplay area · garden outside the Conference Tower 1F (its north side) · Days 1–2 10:30–16:30, Day 3 10:30–16:00 (position approximate)', null, 'Cosplay'],
    ],
  },
  '2F': {
    name: 'Entrances & concourses',
    rooms: [
      venueWalk([[187, 452.8], [519, 453.5], [519.6, 460], [500, 520], [483.5, 520], [470, 508.4], [178.5, 508.3], [187, 498.7]], 'East Galleria'),
      venueWalk([[515.5, 491], [586, 531.3], [575, 556.5], [502.5, 515]], 'Connecting Bridge'),
      venueWalk([[586, 531.3], [596.5, 538], [628, 504.2], [667, 504.2], [652, 520.8], [652, 536], [637.3, 550.5], [622.8, 550.2], [594, 579.3], [579, 564.5], [583, 560.5], [575, 556.5]], 'North Concourse'),
      venueWalk([[617, 449], [736, 449], [736, 504.2], [617, 504.2]], 'Entrance Hall'),
      { points: [[736, 445.3], [798, 445.3], [798, 507], [868, 515], [868, 552.5], [820, 553], [819, 602.4], [716, 602.4], [715.5, 553], [722, 504.2], [736, 504.2]], label: 'Entrance Plaza', kind: 'court' },
      { points: [[814, 448], [868, 448], [868, 504], [814, 504]], label: 'Event Plaza', kind: 'court' },
      venueWalk([[724, 389.3], [746, 393.4], [760, 379.8], [774, 379.7], [781.5, 387.8], [767.3, 403], [752.7, 417.7], [738.2, 432.5], [723.9, 448], [684, 448], [724, 405]], 'South Concourse'),
      venueWalk([[872.5, 246], [883.5, 246], [883.5, 461], [877, 489], [872.5, 489]], 'South Connecting Passage'),
      venueRoom(800, 211, 28, 17, 'Meeting rooms A–B', 'walk'),
      venueRoom(874.5, 27, 12, 185, 'South Concourse', 'walk'),
      venueRoom(788, 2, 82, 34, 'South Parking', 'room'),
      { points: [[847, 217], [858, 206], [875, 206], [876.6, 219], [887, 229.6], [866, 250], [847, 231]], label: 'South lobby', kind: 'walk' },
    ],
    facilities: [
      ['accessible', 199, 503.8, 'East Galleria · by East 6'],
      ['food', 278, 497, 'Curry shop C&C Dining · East Galleria', null, 'C&C'],
      ['wc', 296.4, 503.6, 'East Galleria · between East 5 and 6'],
      ['wc', 306.4, 457.4, 'East Galleria · between East 2 and 3'],
      ['food', 325, 464, 'Tsukiji Shokudo Genchan · East Galleria', null, 'Genchan'],
      ['food', 372.6, 497.4, 'Royal Cafeteria · East Galleria', null, 'Royal'],
      ['wc', 391.2, 503.8, 'East Galleria · between East 4 and 5'],
      ['wc', 400.8, 457.6, 'East Galleria · between East 1 and 2'],
      ['food', 420, 464, 'Tokyo Bay Kitchen · East Galleria', null, 'Bay Kitchen'],
      ['shop', 457.6, 504, 'FamilyMart · East Galleria', null, 'FamilyMart'],
      ['accessible', 506.4, 457.8, 'East Galleria · by East 1'],
      ['info', 479.8, 478, 'East exhibition information'],
      ['locker', 476, 456.6, 'East Galleria · by East 1'],
      ['food', 634.6, 453.4, 'Pronto · Entrance Hall (beside Lawson, position approximate)', null, 'Pronto'],
      ['shop', 643.8, 453.6, 'Lawson · Entrance Hall', null, 'Lawson'],
      ['accessible', 658.4, 453.4, 'Entrance Hall'],
      ['locker', 676, 452, 'Entrance Hall'],
      ['info', 678.6, 428, 'Visitor & Business Center · copies, luggage storage, prayer room · Entrance Hall', null, 'Visitor Center'],
      ['atm', 718.8, 458, 'Entrance Hall · by the Main Gate'],
      ['shop', 678, 492.6, 'Services Corner · Entrance Hall', null, 'Services'],
      ['info', 711.2, 487.6, 'Entrance Hall information counter'],
      ['locker', 650, 495.8, 'Entrance Hall · East side'],
      ['entry', 735, 476.4, 'Main Gate', ['OUT'], 'Main Gate'],
      ['food', 768.6, 383.8, 'Café Terrace Royal · South Concourse, over the Atrium', null, 'Café Royal'],
      ['food', 844.6, 453, "Tully's Coffee · Event Plaza", null, "Tully's"],
      ['shop', 832, 499.6, '7-Eleven · Event Plaza', null, '7-Eleven'],
      ['accessible', 854, 499.8, 'Event Plaza'],
      ['shop', 843, 219, 'Lawson South · South lobby', null, 'Lawson'],
      ['info', 857, 212.6, 'South Concourse information'],
      ['accessible', 846, 203, 'South lobby'],
      ['locker', 885, 214, 'South Concourse'],
      ['accessible', 867.8, 111.4, 'South Concourse · South 2'],
      // C109
      ['hq', 742, 392, "C109 Organizer's HQ · West Atrium 2F (position approximate)", null, 'HQ'],
      ['intl', 511, 499.6, 'International Desk · East Galleria, near the connecting bridge by East 1 · Help in English, Chinese and Korean (position approximate)'],
      ['aid', 833, 219, 'C109 first aid room · South 1 Hall 2F (position approximate)'],
      ['queue', 800, 485, WEST_SOUTH_RECEPTION, null, 'W–S reception'],
      ['ticket', 792, 522, 'eplus QR exchange · Entrance Plaza under the Conference Tower · Same-day exchange from 12:30. Exchange for later days from 13:30 (position approximate).'],
    ],
  },
  '3F': {
    name: 'East dining & South rooftop terrace',
    rooms: [
      { points: [[187, 462], [219.4, 462], [219.4, 478], [211, 478], [211, 498], [187, 498]], label: 'East 3F restaurant', kind: 'court' },
      venueRoom(873.2, 250, 10.8, 170, 'South Rooftop Terrace', 'walk'),
      { points: [[847, 217], [858, 206], [874.6, 206], [876.6, 219], [887, 229.6], [866, 250], [847, 231]], label: 'South 3F lobby', kind: 'court' },
    ],
    facilities: [
      ['food', 200, 482, 'Hong Kong dim sum Le Parc · East Galleria 3F', null, 'Le Parc'],
      ['food', 872, 214, 'South Bento Stand · South 3F lobby', null, 'Bento'],
      ['accessible', 851.8, 212, 'South 3F lobby'],
    ],
  },
  '4F': {
    name: 'West and South upper halls',
    rooms: [
      ...c109VenueGeometry.exterior.filter(([, , floor]) => floor === 4).map(([id, , , points]) => ({
        points, label: `${id[0] === 'W' ? 'West' : 'South'} ${id[1]} · C109 company booths`, kind: 'hall',
      })),
      ...c109VenueGeometry.roofDecks.map(([label, points]) => venueWalk(points, label)),
      venueRoom(875.4, 27, 12.6, 185, 'South Concourse', 'walk'),
      { points: [[724, 312], [816.6, 310.6], [794.4, 333], [746.4, 333], [746.4, 381], [753.8, 390.4], [738.8, 405.4], [724, 411]], label: 'West 3–4 corridor', kind: 'walk' },
      { points: [[847, 217], [858, 206], [875, 206], [876.6, 219], [887, 229.6], [866, 250], [847, 231]], label: 'South 3 lobby', kind: 'walk' },
    ],
    facilities: [
      ['locker', 732.6, 394.4, 'West Hall 3 entrance'],
      ['wc', 818, 353, 'West Rooftop Exhibition Area'],
      ['accessible', 853.6, 212.8, 'South Hall 3 lobby'],
      ['wc', 871.4, 140, 'South Halls concourse · South 3'],
      ['wc', 871.4, 58, 'South Halls concourse · South 4'],
      ['accessible', 788, 60, 'South 4 · bay side'],
      ['accessible', 788, 184, 'South 3 · bay side'],
      ['food', 838, 213, 'Food Square · South 4F', null, 'Food Square'],
      ['cosplay', 835, 340, 'C109 cosplay area · West rooftop exhibition area · Days 1–2 12:00–16:30, Day 3 12:00–16:00', null, 'Cosplay'],
      ['queue', 840, 282, 'C109 early-entry waiting area (West–South tickets) · West rooftop exhibition area, after reception until the 10:30 opening', null, 'Waiting'],
    ],
  },
  '5F': {
    name: 'South parking access',
    rooms: [venueRoom(788, 2, 82, 34, 'South Parking', 'room')],
    facilities: [
      ['parking', 812, 23, 'South Halls parking access · no parking for general visitors at C109 (come by public transport)'],
    ],
  },
  '6F': {
    name: 'Conference Tower',
    rooms: [towerPlate(74, 30, 7), venueRoom(752.6, 461, 29.8, 30.6, '605–608'), venueRoom(751.8, 496, 31.2, 9.8, '601–604'), venueRoom(751.8, 447.4, 31.2, 9.8, '609–610')],
    facilities: [
      ['wc', 751.6, 508.8, 'Conference Tower 6F · beside room 601'],
      ['wc', 751.6, 443.2, 'Conference Tower 6F · beside room 609'],
      ['accessible', 801.2, 497, 'Conference Tower 6F · lobby, beside room 604'],
      ['accessible', 801.2, 455.6, 'Conference Tower 6F · lobby, beside room 610'],
      ['changing', 792.6, 479.4, "C109 men's changing room · Conference Tower 6F · 10:30–17:30, Day 3 until 17:00 (room position approximate)", null, 'Changing'],
    ],
  },
  '7F': {
    name: 'International Conference Hall',
    rooms: [towerPlate(91, 37, 6), { points: [[772.6, 495.6], [755, 495.6], [748.7, 488], [748.7, 464.1], [755, 456.9], [772.6, 456.9], [785.8, 467.9], [785.8, 484.9]], label: 'International Conference Hall', kind: 'hall' }, venueRoom(725.8, 508.8, 17.6, 8.6, '701–702'), venueRoom(725.8, 434.8, 17.6, 8.6, '703')],
    facilities: [
      ['accessible', 756.6, 514, 'Conference Tower 7F · beside room 702'],
      ['accessible', 756.6, 438.6, 'Conference Tower 7F · beside room 703'],
      ['cloak', 731.2, 493.6, 'C109 paid cloakroom · Conference Tower 7F · 10:30–16:30, Day 3 until 16:00 · ¥500 an item, +¥300 over 120 cm (position approximate)', null, 'Cloak'],
    ],
  },
  '8F': {
    name: 'Conference rooms 801–805',
    rooms: [towerPlate(106), venueRoom(762, 447, 11, 7, '801'), venueRoom(762, 434.4, 10.6, 9.2, '802–803'), venueRoom(799.4, 470, 9.6, 12, '804–805'), venueRoom(753, 506.4, 34, 12.2, 'Restaurant', 'court')],
    facilities: [
      ['wc', 758.4, 452.6, 'Conference Tower 8F · beside room 801'],
      ['accessible', 760.4, 501.6, 'Conference Tower 8F · beside the restaurant'],
      ['food', 767.4, 513, 'Italian restaurant Al Porto', null, 'Al Porto'],
    ],
  },
  // Outdoor view: the site around the building. Positions come from OpenStreetMap (see site.js and
  // tools/osm_site.mjs), placed on this grid by the same fitted transform; the East 7-8 Link Space entrance is not
  // mapped in OpenStreetMap and stays approximate.
  'OUT': {
    name: 'Outdoor entrances',
    rooms: [venueRoom(-260, 20, 1400, 1090, '', 'ground')],
    // the home view and the zoom fades are set on this box; the ground reaches further west to the East parking lot
    view: [10, 60, 1100, 980],
    facilities: [
      ['entry', 744, 480, 'Main entrance · 2F Entrance Plaza', ['2F'], 'Main · 2F'],
      ['entry', 751, 510, 'Conference Tower entrance', ['1F'], 'Tower'],
      ['entry', 764, 390, 'West Exhibition Halls entrance', ['1F'], 'West'],
      ['entry', 838, 235, 'South Exhibition Halls entrance', ['1F'], 'South'],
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

// Every way between floors inside, from Tokyo Big Sight's plans for organizers (positions) and its floor map (which floors they
// join): [kind, name, [floor, x, y], [floor, x, y], width in metres, points in between as [x, y, metres]].
// A lift is [name, x, y, floors]. One list for all floors, so a lift cannot stand in two places.
const venueFlights = [
  ['stairs', 'East Galleria · by East 3', ['2F', 211.8, 470.5], ['1F', 224.5, 470.7], 4.6],
  ['escalator', 'East Galleria · by East 3', ['2F', 249, 474], ['1F', 236.3, 474.2], 2.9],
  ['stairs', 'East Galleria · by East 6 and 5', ['2F', 259, 486.8], ['1F', 271.2, 487], 3.3],
  ['escalator', 'East Galleria · by East 6 and 5', ['2F', 296.4, 486.8], ['1F', 284, 487], 2.9],
  ['stairs', 'East Galleria · between East 2 and 3', ['2F', 306.4, 473.6], ['1F', 319.6, 473.9], 3.3],
  ['escalator', 'East Galleria · between East 2 and 3', ['2F', 343.7, 474.2], ['1F', 331.3, 474.4], 2.9],
  ['stairs', 'East Galleria · between East 4 and 5', ['2F', 353.9, 487], ['1F', 367, 487.5], 3.3],
  ['escalator', 'East Galleria · between East 4 and 5', ['2F', 390.9, 487], ['1F', 378.2, 487.3], 2.9],
  ['stairs', 'East Galleria · between East 1 and 2', ['2F', 401.4, 474], ['1F', 414.4, 474.4], 3.3],
  ['escalator', 'East Galleria · between East 1 and 2', ['2F', 438.4, 474.5], ['1F', 425.8, 474.8], 2.9],
  ['stairs', 'East Galleria · by East 1', ['2F', 485.4, 471.2], ['1F', 472.5, 471.4], 2.6],
  ['escalator', 'East Galleria · by East 1', ['2F', 485.6, 475], ['1F', 473.4, 475.1], 2.9],
  ['escalator', 'East Galleria · by East 4', ['2F', 469.6, 489.3], ['1F', 457, 489.6], 6],
  ['stairs', 'East Galleria · by East 4', ['2F', 461.2, 495.9], ['1F', 448.8, 495.9], 2.6],
  ['escalator', 'East Galleria · up to the 3F restaurant', ['2F', 229.6, 469.2], ['3F', 219, 473.4], 2.4],
  ['stairs', 'North Concourse · down to Restaurant Avenue', ['2F', 640, 536.2], ['1F', 631, 545.2], 3],
  ['escalator', 'North Concourse · down to Restaurant Avenue', ['2F', 643, 539], ['1F', 633.8, 548.2], 2.7],
  ['escalator', 'Entrance Hall · straight up to the Conference Tower 6F', ['2F', 698.7, 492.8], ['6F', 729, 500.2], 3, [[687.6, 492.8, 13], [683.6, 492.8, 13], [683.6, 499.6, 13], [691.8, 499.7, 13]]],
  ['escalator', 'Entrance Hall · down to the Reception Hall', ['2F', 709, 492.8], ['1F', 721.8, 492.8], 3],
  ['escalator', 'Entrance Plaza · down to the Central Terminal', ['2F', 763.9, 470.6], ['1F', 763.9, 483.4], 1.3],
  ['escalator', 'Entrance Plaza · down to the Central Terminal', ['2F', 770.3, 470.6], ['1F', 770.3, 483.4], 1.3],
  ['stairs', 'South Concourse · down to the West Atrium', ['2F', 738.3, 389.4], ['1F', 747.4, 380.3], 1.8],
  ['escalator', 'South Concourse · down to the West Atrium', ['2F', 743.4, 391.4], ['1F', 752.6, 382.2], 4.8],
  ['escalator', 'South Concourse · up to West 3', ['2F', 721.2, 413.8], ['4F', 738.6, 396.4], 4],
  ['escalator', 'West Atrium · straight up to West 4', ['1F', 787, 368.4], ['4F', 787.6, 333.6], 3.2],
  ['escalator', 'South 1 · down from the South Concourse', ['2F', 866.3, 138.4], ['1F', 866.3, 151.8], 3.2],
  ['stairs', 'South 1 · down from the South Concourse', ['2F', 870.6, 138.4], ['1F', 870.6, 151.6], 2.2],
  ['escalator', 'South 2 · down from the South Concourse', ['2F', 866.3, 57.4], ['1F', 866.3, 70.8], 3.2],
  ['stairs', 'South 2 · down from the South Concourse', ['2F', 870.6, 57.4], ['1F', 870.6, 70.6], 2.2],
  ['escalator', 'South Concourse · up to South 3', ['2F', 882.6, 172], ['4F', 882.6, 148], 3],
  ['escalator', 'South Concourse · up to South 4', ['2F', 882.6, 92], ['4F', 882.6, 68], 3],
  ['escalator', 'South lobby · 1F to 2F', ['1F', 854.6, 229.4], ['2F', 863.8, 220.2], 2.2],
  ['escalator', 'South lobby · 2F to 3F', ['2F', 852.2, 227.2], ['3F', 860.2, 219.2], 2.2],
  ['escalator', 'South lobby · 3F to 4F', ['3F', 855.2, 229.6], ['4F', 864.4, 220.4], 2.2],
  ['escalator', 'Conference Tower · 6F to 7F', ['6F', 740.4, 486], ['7F', 740.4, 467], 3],
];
const venueLifts = [
  ['East Galleria · by East 3', 228.3, 457.4, ['1F', '2F']],
  ['East Galleria · between East 2 and 3', 297.6, 466.3, ['1F', '2F']],
  ['East Galleria · between East 4 and 5', 398.6, 495.3, ['1F', '2F']],
  ['East Galleria · by East 4', 467.6, 503.4, ['B1', '1F', '2F']],
  ['North Concourse · Restaurant Avenue', 648.8, 533.8, ['1F', '2F']],
  ['Conference Tower · beside the Main Gate', 739.4, 500.7, ['B1', '1F', '2F', '6F', '7F', '8F']],
  ['Conference Tower · South Concourse side', 739.4, 452.8, ['1F', '2F', '6F', '7F', '8F']],
  ['Entrance Plaza · Central Terminal', 815.8, 598.2, ['1F', '2F']],
  ['West Atrium · West 3 entrance', 728, 387, ['1F', '2F', '4F']],
  ['South lobby', 866.8, 223.6, ['1F', '2F', '3F', '4F']],
  ['South Halls · West–South link', 789, 214.6, ['1F', '2F', '4F']],
  ['South Halls · South 1 and 3', 871.4, 158, ['1F', '2F', '4F']],
  ['South Halls · South 2 and 4', 871.4, 77, ['1F', '2F', '4F']],
  ['South Parking', 868, 32.4, ['1F', '2F', '4F', '5F']],
  ['South Connecting Passage · Rooftop Terrace', 874, 427.6, ['2F', '3F']],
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
          points: [[903, 660], [888, 641], [873, 633], [817, 578], [808, 572], [800, 556], [784, 524], [758, 490]] },
      ],
    },
    rinkai: {
      name: 'Kokusai-tenjijo Sta. (Rinkai Line)',
      legs: [
        { floor: '1F', step: 'Leave the station to the right and follow the East Promenade (イーストプロムナード) toward Tokyo Big Sight',
          points: [[699, 1048], [699, 1040], [713, 1040], [722, 1031], [734, 1031], [772, 1032], [770, 934], [769, 845], [768, 733]] },
        { floor: '2F', via: 'Up onto the deck', step: 'Cross Yagura Bridge (やぐら橋) over the main road to the Entrance Plaza',
          points: [[768, 700], [768, 650], [767.4, 600], [767.4, 510], [758, 490]] },
      ],
    },
  },
  to: {
    e123: {
      name: 'East 1–3',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, then the North Concourse to the East Galleria',
          points: [[758, 490], [744, 479.8], [735, 479.8], [720, 478], [660, 478], [646, 498], [612, 536], [592, 546], [508, 498], [492, 480.4], [489, 471.2], [485.4, 471.2]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to East 1',
          points: [[472.5, 471.4], [457.6, 471.4], [457.6, 454]] },
      ],
    },
    e7: {
      name: 'East 7',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, along the North Concourse and the whole East Galleria',
          points: [[758, 490], [744, 479.8], [735, 479.8], [720, 478], [660, 478], [646, 498], [612, 536], [592, 546], [508, 498], [492, 480.4], [208, 480.4], [208, 470.5], [211.8, 470.5]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to the Link Space, then East 7 (approximate)',
          points: [[224.5, 470.7], [228, 471], [228, 478], [192, 479.8], [165, 480.6], [142, 484], [142, 506]] },
      ],
    },
    e8: {
      name: 'East 8 · Indoor cosplay',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, along the North Concourse and the whole East Galleria',
          points: [[758, 490], [744, 479.8], [735, 479.8], [720, 478], [660, 478], [646, 498], [612, 536], [592, 546], [508, 498], [492, 480.4], [208, 480.4], [208, 470.5], [211.8, 470.5]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to the Link Space, then East 8 (approximate)',
          points: [[224.5, 470.7], [228, 471], [228, 478], [192, 479.8], [165, 480], [142, 477], [142, 452]] },
      ],
    },
    w12: {
      name: 'West 1–2',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate into the Entrance Hall and the South Concourse',
          points: [[758, 490], [744, 479.8], [735, 479.8], [722, 479], [706, 466], [706, 440], [737, 400], [743.4, 391.4]] },
        { floor: '1F', inside: true, via: 'Escalator down to 1F', step: 'West Atrium, between West 1 and West 2',
          points: [[752.6, 382.2], [766.6, 368], [766.6, 348]] },
      ],
    },
    // C109-day routes (C109 catalog notes, p18–19): where to queue, not the everyday way in. "only" lists the
    // stations a route starts from; "direct" replaces the station's own legs.
    c109ws: {
      name: 'C109 West–South reception',
      event: true,
      note: 'C109 day: this reception is for early entry with a West–South ticket (from 8:00; you then wait on the West rooftop until 10:30). Morning and afternoon entry have no reception: staff send you from the station to Promenade Park or, for morning entry, the East parking lot. Follow the staff; they may change the way.',
      legs: [
        { floor: '2F', step: "C109 West–South reception, beside Tully's by the Event Plaza (position approximate)", points: [[758, 490], [786.6, 484.4], [791.6, 486.4], [800, 485]] },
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
          points: [[758, 490], [786.6, 484.4], [791.6, 486.4], [824, 476], [870, 476], [874.4, 470], [880.6, 452], [880.6, 250], [880.6, 134], [866.3, 134], [866.3, 138.4]] },
        { floor: '1F', inside: true, via: 'Escalator down to 1F', step: 'Through the side door into South 1; South 2 is to the right (approximate)',
          points: [[866.3, 151.8], [866.3, 156]] },
      ],
    },
  },
};
