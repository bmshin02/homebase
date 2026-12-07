/**
 * Fictional sample data (issue #6). No real people, addresses or photos of real homes.
 *
 * Everything here is made up: hosts and students have first names only, listing
 * locations are approximate points in Irvine neighborhoods (never a street address),
 * and photos are illustrated placeholders in `public/demo/`.
 */
import {
  CHECK_IN_WINDOW_HOURS,
  STUDENT_FEE_RATE,
  HOMEOWNER_FEE_RATE,
  HOST_RESPONSE_HOURS,
  MOVING_OPTIONS,
  PACKING_BUFFER,
  PAYOUT_SPLIT,
} from "./config";
import { barcodeFor, sampleEvidence } from "./engine/boxes";
import { addHours, daysBetween, midpointOf } from "./engine/dates";
import type {
  Booking,
  Box,
  Campus,
  DemoState,
  ISODateTime,
  Listing,
  Message,
  Notification,
  Person,
  Review,
  SponsoredOffer,
  StorageNeeds,
} from "./types";

export const DEMO_STATE_VERSION = 4; // 2: P2 engine (barcodes, evidence, refunds, sender ids). 3: separate host and student signatures. 4: demo sign-in

/** A fresh copy of the original sample state. `reset()` restores exactly this. */
export function createSeedState(): DemoState {
  return structuredClone(SEED);
}

// ---------- campus and people ----------

const NOW: ISODateTime = "2027-05-20T17:00:00.000Z";

const CAMPUS: Campus = {
  id: "uci",
  name: "UC Irvine",
  location: { lat: 33.6405, lng: -117.8443 },
  emailDomain: "uci.edu",
};

const STUDENT: Person = {
  id: "student-demo",
  role: "student",
  firstName: "Alex",
  avatar: "/demo/avatars/alex.svg",
  school: "UC Irvine",
  verified: true,
  memberSince: "2026-09-20",
};

const HOMEOWNER: Person = {
  id: "host-demo",
  role: "homeowner",
  firstName: "Maria",
  avatar: "/demo/avatars/maria.svg",
  verified: true,
  memberSince: "2025-03-02",
};

const PEOPLE: Person[] = [
  {
    id: "student-jordan",
    role: "student",
    firstName: "Jordan",
    avatar: "/demo/avatars/jordan.svg",
    school: "UC Irvine",
    verified: true,
    memberSince: "2026-01-08",
  },
  host("host-priya", "Priya", "2025-06-14"),
  host("host-daniel", "Daniel", "2025-09-01"),
  host("host-grace", "Grace", "2024-11-20"),
  host("host-samuel", "Samuel", "2026-02-11"),
  host("host-linh", "Linh", "2026-04-03"),
];

function host(id: string, firstName: string, memberSince: string): Person {
  return {
    id,
    role: "homeowner",
    firstName,
    avatar: `/demo/avatars/${firstName.toLowerCase()}.svg`,
    verified: true,
    memberSince,
  };
}

// ---------- listings ----------

type ReviewInput = [authorName: string, rating: number, comment: string, date: string];

/** Builds a listing; review ids and the average rating are derived. */
function listing(
  fields: Omit<Listing, "reviews" | "rating" | "photos" | "isActive"> & {
    photos?: string[];
    isActive?: boolean;
    reviews: ReviewInput[];
  },
): Listing {
  const reviews: Review[] = fields.reviews.map(([authorName, rating, comment, date], i) => ({
    id: `${fields.id}-r${i + 1}`,
    authorName,
    rating,
    comment,
    date,
  }));
  const rating = reviews.length
    ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
    : 0;
  return {
    ...fields,
    photos: fields.photos ?? [`/demo/listings/${fields.id}.svg`],
    rating,
    reviews,
    isActive: fields.isActive ?? true,
  };
}

