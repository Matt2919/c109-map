// Approximate public wayfinding from Tokyo Big Sight's visitor and exhibition plans.
// Coordinates use the same schematic grid as the first-floor halls.
const venueFloorOrder = ['B1', '1F', '2F', '3F', '4F', '5F', '6F', '7F', '8F'];

const venueFacilityTypes = {
  wc: ['Restrooms', 'WC', '#387094'],
  accessible: ['Accessible restrooms', 'WC+', '#387094'],
  stairs: ['Stairs', 'ST', '#5f51a2'],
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
// the Conference Tower's floor plate, as OpenStreetMap outlines the tower (6F-8F plans are fitted into it)
const towerPlate = (label) => venueRoom(713, 424, 106, 104, label, 'room');

// C109 West–South reception (C109 catalog notes, p18–19)
const WEST_SOUTH_RECEPTION = "C109 West–South early-entry reception · Entrance Plaza 2F beside Tully's (by the Event Plaza) · early entry with a West–South ticket: reception from 8:00, then wait on the West rooftop until the 10:30 opening · morning entry (from 11:00) has no reception and waits in Promenade Park or the East parking lot; afternoon entry (about 12:30) waits in Promenade Park and comes in from the West side only · same-day afternoon wristbands on sale from 12:30 near the big screen on this plaza (position approximate)";
const C109_INFO_MAP = 'https://comiket.co.jp/info-a/TAFO/C109TAFO/C109_InternationalMap.pdf';
const C109_ENTRY_HELP = new Set(['queue', 'ticket', 'intl']);
// Each facility entry is [type, x, y, location, optional connecting floors, optional short name for its map label].
const venueLevels = {
  '1F': {
    name: 'Exhibition halls',
    rooms: [
      venueRoom(688, 465, 157, 78, 'Conference Tower', 'room'),
      venueRoom(696, 475, 72, 44, 'Reception Hall', 'walk'),
      venueRoom(788, 477, 47, 42, '101–104', 'walk'),
      venueRoom(688, 543, 157, 28, 'Central Terminal', 'walk'),
      venueRoom(599, 469, 58, 28, 'Restaurant Avenue', 'walk'),
    ],
    facilities: [
      ['entry', 163, 484, 'East 7–8 Link Space', ['OUT'], 'East 7–8'],
      ['wc', 154, 471, 'East 7–8 Link Space'],
      ['accessible', 177, 472, 'East 7–8 Link Space'],
      ['locker', 172, 496, 'East 7–8 Link Space'],
      ['wc', 245, 480, 'East Galleria · East 3 / 6'],
      ['elevator', 224, 474, 'East Galleria · West end', ['2F']],
      ['escalator', 267, 482, 'East Galleria · East 3 / 6', ['2F']],
      ['wc', 333, 472, 'East Galleria · East 2 / 5'],
      ['elevator', 370, 490, 'East Galleria · Center', ['2F']],
      ['locker', 352, 485, 'East Galleria · Center'],
      ['escalator', 391, 478, 'East Galleria · East 2 / 5', ['2F']],
      ['accessible', 444, 478, 'East Galleria · East 1 / 4'],
      ['wc', 504, 480, 'East Galleria · Entrance end'],
      ['aid', 516, 498, 'East Galleria · Entrance end · Tokyo Big Sight first aid point; on C109 days the first aid rooms are in East 1, Conference Tower 1F and South 1 2F'],
      ['elevator', 494, 497, 'East Galleria · Entrance end', ['2F']],
      ['stairs', 311, 492, 'East Galleria · West half', ['2F']],
      ['stairs', 521, 468, 'East Galleria · Entrance end', ['2F']],
      ['wc', 729, 361, 'West Atrium · West 1 side'],
      ['wc', 773, 361, 'West Atrium · West 2 side'],
      ['elevator', 716, 410, 'West Atrium entrance', ['2F', '4F']],
      ['escalator', 748, 387, 'West Atrium', ['2F', '4F']],
      ['locker', 775, 412, 'West Atrium entrance'],
      ['aid', 739, 414, 'West Atrium entrance · Tokyo Big Sight first aid point; on C109 days the first aid rooms are in East 1, Conference Tower 1F and South 1 2F'],
      ['accessible', 795, 193, 'South 1 entrance end'],
      ['wc', 838, 78, 'South 2 · Parking end'],
      ['elevator', 851, 113, 'South Halls · Parking end', ['2F', '4F', '5F']],
      ['escalator', 837, 174, 'South Halls · South 1 end', ['2F']],
      ['food', 625, 480, 'North Concourse Restaurant Avenue'],
      ['entry', 763, 539, 'Conference Tower entrance', ['OUT'], 'Tower'],
      ['wc', 779, 525, 'Conference Tower · Reception Hall'],
      ['elevator', 822, 536, 'Conference Tower · Lobby', ['B1', '2F', '6F', '7F', '8F']],
      // C109
      ['changing', 732, 497, "C109 women's changing room · Conference Tower 1F · cosplay registration here until 15:30 (¥500 a day) · 10:30–17:30, Day 3 until 17:00", null, 'Changing'],
      ['aid', 732, 530, 'C109 first aid room · Conference Tower 1F, beside the changing room (position approximate)'],
      ['aid', 439, 456, 'C109 first aid room · East 1 Hall organiser office, Galleria side'],
      ['hq', 345, 456, 'C109 East Area HQ · East 2 Hall, Galleria side · information, lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00, valuables handed in here · official shop', null, 'HQ'],
      ['hq', 158, 476, 'C109 information · East 7 by the Link Space · lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00', null, 'Info'],
      ['hq', 748, 350, 'C109 West Area HQ · West Atrium · information, lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00 · official shop (the Organizer\'s HQ is upstairs on 2F)', null, 'HQ'],
      ['intl', 758, 342, 'International Desk · West Atrium, between West 1 and 2 · Help in English, Chinese and Korean (position approximate)'],
      ['hq', 843, 117, 'C109 information · South 2 Hall · lost and found Days 1–2 8:00–16:00, Day 3 8:00–15:00', null, 'Info'],
      ['hq', 845, 194, 'C109 South Area HQ · South 1 Hall, entrance end', null, 'HQ'],
      ['cosplay', 192, 446, 'C109 cosplay area · East 8, inside and outside the hall · Days 1–2 10:30–16:30, Day 3 10:30–16:00', null, 'Cosplay'],
      ['cosplay', 4, 648, 'C109 cosplay area · "antenna site" outside East 7 · Days 1–3 13:00–16:00 (position approximate)', null, 'Cosplay'],
      ['cosplay', 672, 556, 'C109 cosplay area · garden outside the Conference Tower 1F (its north side) · Days 1–2 10:30–16:30, Day 3 10:30–16:00 (position approximate)', null, 'Cosplay'],
    ],
  },
  '2F': {
    name: 'Entrances & concourses',
    rooms: [
      venueWalk([[156, 460], [208, 451], [241, 459], [519, 459], [551, 477], [533, 505], [204, 501], [172, 512]], 'East Galleria'),
      venueWalk([[523, 472], [555, 473], [601, 444], [630, 428], [664, 430], [669, 451], [632, 455], [578, 494], [536, 511]], 'North Concourse'),
      venueRoom(647, 411, 133, 49, 'Entrance Hall', 'walk'),
      // the deck in front of and under the Conference Tower, over the Central Terminal; its south part follows the
      // edge of the deck walkways in OpenStreetMap
      { points: [[745, 459], [780, 459], [780, 424], [819, 424], [819, 503], [856, 502], [855, 508], [861, 514], [867, 514], [867, 547], [865, 550], [859, 552],
        [818, 551], [818, 578], [819, 588], [818, 602], [715, 601], [716, 528], [745, 528]], label: 'Entrance Plaza', kind: 'court' },
      // the covered deck east of the tower, as OpenStreetMap maps it
      { points: [[819, 447], [866, 448], [867, 502], [856, 502], [819, 503]], label: 'Event Plaza', kind: 'court' },
      venueWalk([[682, 414], [712, 414], [740, 392], [747, 337], [771, 339], [765, 402], [787, 421], [773, 439], [735, 420], [713, 440], [682, 437]], 'South Concourse'),
      venueWalk([[801, 441], [825, 444], [854, 384], [865, 316], [866, 203], [842, 194], [842, 166], [885, 170], [890, 319], [877, 392], [845, 462]], 'South Connecting Passage'),
      venueRoom(784, 185, 64, 39, 'South 1–2 entrance', 'walk'),
      venueRoom(860, 75, 40, 101, 'South Parking', 'room'),
    ],
    facilities: [
      ['wc', 192, 484, 'East Galleria · Link Space end'],
      ['accessible', 257, 474, 'East Galleria · East 3 / 6'],
      ['elevator', 228, 469, 'East Galleria · West end', ['1F', '3F']],
      ['escalator', 292, 485, 'East Galleria · East 3 / 6', ['1F', '3F']],
      ['wc', 344, 486, 'East Galleria · Center'],
      ['elevator', 380, 482, 'East Galleria · Center', ['1F', '3F']],
      ['food', 410, 472, 'East Galleria restaurants'],
      ['elevator', 503, 480, 'East Galleria · Entrance end', ['1F']],
      ['wc', 534, 488, 'East Galleria · Entrance end'],
      ['info', 567, 476, 'East exhibition information'],
      ['locker', 654, 448, 'North Concourse'],
      ['wc', 692, 420, 'Entrance Hall'],
      ['info', 738, 437, 'Entrance Hall information counter'],
      ['entry', 756, 460, 'Main Gate', ['OUT'], 'Main Gate'],
      ['stairs', 311, 492, 'East Galleria · West half', ['1F']],
      ['stairs', 520, 470, 'East Galleria · Entrance end', ['1F']],
      ['stairs', 720, 453, 'Entrance Plaza stairs', ['1F']],
      ['elevator', 773, 448, 'Conference Tower · Entrance Hall', ['1F', '6F', '7F', '8F']],
      ['escalator', 749, 395, 'South Concourse · West Atrium', ['1F', '4F']],
      ['food', 786, 422, 'South Concourse restaurants'],
      ['elevator', 863, 331, 'South Connecting Passage', ['1F']],
      ['entry', 825, 210, 'South 1–2 entrance', ['OUT'], 'South'],
      ['info', 849, 199, 'South Concourse information'],
      ['accessible', 864, 185, 'South Concourse'],
      ['locker', 878, 212, 'South Concourse'],
      ['elevator', 875, 168, 'South Halls · Parking end', ['1F', '4F', '5F']],
      // C109
      ['hq', 752, 352, "C109 Organizer's HQ · West Atrium 2F (position approximate)", null, 'HQ'],
      ['intl', 524, 477, 'International Desk · East Galleria, near the connecting bridge by East 1 · Help in English, Chinese and Korean (position approximate)'],
      ['aid', 815, 196, 'C109 first aid room · South 1 Hall 2F (position approximate)'],
      ['queue', 800, 485, WEST_SOUTH_RECEPTION, null, 'W–S reception'],
      ['ticket', 809, 518, 'eplus QR exchange · Entrance Plaza under the Conference Tower · Same-day exchange from 12:30. Exchange for later days from 13:30 (position approximate).'],
    ],
  },
  '3F': {
    name: 'East dining & South rooftop terrace',
    rooms: [
      venueRoom(205, 457, 116, 43, 'East Galleria dining', 'court'),
      venueWalk([[824, 283], [852, 287], [852, 233], [885, 204], [889, 174], [863, 170], [858, 188], [828, 216]], 'South Rooftop Terrace'),
      venueRoom(852, 156, 54, 33, 'South dining', 'court'),
    ],
    facilities: [
      ['food', 230, 479, 'East Galleria restaurant'],
      ['elevator', 269, 468, 'East Galleria dining', ['2F']],
      ['escalator', 283, 490, 'East Galleria dining', ['2F']],
      ['elevator', 838, 264, 'South Rooftop Terrace', ['2F', '4F']],
      ['food', 871, 173, 'South rooftop dining'],
      ['wc', 890, 183, 'South rooftop dining'],
      ['escalator', 860, 195, 'South Concourses', ['2F', '4F']],
    ],
  },
  '4F': {
    name: 'West and South upper halls',
    rooms: [
      // West Halls 3 and 4 and the rooftop area as OpenStreetMap maps them; C109 puts its company booths in West 3-4
      // and South 3-4
      { points: [[678, 311], [721, 311], [722, 410], [679, 410]], label: 'West 3 · C109 company booths', kind: 'hall' },
      { points: [[677, 254], [814, 254], [815, 310], [678, 311]], label: 'West 4 · C109 company booths', kind: 'hall' },
      venueWalk([[815, 310], [793, 332], [793, 380], [787, 380], [787, 390], [798, 390], [815, 405], [865, 405], [864, 254], [814, 254]], 'Rooftop Exhibition Area'),
      venueWalk([[830, 342], [843, 298], [843, 252], [807, 227], [782, 222], [779, 204], [812, 202], [866, 244], [869, 305], [854, 350]], 'West–South link'),
      venueRoom(782, 135, 74, 70, 'South 3 · C109 company booths'),
      venueRoom(782, 60, 74, 75, 'South 4 · C109 company booths'),
      venueRoom(856, 56, 24, 151, 'South Concourse', 'walk'),
      venueRoom(782, 42, 98, 18, '', 'walk'),
    ],
    facilities: [
      ['elevator', 686, 398, 'West Hall 3 entrance', ['1F', '2F']],
      ['locker', 710, 398, 'West Hall 3 entrance'],
      ['escalator', 740, 356, 'West rooftop entrance', ['2F']],
      ['wc', 834, 399, 'West Rooftop Exhibition Area'],
      ['elevator', 805, 222, 'West–South link'],
      ['accessible', 861, 181, 'South Hall 3 concourse'],
      ['wc', 868, 143, 'South Halls concourse'],
      ['elevator', 870, 111, 'South Hall 4 concourse', ['2F', '5F']],
      ['wc', 873, 65, 'South Hall 4 · Parking end'],
      ['escalator', 861, 96, 'South upper halls · Parking end', ['3F', '5F']],
      ['food', 868, 198, 'South Hall 3 food court'],
      ['cosplay', 835, 340, 'C109 cosplay area · West rooftop exhibition area · Days 1–2 12:00–16:30, Day 3 12:00–16:00', null, 'Cosplay'],
      ['queue', 840, 282, 'C109 early-entry waiting area (West–South tickets) · West rooftop exhibition area, after reception until the 10:30 opening', null, 'Waiting'],
    ],
  },
  '5F': {
    name: 'South parking access',
    rooms: [venueRoom(782, 32, 98, 30, 'South Parking', 'room'), venueRoom(856, 62, 24, 148, 'South 3–4 access', 'walk')],
    facilities: [
      ['parking', 809, 45, 'South Halls parking access · no parking for general visitors at C109 (come by public transport)'],
      ['accessible', 868, 69, 'South Halls parking access'],
      ['elevator', 868, 107, 'South elevator connection', ['2F', '4F']],
    ],
  },
  '6F': {
    name: 'Conference Tower',
    rooms: [towerPlate(''), venueRoom(720, 437, 36, 40, '601–604'), venueRoom(769, 437, 41, 40, '605–610'), venueRoom(722, 478, 88, 37, 'Conference Tower lobby', 'walk')],
    facilities: [
      ['elevator', 738, 491, 'Conference Tower · 6F lobby', ['1F', '2F', '7F', '8F']],
      ['escalator', 757, 500, 'Conference Tower · 6F lobby', ['7F']],
      ['wc', 791, 491, 'Conference rooms 609–610'],
      ['accessible', 805, 503, 'Conference Tower · 6F lobby'],
      ['changing', 777, 457, "C109 men's changing room · Conference Tower 6F · 10:30–17:30, Day 3 until 17:00 (room position approximate)", null, 'Changing'],
    ],
  },
  '7F': {
    name: 'International Conference Hall',
    rooms: [towerPlate(''), venueRoom(735, 438, 64, 56, 'International Conference Hall'), venueRoom(719, 442, 16, 47, '701–702'), venueRoom(784, 493, 28, 25, '703'), venueRoom(723, 494, 61, 25, 'Lobby', 'walk')],
    facilities: [
      ['elevator', 733, 504, 'Conference Tower · 7F lobby', ['1F', '2F', '6F', '8F']],
      ['escalator', 751, 502, 'Conference Tower · 7F lobby', ['6F', '8F']],
      ['wc', 771, 512, 'International Conference Hall lobby'],
      ['accessible', 808, 499, 'Conference Room 703 lobby'],
      ['cloak', 767, 507, 'C109 paid cloakroom · Conference Tower 7F · 10:30–16:30, Day 3 until 16:00 · ¥500 an item, +¥300 over 120 cm (position approximate)', null, 'Cloak'],
    ],
  },
  '8F': {
    name: 'Conference rooms 801–805',
    rooms: [towerPlate(''), venueRoom(719, 434, 30, 46, '801'), venueRoom(754, 434, 32, 34, '802–803'), venueRoom(787, 449, 25, 61, '804–805'), venueRoom(720, 484, 66, 33, 'Conference Tower lobby', 'walk')],
    facilities: [
      ['elevator', 767, 497, 'Conference Tower · 8F lobby', ['1F', '2F', '6F', '7F']],
      ['wc', 775, 478, 'Conference rooms 802–803'],
      ['accessible', 754, 481, 'Conference Tower · 8F lobby'],
      ['food', 732, 504, 'Conference Tower dining'],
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
      ['entry', 750, 475, 'Main entrance · 2F Entrance Plaza', ['2F'], 'Main · 2F'],
      ['entry', 750, 497, 'Conference Tower entrance', ['1F'], 'Tower'],
      ['entry', 764, 390, 'West Exhibition Halls entrance', ['1F'], 'West'],
      ['entry', 843, 231, 'South Exhibition Halls entrance', ['1F'], 'South'],
      ['entry', 500, 476, 'East Galleria · Access to East 1–3. East 4–6 are closed during C109.', ['1F', '2F'], 'East 1–3'],
      ['entry', 140, 466, 'East 7–8 Link Space entrance (approximate)', ['1F'], 'East 7–8'],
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
      ['cosplay', 192, 446, 'C109 cosplay area · East 8, inside and outside the hall · Days 1–2 10:30–16:30, Day 3 10:30–16:00', null, 'Cosplay'],
      ['cosplay', 4, 648, 'C109 cosplay area · "antenna site" outside East 7 · Days 1–3 13:00–16:00 (position approximate)', null, 'Cosplay'],
      ['cosplay', 672, 556, 'C109 cosplay area · garden outside the Conference Tower 1F (its north side) · Days 1–2 10:30–16:30, Day 3 10:30–16:00 (position approximate)', null, 'Cosplay'],
    ],
  },
  'B1': {
    name: 'Underground parking',
    rooms: [venueRoom(272, 477, 208, 92, 'East Underground Parking', 'room'), venueRoom(685, 465, 148, 84, 'Conference Tower Parking', 'room')],
    facilities: [
      ['parking', 354, 520, 'East Halls underground parking · no parking for general visitors at C109 (come by public transport)'],
      ['elevator', 448, 499, 'East Halls parking connection', ['1F']],
      ['parking', 742, 515, 'Conference Tower underground parking · no parking for general visitors at C109 (come by public transport)'],
      ['elevator', 808, 495, 'Conference Tower parking connection', ['1F', '2F']],
    ],
  },
};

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
          points: [[903, 660], [888, 641], [873, 633], [817, 578], [813, 560], [810, 537], [782, 500], [756, 462]] },
      ],
    },
    rinkai: {
      name: 'Kokusai-tenjijo Sta. (Rinkai Line)',
      legs: [
        { floor: '1F', step: 'Leave the station to the right and follow the East Promenade (イーストプロムナード) toward Tokyo Big Sight',
          points: [[699, 1048], [699, 1040], [713, 1040], [722, 1031], [734, 1031], [772, 1032], [770, 934], [769, 845], [767, 726]] },
        { floor: '2F', via: 'Up onto the deck', step: 'Cross Yagura Bridge (やぐら橋) over the main road to the Entrance Plaza',
          points: [[767, 726], [758, 690], [758, 600], [760, 560], [765, 537], [760, 500], [756, 462]] },
      ],
    },
  },
  to: {
    e123: {
      name: 'East 1–3',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, then the North Concourse to the East Galleria',
          points: [[756, 460], [740, 440], [700, 438], [664, 440], [630, 443], [600, 458], [575, 478], [548, 488], [522, 474]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to East 1',
          points: [[520, 470], [492, 476], [470, 470], [470, 445]] },
      ],
    },
    e7: {
      name: 'East 7',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, along the North Concourse and the whole East Galleria',
          points: [[756, 460], [740, 440], [700, 438], [664, 440], [630, 443], [600, 458], [575, 478], [548, 488], [520, 482], [400, 482], [311, 488]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to the Link Space, then East 7 (approximate)',
          points: [[311, 492], [240, 486], [190, 484], [163, 484], [130, 515]] },
      ],
    },
    e8: {
      name: 'East 8 · Indoor cosplay',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, along the North Concourse and the whole East Galleria',
          points: [[756, 460], [740, 440], [700, 438], [664, 440], [630, 443], [600, 458], [575, 478], [548, 488], [520, 482], [400, 482], [311, 488]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to the Link Space, then East 8 (approximate)',
          points: [[311, 492], [240, 486], [190, 484], [172, 476], [165, 440]] },
      ],
    },
    w12: {
      name: 'West 1–2',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate into the Entrance Hall and the South Concourse',
          points: [[756, 460], [745, 440], [735, 420], [749, 398]] },
        { floor: '1F', inside: true, via: 'Escalator down to 1F', step: 'West Atrium, between West 1 and West 2',
          points: [[748, 390], [746, 372]] },
      ],
    },
    // C109-day routes (C109 catalog notes, p18–19): where to queue, not the everyday way in. "only" lists the
    // stations a route starts from; "direct" replaces the station's own legs.
    c109ws: {
      name: 'C109 West–South reception',
      event: true,
      note: 'C109 day: this reception is for early entry with a West–South ticket (from 8:00; you then wait on the West rooftop until 10:30). Morning and afternoon entry have no reception: staff send you from the station to Promenade Park or, for morning entry, the East parking lot. Follow the staff; they may change the way.',
      legs: [
        { floor: '2F', step: "C109 West–South reception, beside Tully's by the Event Plaza (position approximate)", points: [[756, 462], [790, 478], [800, 485]] },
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
          points: [[756, 462], [796, 452], [812, 440], [835, 440], [855, 400], [866, 330], [868, 230], [845, 206], [830, 205]] },
        { floor: '1F', inside: true, via: 'Escalator down to 1F', step: 'South 1–2',
          points: [[837, 178], [820, 150]] },
      ],
    },
  },
};
