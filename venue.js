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
};

const venueRoom = (x, y, w, h, label, kind = 'hall') => ({
  points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], label, kind,
});
const venueWalk = (points, label) => ({ points, label, kind: 'walk' });
const towerPlate = (label) => venueRoom(665, 385, 158, 111, label, 'room');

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
      ['aid', 516, 498, 'East Galleria · Entrance end'],
      ['elevator', 494, 497, 'East Galleria · Entrance end', ['2F']],
      ['stairs', 311, 492, 'East Galleria · West half', ['2F']],
      ['stairs', 521, 468, 'East Galleria · Entrance end', ['2F']],
      ['wc', 729, 361, 'West Atrium · West 1 side'],
      ['wc', 773, 361, 'West Atrium · West 2 side'],
      ['elevator', 716, 410, 'West Atrium entrance', ['2F', '4F']],
      ['escalator', 748, 387, 'West Atrium', ['2F', '4F']],
      ['locker', 775, 412, 'West Atrium entrance'],
      ['aid', 739, 414, 'West Atrium entrance'],
      ['accessible', 795, 193, 'South 1 entrance end'],
      ['wc', 838, 78, 'South 2 · Parking end'],
      ['elevator', 851, 113, 'South Halls · Parking end', ['2F', '4F', '5F']],
      ['escalator', 837, 174, 'South Halls · South 1 end', ['2F']],
      ['food', 625, 480, 'North Concourse Restaurant Avenue'],
      ['entry', 763, 539, 'Conference Tower entrance', ['OUT'], 'Tower'],
      ['wc', 779, 525, 'Conference Tower · Reception Hall'],
      ['elevator', 822, 536, 'Conference Tower · Lobby', ['B1', '2F', '6F', '7F', '8F']],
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
      { points: [[745, 459], [819, 459], [819, 503], [856, 502], [855, 508], [861, 514], [867, 514], [867, 547], [865, 550], [859, 552],
        [818, 551], [818, 578], [819, 588], [818, 602], [715, 601], [716, 528], [745, 528]], label: 'Entrance Plaza', kind: 'court' },
      venueRoom(795, 417, 58, 38, 'Event Plaza', 'court'),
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
      venueRoom(655, 260, 76, 155, 'West Hall 3'),
      venueRoom(731, 260, 131, 75, 'West Hall 4'),
      venueWalk([[731, 335], [862, 335], [862, 418], [731, 418], [731, 393], [782, 393], [782, 351], [731, 351]], 'Rooftop Exhibition Area'),
      venueWalk([[830, 342], [843, 298], [843, 252], [807, 227], [782, 222], [779, 204], [812, 202], [866, 244], [869, 305], [854, 350]], 'West–South link'),
      venueRoom(782, 135, 74, 70, 'South Hall 3'),
      venueRoom(782, 60, 74, 75, 'South Hall 4'),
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
    ],
  },
  '5F': {
    name: 'South parking access',
    rooms: [venueRoom(782, 32, 98, 30, 'South Parking', 'room'), venueRoom(856, 62, 24, 148, 'South 3–4 access', 'walk')],
    facilities: [
      ['parking', 809, 45, 'South Halls parking access'],
      ['accessible', 868, 69, 'South Halls parking access'],
      ['elevator', 868, 107, 'South elevator connection', ['2F', '4F']],
    ],
  },
  '6F': {
    name: 'Conference Tower',
    rooms: [towerPlate(''), venueRoom(676, 399, 54, 43, '601–604'), venueRoom(749, 399, 61, 43, '605–610'), venueRoom(678, 443, 131, 39, 'Conference Tower lobby', 'walk')],
    facilities: [
      ['elevator', 702, 456, 'Conference Tower · 6F lobby', ['1F', '2F', '7F', '8F']],
      ['escalator', 730, 466, 'Conference Tower · 6F lobby', ['7F']],
      ['wc', 781, 456, 'Conference rooms 609–610'],
      ['accessible', 802, 469, 'Conference Tower · 6F lobby'],
    ],
  },
  '7F': {
    name: 'International Conference Hall',
    rooms: [towerPlate(''), venueRoom(698, 400, 95, 60, 'International Conference Hall'), venueRoom(674, 404, 24, 50, '701–702'), venueRoom(771, 459, 41, 27, '703'), venueRoom(680, 460, 91, 27, 'Lobby', 'walk')],
    facilities: [
      ['elevator', 695, 470, 'Conference Tower · 7F lobby', ['1F', '2F', '6F', '8F']],
      ['escalator', 722, 468, 'Conference Tower · 7F lobby', ['6F', '8F']],
      ['wc', 751, 479, 'International Conference Hall lobby'],
      ['accessible', 807, 465, 'Conference Room 703 lobby'],
    ],
  },
  '8F': {
    name: 'Conference rooms 801–805',
    rooms: [towerPlate(''), venueRoom(674, 396, 45, 49, '801'), venueRoom(726, 396, 48, 36, '802–803'), venueRoom(776, 412, 37, 65, '804–805'), venueRoom(675, 449, 98, 35, 'Conference Tower lobby', 'walk')],
    facilities: [
      ['elevator', 746, 463, 'Conference Tower · 8F lobby', ['1F', '2F', '6F', '7F']],
      ['wc', 758, 443, 'Conference rooms 802–803'],
      ['accessible', 726, 446, 'Conference Tower · 8F lobby'],
      ['food', 694, 470, 'Conference Tower dining'],
    ],
  },
  // Outdoor view: the site around the building. Positions come from OpenStreetMap (see site.js and
  // tools/osm_site.mjs), placed on this grid by the same fitted transform; the East 7-8 Link Space entrance is not
  // mapped in OpenStreetMap and stays approximate.
  'OUT': {
    name: 'Outdoor entrances',
    rooms: [venueRoom(-60, 20, 1120, 1090, '', 'ground')],
    facilities: [
      ['entry', 750, 475, 'Main entrance · 2F Entrance Plaza', ['2F'], 'Main · 2F'],
      ['entry', 750, 497, 'Conference Tower entrance', ['1F'], 'Tower'],
      ['entry', 764, 390, 'West Exhibition Halls entrance', ['1F'], 'West'],
      ['entry', 843, 231, 'South Exhibition Halls entrance', ['1F'], 'South'],
      ['entry', 500, 476, 'East Exhibition Halls entrance · Galleria', ['1F', '2F'], 'East 1–6'],
      ['entry', 140, 466, 'East 7–8 Link Space entrance (approximate)', ['1F'], 'East 7–8'],
      ['station', 958, 663, 'Yurikamome · Tokyo Big Sight Station (elevated, walkway to the 2F Entrance Plaza)'],
      ['station', 519, 987, 'Yurikamome · Ariake Station'],
      ['station', 653, 1062, 'Rinkai Line · Kokusai-tenjijo Station (underground)'],
      ['ferry', 917, 516, 'Water bus · Ariake Passenger Terminal'],
      ['bus', 840, 578, 'Bus · Tokyo Big Sight'],
      ['bus', 971, 644, 'Bus · Tokyo Big Sight Station'],
      ['bus', 603, 645, 'Bus · Tokyo Big Sight East Halls'],
      ['bus', 718, 993, 'Bus · Kokusai-tenjijo Station'],
      ['taxi', 755, 567, 'Taxi stand · Entrance Plaza'],
      ['taxi', 622, 1016, 'Taxi stand · Kokusai-tenjijo Station'],
    ],
  },
  'B1': {
    name: 'Underground parking',
    rooms: [venueRoom(272, 477, 208, 92, 'East Underground Parking', 'room'), venueRoom(685, 465, 148, 84, 'Conference Tower Parking', 'room')],
    facilities: [
      ['parking', 354, 520, 'East Halls underground parking'],
      ['elevator', 448, 499, 'East Halls parking connection', ['1F']],
      ['parking', 742, 515, 'Conference Tower underground parking'],
      ['elevator', 808, 495, 'Conference Tower parking connection', ['1F', '2F']],
    ],
  },
};