const LISTINGS: Listing[] = [
  listing({
    id: "oakwood-garage",
    hostId: "host-demo",
    title: "Oakwood Garage",
    spaceType: "garage",
    description:
      "Clean, enclosed garage bay with sturdy shelving and a locking side door. Ground floor, so drop-off is a short roll from the driveway.",
    photos: ["/demo/listings/oakwood-garage.svg", "/demo/listings/oakwood-garage-2.svg"],
    approxLocation: { lat: 33.6395, lng: -117.824 },
    neighborhood: "Turtle Rock",
    distanceMiles: 1.2,
    pricePerMonth: 9000,
    capacityBoxes: 20,
    capacityCuFt: 90,
    features: ["ground_floor", "enclosed", "locked"],
    movingMethods: ["self_dropoff", "host_pickup"],
    availableFrom: "2027-05-01",
    availableTo: "2027-10-01",
    reviews: [
      ["Sam", 5, "Maria made drop-off easy and sent photos at the midpoint. Everything came back dry.", "2026-09-18"],
      ["Mia", 5, "Close to campus and the shelves kept my boxes off the floor.", "2026-09-22"],
      ["Noah", 4, "Great space. Pickup took a little coordinating but it worked out.", "2026-10-02"],
    ],
  }),
  listing({
    id: "willow-closet",
    hostId: "host-demo",
    title: "Willow Hall Closet",
    spaceType: "closet",
    description:
      "Indoor hallway closet with a few shelves. Good for a handful of boxes and a suitcase. Paused while the hall is repainted.",
    approxLocation: { lat: 33.6352, lng: -117.821 },
    neighborhood: "Turtle Rock",
    distanceMiles: 1.4,
    pricePerMonth: 7500,
    capacityBoxes: 8,
    capacityCuFt: 30,
    features: ["indoor", "climate_controlled", "flexible_access"],
    movingMethods: ["self_dropoff"],
    availableFrom: "2027-05-01",
    availableTo: "2027-10-01",
    isActive: false,
    reviews: [
      ["Leo", 5, "Tiny but spotless. Perfect for my winter clothes.", "2026-09-10"],
      ["Hana", 4, "Easy to reach and Maria was flexible with timing.", "2026-09-25"],
    ],
  }),
  listing({
    id: "maple-indoor",
    hostId: "host-priya",
    title: "Maple Indoor Storage",
    spaceType: "room",
    description:
      "Climate-controlled spare room inside the house, cool and dry all summer. Host pickup or partner movers available if you don't have a car.",
    photos: ["/demo/listings/maple-indoor.svg", "/demo/listings/maple-indoor-2.svg"],
    approxLocation: { lat: 33.6625, lng: -117.8195 },
    neighborhood: "University Park",
    distanceMiles: 2.1,
    pricePerMonth: 12000,
    capacityBoxes: 30,
    capacityCuFt: 140,
    features: ["indoor", "climate_controlled", "locked"],
    movingMethods: ["self_dropoff", "host_pickup", "partner_movers"],
    availableFrom: "2027-05-15",
    availableTo: "2027-09-30",
    reviews: [
      ["Chloe", 5, "My keyboard and books came back exactly as I left them.", "2026-09-20"],
      ["Diego", 5, "Booked the movers and never had to lift a box. Worth it.", "2026-09-28"],
      ["Ava", 4, "Very clean room. A little farther out, but the pickup made up for it.", "2026-10-05"],
    ],
  }),
  listing({
    id: "aspen-attic",
    hostId: "host-priya",
    title: "Aspen Attic",
    spaceType: "attic",
    description:
      "Floored attic space above the garage, reached by a pull-down ladder. Best for light boxes you won't need until fall.",
    approxLocation: { lat: 33.6598, lng: -117.8178 },
    neighborhood: "University Park",
    distanceMiles: 2.0,
    pricePerMonth: 8000,
    capacityBoxes: 12,
    capacityCuFt: 45,
    features: ["indoor", "enclosed"],
    movingMethods: ["self_dropoff"],
    availableFrom: "2027-05-10",
    availableTo: "2027-09-30",
    reviews: [
      ["Kai", 4, "Affordable and dry. The ladder is steep, so pack light boxes.", "2026-09-15"],
      ["Zoe", 5, "Priya helped me carry everything up. Super kind.", "2026-09-27"],
    ],
  }),
  listing({
    id: "cedar-basement",
    hostId: "host-daniel",
    title: "Cedar Basement",
    spaceType: "basement",
    description:
      "Finished basement storage room with a locking door and plenty of floor space. Cool year-round and close to the park trail.",
    approxLocation: { lat: 33.6575, lng: -117.8355 },
    neighborhood: "Rancho San Joaquin",
    distanceMiles: 1.3,
    pricePerMonth: 10500,
    capacityBoxes: 25,
    capacityCuFt: 100,
    features: ["indoor", "enclosed", "locked"],
    movingMethods: ["self_dropoff", "partner_movers"],
    availableFrom: "2027-05-01",
    availableTo: "2027-10-01",
    reviews: [
      ["Ethan", 5, "Daniel labeled a shelf just for my stuff. Very organized.", "2026-09-12"],
      ["Priyanka", 4, "Good value for the size. Drop-off was quick.", "2026-09-19"],
      ["Owen", 5, "Felt secure and the check-in photos were reassuring.", "2026-10-01"],
    ],
  }),
  listing({
    id: "palm-closet",
    hostId: "host-daniel",
    title: "Palm Closet Nook",
    spaceType: "closet",
    description:
      "Walk-in closet off the guest room, climate-controlled and locked. Fits a few boxes plus a suitcase or desk lamp.",
    approxLocation: { lat: 33.6612, lng: -117.8392 },
    neighborhood: "Rancho San Joaquin",
    distanceMiles: 1.5,
    pricePerMonth: 7800,
    capacityBoxes: 10,
    capacityCuFt: 35,
    features: ["indoor", "climate_controlled", "locked"],
    movingMethods: ["self_dropoff", "host_pickup"],
    availableFrom: "2027-05-01",
    availableTo: "2027-09-25",
    reviews: [
      ["Isla", 5, "Cheapest option near campus and it was spotless.", "2026-09-08"],
      ["Marco", 4, "Small, but Daniel picked my boxes up from the dorm.", "2026-09-21"],
    ],
  }),
  listing({
    id: "birch-garage",
    hostId: "host-grace",
    title: "Birch Double Garage",
    spaceType: "garage",
    description:
      "Half of a double garage set aside for student storage. Room for furniture, bikes and a full dorm's worth of boxes. Access most days by arrangement.",
    approxLocation: { lat: 33.6688, lng: -117.8098 },
    neighborhood: "Woodbridge",
    distanceMiles: 2.8,
    pricePerMonth: 15000,
    capacityBoxes: 40,
    capacityCuFt: 180,
    features: ["ground_floor", "enclosed", "locked", "flexible_access"],
    movingMethods: ["self_dropoff", "host_pickup", "partner_movers"],
    availableFrom: "2027-05-01",
    availableTo: "2027-10-01",
    reviews: [
      ["Ruby", 5, "Fit my bike, mini fridge and twenty boxes with room to spare.", "2026-09-14"],
      ["Nate", 5, "Grace let me grab a box mid-summer with no fuss.", "2026-09-30"],
      ["Elena", 4, "Big and secure. A bit of a drive from campus.", "2026-10-03"],
      ["Theo", 5, "Shared it with my roommate and split the cost. Easy.", "2026-10-06"],
    ],
  }),
  listing({
    id: "laurel-room",
    hostId: "host-grace",
    title: "Laurel Guest Room",
    spaceType: "room",
    description:
      "Ground-floor guest room kept cool and locked while you're away. Ideal for fragile things like monitors, instruments and artwork.",
    approxLocation: { lat: 33.6702, lng: -117.8122 },
    neighborhood: "Woodbridge",
    distanceMiles: 2.8,
    pricePerMonth: 16000,
    capacityBoxes: 32,
    capacityCuFt: 150,
    features: ["indoor", "climate_controlled", "ground_floor", "locked"],
    movingMethods: ["self_dropoff", "host_pickup", "partner_movers"],
    availableFrom: "2027-05-01",
    availableTo: "2027-10-01",
    reviews: [
      ["Grant", 5, "My guitar and amp were perfectly fine after three months.", "2026-09-17"],
      ["Lucia", 5, "Pricier, but it really is climate controlled.", "2026-09-26"],
    ],
  }),
  listing({
    id: "juniper-room",
    hostId: "host-samuel",
    title: "Juniper Spare Room",
    spaceType: "room",
    description:
      "Spare room a short bike ride from campus. Climate-controlled with flexible access. Opens up in July once a family visit wraps up.",
    approxLocation: { lat: 33.6502, lng: -117.8398 },
    neighborhood: "University Town Center",
    distanceMiles: 0.7,
    pricePerMonth: 13500,
    capacityBoxes: 24,
    capacityCuFt: 110,
    features: ["indoor", "climate_controlled", "flexible_access"],
    movingMethods: ["self_dropoff", "host_pickup"],
    availableFrom: "2027-07-01",
    availableTo: "2027-10-01",
    reviews: [
      ["Maya", 5, "Walking distance from my apartment. Couldn't be easier.", "2026-09-09"],
      ["Ben", 4, "Samuel was quick to reply and very accommodating.", "2026-09-23"],
    ],
  }),
  listing({
    id: "elm-basement",
    hostId: "host-samuel",
    title: "Elm Basement Storage",
    spaceType: "basement",
    description:
      "Dry lower-level storage room with metal shelving. Near the shops by campus, so drop-off fits between classes.",
    approxLocation: { lat: 33.6528, lng: -117.8362 },
    neighborhood: "University Town Center",
    distanceMiles: 1.0,
    pricePerMonth: 11000,
    capacityBoxes: 22,
    capacityCuFt: 95,
    features: ["indoor", "enclosed", "locked"],
    movingMethods: ["self_dropoff", "host_pickup"],
    availableFrom: "2027-05-01",
    availableTo: "2027-10-01",
    reviews: [
      ["Jade", 5, "Super close and the shelves kept everything organized.", "2026-09-11"],
      ["Felix", 4, "Solid space for the price. Stairs are a little narrow.", "2026-09-29"],
      ["Rosa", 5, "Would book again next summer.", "2026-10-04"],
    ],
  }),
  listing({
    id: "sycamore-garage",
    hostId: "host-linh",
    title: "Sycamore Garage Bay",
    spaceType: "garage",
    description:
      "Single garage bay with a clear floor and a roll-up door. Available through mid-August, then the car moves back in.",
    approxLocation: { lat: 33.6795, lng: -117.8262 },
    neighborhood: "Westpark",
    distanceMiles: 2.9,
    pricePerMonth: 9500,
    capacityBoxes: 28,
    capacityCuFt: 120,
    features: ["ground_floor", "enclosed"],
    movingMethods: ["self_dropoff", "partner_movers"],
    availableFrom: "2027-05-01",
    availableTo: "2027-08-15",
    reviews: [
      ["Aiden", 4, "Lots of room for a summer session stay.", "2026-08-20"],
      ["Sofia", 5, "Linh was friendly and the movers were on time.", "2026-08-28"],
    ],
  }),
  listing({
    id: "poplar-closet",
    hostId: "host-linh",
    title: "Poplar Linen Closet",
    spaceType: "closet",
    description:
      "Deep linen closet with an indoor, climate-controlled spot for a few boxes and bedding. Quiet street, easy parking.",
    approxLocation: { lat: 33.6772, lng: -117.8295 },
    neighborhood: "Westpark",
    distanceMiles: 2.7,
    pricePerMonth: 8500,
    capacityBoxes: 9,
    capacityCuFt: 32,
    features: ["indoor", "climate_controlled"],
    movingMethods: ["self_dropoff"],
    availableFrom: "2027-05-01",
    availableTo: "2027-10-01",
    reviews: [
      ["Ivy", 4, "Just right for my bedding and two boxes.", "2026-09-16"],
      ["Caleb", 5, "Clean, quiet and Linh texted me a photo when it was all put away.", "2026-09-24"],
    ],
  }),
];

