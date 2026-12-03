export interface ShoreFind {
  id: string;
  name: string;
  region: string;
  x: number;
  y: number;
  unlockAfter?: string;
  rewardId: string;
  story: string;
}

// Each stop opens with the preceding rival's first win. Finds are optional,
// and their cards can be recovered here if they are later lost in a match.
export const SHORE_FINDS: ShoreFind[] = [
  {
    id: 'saltglass', name: 'Saltglass Cove', region: 'Besaid shallows',
    x: 15, y: 57, rewardId: 'glass_fry',
    story: 'The surf has left smooth, blue-green glass among the shells. A few village children race to collect it before the tide returns. One tiny fish keeps following the light in your hand, and Nalu insists it wants to come along.',
  },
  {
    id: 'jetty', name: 'Old Jetty', region: 'Kilika docks',
    x: 32, y: 70, unlockAfter: 'nalu', rewardId: 'pearl_keeper',
    story: 'Marou is repairing a net while the dock sways gently beneath your feet. He shares a wedge of fresh coconut, then points to a crab watching from the pilings. Tucked beside it is a pearl, bright as the morning sun.',
  },
  {
    id: 'grove', name: 'Citrus Grove', region: 'Cafe trail',
    x: 54, y: 63, unlockAfter: 'marou', rewardId: 'sunfruit_plume',
    story: 'Lina and Koko are squeezing tart yellow fruit for the cafe. Their chatter stops when a bright bird swoops in and steals a slice. They laugh so hard that you almost miss the card caught in its feathers.',
  },
  {
    id: 'steps', name: 'Arena Steps', region: 'Luca sphere pool',
    x: 76, y: 76, unlockAfter: 'cheer', rewardId: 'sphere_surfer',
    story: 'Before the crowds arrive, the stadium belongs to the cleaners and the ball kids. Rikka waves from the pool as a little creature races the reflection of his practice shot. A forgotten card is waiting on the sun-warmed steps.',
  },
  {
    id: 'wreck', name: 'Wreck Garden', region: 'Iron reef',
    x: 83, y: 47, unlockAfter: 'rikka', rewardId: 'machina_hermit',
    story: 'Bakkum has turned an old wreck into a garden of little brass windmills. He shows you a patient stone creature holding a gear as though it were a flower. The salvage crew makes room at their lunch table for one more.',
  },
  {
    id: 'river', name: 'River Bend', region: 'Moonflow crossing',
    x: 48, y: 38, unlockAfter: 'bakkum', rewardId: 'river_drifter',
    story: 'A shoopuf rests in the shallow water while its keeper naps in the shade. Miyu offers a cup of cool spring water. Beneath the surface, a gentle song drifts between the water lilies, and a card washes against your sandals.',
  },
  {
    id: 'terrace', name: 'Sunward Terrace', region: 'Temple overlook',
    x: 25, y: 30, unlockAfter: 'miyu', rewardId: 'sunward_guard',
    story: 'The temple steps lead to a terrace filled with warm light. Pilgrims stop here to eat fruit and watch the boats below. Beside a stone guardian, someone has left a card as a small thank-you for another safe journey.',
  },
  {
    id: 'glowpool', name: 'Glowing Tidepool', region: 'Besaid lagoon',
    x: 22, y: 68, unlockAfter: 'nalu', rewardId: 'slime_find',
    story: 'A hidden tidepool glows with bioluminescent slime after dark. The gentle creatures seem to welcome quiet visitors who sit and watch the stars.',
  },
  {
    id: 'driftlog', name: 'Driftwood Haven', region: 'Kilika shores',
    x: 38, y: 62, unlockAfter: 'marou', rewardId: 'turtle_find',
    story: 'An ancient driftwood log rests on the beach, home to a young turtle hitching a ride from distant waters. It blinks sleepily at passersby.',
  },
  {
    id: 'volcanicrock', name: 'Sunbaked Stones', region: 'Volcanic coast',
    x: 78, y: 44, unlockAfter: 'bakkum', rewardId: 'bull_find',
    story: 'Warm volcanic rocks make a perfect napping spot for a young bull calf. Its golden hide gleams in the afternoon sun.',
  },
];

export const canExplore = (find: ShoreFind, defeated: string[]) =>
  !find.unlockAfter || defeated.includes(find.unlockAfter);