// Walking routes from the two stations to each hall block, on the same grid. A route is the station's legs (to the Main
// Gate on the 2F Entrance Plaza) followed by the hall's legs (from the Main Gate). Each leg is on one floor; 1F legs
// outside are at street level, 2F legs outside are on the raised deck. "via" says how you reach the leg, "inside" marks
// legs inside a building. The outdoor legs follow the walkways in OpenStreetMap (site.js) and the arrows on the venue's
// own facility guide; the indoor legs follow the concourses above. The East 7-8 Link Space end is approximate.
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
        { floor: '1F', step: 'Walk north along the promenade',
          points: [[699, 1046], [713, 1040], [722, 1031], [734, 1031], [732, 843], [749, 825], [748, 779], [758, 769], [757, 726]] },
        { floor: '2F', via: 'Up onto the deck', step: 'Cross the main road on the deck to the Entrance Plaza',
          points: [[757, 726], [757, 600], [760, 560], [765, 537], [760, 500], [756, 462]] },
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
    e456: {
      name: 'East 4–6',
      legs: [
        { floor: '2F', inside: true, step: 'Through the Main Gate and Entrance Hall, then the North Concourse to the East Galleria',
          points: [[756, 460], [740, 440], [700, 438], [664, 440], [630, 443], [600, 458], [575, 478], [548, 488], [522, 474]] },
        { floor: '1F', inside: true, via: 'Stairs down to 1F', step: 'Galleria 1F to East 4',
          points: [[520, 470], [492, 482], [440, 488], [430, 518]] },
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
      name: 'East 8',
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
    s12: {
      name: 'South 1–2',
      legs: [
        { floor: '2F', step: 'Across the Entrance Plaza and Event Plaza, then the South Connecting Passage',
          points: [[756, 462], [796, 452], [812, 440], [835, 440], [855, 400], [866, 330], [868, 230], [845, 206], [830, 205]] },
        { floor: '1F', inside: true, via: 'Escalator down to 1F', step: 'South 1–2',
          points: [[837, 178], [820, 150]] },
      ],
    },
  },
};