// ---------- needs ----------

const NEEDS: StorageNeeds = {
  boxes: { small: 0, medium: 6, large: 0 },
  largeItems: { suitcase: 1 },
  startDate: "2027-06-15",
  endDate: "2027-09-15",
  movingMethod: "self_dropoff",
};

// ---------- background booking HB-101 (Jordan at Oakwood Garage) ----------

/**
 * Booked in January at an earlier flat rate of $85/month for a 4-month term, so the
 * price differs from today's list price. Gives Maria's dashboard real numbers:
 * Net storage earnings with 40% paid at the midpoint and 13 of 20 boxes occupied.
 */
function createHB101(): Booking {
  const id = "HB-101";
  const startDate = "2027-02-01";
  const endDate = "2027-06-10";
  const boxCount = 13;

  const requestedAt = "2027-01-10T20:00:00.000Z";
  const acceptedAt = "2027-01-11T03:30:00.000Z";
  const signedAt = "2027-01-11T19:15:00.000Z";
  const paidAt = "2027-01-11T19:20:00.000Z";
  const movedInAt = "2027-02-01T19:00:00.000Z";
  const midpointAt = midpointOf(startDate, endDate);
  const checkedInAt = "2027-04-07T17:30:00.000Z";
  const retrievalScheduledAt = "2027-05-12T16:00:00.000Z";
  const retrievalAt = "2027-06-10T18:00:00.000Z";

  const months = 4;
  const storage = 8500 * months; // 34000
  const commission = Math.round(storage * STUDENT_FEE_RATE);
  const homeownerFee = Math.round(storage * HOMEOWNER_FEE_RATE);
  const hostPayout = storage - homeownerFee;
  const midpointPayout = Math.round(hostPayout * PAYOUT_SPLIT.midpoint);

  const days = daysBetween(startDate, endDate);
  const itemsCuFt = boxCount * 3; // medium box ≈ 3 cu ft

  // Photos taken at drop-off and at the midpoint check-in (same cycle as engine/boxes.ts).
  const boxes: Box[] = Array.from({ length: boxCount }, (_, i) => {
    const boxId = `${id}-${String(i + 1).padStart(2, "0")}`;
    return {
      id: boxId,
      bookingId: id,
      size: "medium",
      barcode: barcodeFor(boxId),
      status: "stored",
      photos: [sampleEvidence("move_in", i)!, sampleEvidence("midpoint", i)!],
      history: [
        { at: paidAt, status: "packed" },
        { at: movedInAt, status: "stored", stage: "move_in" },
        { at: checkedInAt, status: "stored", stage: "midpoint", note: "Seen at midpoint check-in" },
      ],
    };
  });

  return {
    id,
    listingId: "oakwood-garage",
    studentId: "student-jordan",
    hostId: "host-demo",
    startDate,
    endDate,
    needs: {
      boxes: { small: 0, medium: boxCount, large: 0 },
      largeItems: {},
      startDate,
      endDate,
      movingMethod: "self_dropoff",
    },
    estimate: {
      itemsCuFt,
      requiredCuFt: Math.round(itemsCuFt * (1 + PACKING_BUFFER) * 10) / 10, // 46.8
      boxEquivalents: boxCount,
      sizeCategory: "small_closet",
      days,
      months: Math.round((days / 30) * 100) / 100,
    },
    price: {
      months,
      storage,
      moving: 0,
      commission,
      homeownerFee,
      total: storage + commission,
      hostPayout,
    },
    status: "midpoint_checked",
    requestedAt,
    respondBy: addHours(requestedAt, HOST_RESPONSE_HOURS),
    acceptedAt,
    signedBy: "Jordan",
    signedAt,
    hostSignedBy: HOMEOWNER.firstName,
    hostSignedAt: signedAt,
    paidAt,
    movedInAt,
    midpointAt,
    checkInDueAt: addHours(midpointAt, CHECK_IN_WINDOW_HOURS),
    checkedInAt,
    retrievalAt,
    boxes,
    payouts: [
      { milestone: "midpoint", pct: 40, amount: midpointPayout, status: "released", releasedAt: checkedInAt },
      { milestone: "final", pct: 60, amount: hostPayout - midpointPayout, status: "held" },
    ],
    timeline: [
      { id: "HB-101-t1", type: "request", at: requestedAt, actor: "student", note: "13 medium boxes, Feb 1 – Jun 10" },
      { id: "HB-101-t2", type: "accept", at: acceptedAt, actor: "homeowner" },
      { id: "HB-101-t3", type: "sign", at: signedAt, actor: "student", note: "Signed by Jordan" },
      { id: "HB-101-host-sign", type: "sign", at: signedAt, actor: "homeowner", note: `Signed by ${HOMEOWNER.firstName}` },
      { id: "HB-101-t4", type: "pay", at: paidAt, actor: "student", note: "Payment held by HomeBase" },
      { id: "HB-101-t5", type: "move_in", at: movedInAt, actor: "homeowner", note: "13 boxes scanned in" },
      { id: "HB-101-t6", type: "check_in", at: checkedInAt, actor: "homeowner", note: "Midpoint check-in approved" },
      { id: "HB-101-t7", type: "payout_released", at: checkedInAt, actor: "system", note: "Midpoint payout (40%) released" },
      {
        id: "HB-101-t8",
        type: "schedule_retrieval",
        at: retrievalScheduledAt,
        actor: "student",
        note: "Retrieval on Jun 10",
      },
    ],
  };
}

// ---------- messages, notifications, offers ----------

const MESSAGES: Message[] = [
  {
    id: "msg-hb101-1",
    threadId: "HB-101",
    from: "student",
    senderId: "student-jordan",
    body: "Hi Maria! I'm storing 13 medium boxes from February to June. Is a Monday morning drop-off okay?",
    at: "2027-01-10T20:05:00.000Z",
  },
  {
    id: "msg-hb101-2",
    threadId: "HB-101",
    from: "homeowner",
    senderId: "host-demo",
    body: "Hi Jordan, Monday morning works. Message me when you're ten minutes out and I'll open the garage.",
    at: "2027-01-11T03:35:00.000Z",
  },
  {
    id: "msg-hb101-3",
    threadId: "HB-101",
    from: "homeowner",
    senderId: "host-demo",
    body: "Midpoint check-in is done. All 13 boxes are dry and stacked on the shelves.",
    at: "2027-04-07T17:35:00.000Z",
  },
  {
    id: "msg-hb101-4",
    threadId: "HB-101",
    from: "student",
    senderId: "student-jordan",
    body: "Thank you! I'll pick everything up on June 10 around 11.",
    at: "2027-05-12T16:05:00.000Z",
  },
  {
    id: "msg-support-student-1",
    threadId: "support-student",
    from: "support",
    body: "Welcome to HomeBase, Alex! Tell us what you're storing and we'll find space near campus. Reply here any time if you need a hand.",
    at: "2027-05-20T16:00:00.000Z",
  },
  {
    id: "msg-support-homeowner-1",
    threadId: "support-homeowner",
    from: "support",
    body: "Welcome back, Maria! New storage requests will show up on your dashboard. Reply here any time if you need a hand.",
    at: "2027-05-20T16:00:00.000Z",
  },
];

const NOTIFICATIONS: Notification[] = [
  {
    id: "notif-student-1",
    role: "student",
    title: "Welcome to HomeBase",
    body: "Add your boxes and dates to see storage near UC Irvine.",
    at: "2027-05-20T16:00:00.000Z",
    read: false,
  },
  {
    id: "notif-student-2",
    role: "student",
    title: "Summer spaces are filling up",
    body: "Most hosts near campus are booked by early June. Reserve yours soon.",
    at: "2027-05-18T17:00:00.000Z",
    read: false,
  },
  {
    id: "notif-homeowner-1",
    role: "homeowner",
    title: "HB-101 final payout after retrieval on Jun 10",
    body: "Jordan picks up on Jun 10. The final payout is released once the 48-hour dispute window closes.",
    at: "2027-05-12T16:05:00.000Z",
    read: false,
  },
  {
    id: "notif-homeowner-2",
    role: "homeowner",
    title: "HB-101 midpoint payout released",
    body: "Thanks for completing the HB-101 midpoint check-in on time.",
    at: "2027-04-07T17:30:00.000Z",
    read: true,
  },
];

const OFFERS: SponsoredOffer[] = [
  {
    id: "offer-tidewell-packing",
    sponsor: "Tidewell Packing Co.",
    title: "15% off a dorm packing kit",
    body: "Medium boxes, tape and labels sized for HomeBase storage, delivered to your dorm.",
    ctaLabel: "Get the kit",
    href: "#offer-tidewell-packing",
    placement: "student_overview",
    sponsored: true,
  },
  {
    id: "offer-brightvale-cover",
    sponsor: "Brightvale Cover",
    title: "Protect your stored items",
    body: "Summer item protection for students from $4/month. Covers your boxes while they're in storage.",
    ctaLabel: "See coverage",
    href: "#offer-brightvale-cover",
    placement: "booking_confirmation",
    sponsored: true,
  },
];

// ---------- the seed ----------

const SEED: DemoState = {
  version: DEMO_STATE_VERSION,
  role: "student",
  signedIn: false,
  now: NOW,
  campus: CAMPUS,
  student: STUDENT,
  homeowner: HOMEOWNER,
  people: PEOPLE,
  listings: LISTINGS,
  movingOptions: MOVING_OPTIONS,
  needs: NEEDS,
  bookings: [createHB101()],
  activeBookingId: null,
  incidents: [],
  messages: MESSAGES,
  notifications: NOTIFICATIONS,
  offers: OFFERS,
};
