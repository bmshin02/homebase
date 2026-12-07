/**
 * HomeBase demo engine contract.
 *
 * This file is shared by Track A (frontend) and Track B (engine). Screens read
 * data only through `useDemo()` and these types. Changing a name or shape here
 * needs a PR that the other track reviews. See `src/lib/demo/README.md`.
 *
 * Conventions:
 * - Money is integer cents (`Cents`). Format with `formatCents` from `@/lib/demo`.
 * - Calendar dates are `ISODate` ("2027-06-15"); moments are `ISODateTime` (UTC, "2027-06-15T17:00:00.000Z").
 * - "Now" in the demo is `DemoState.now` (a simulated clock), never `Date.now()`.
 */

// ---------- primitives ----------

export type Cents = number;
export type ISODate = string;
export type ISODateTime = string;

export type Role = "student" | "homeowner";

export interface LatLng {
  lat: number;
  lng: number;
}

// ---------- people and places ----------

export interface Campus {
  id: string;
  name: string; // "UC Irvine"
  location: LatLng;
  emailDomain: string; // "uci.edu"
}

export interface Person {
  id: string;
  role: Role;
  firstName: string; // fictional; no last names or contact details in demo data
  avatar: string; // image path under /public
  school?: string; // students only
  verified: boolean; // mocked in the demo
  memberSince: ISODate;
}

// ---------- listings ----------

export type SpaceType = "closet" | "room" | "garage" | "basement" | "attic";

export type ListingFeature =
  | "indoor"
  | "climate_controlled"
  | "ground_floor"
  | "enclosed"
  | "locked"
  | "flexible_access";

export interface Review {
  id: string;
  authorName: string; // fictional first name
  rating: number; // 1–5
  comment: string;
  date: ISODate;
}

export interface Listing {
  id: string;
  hostId: string;
  title: string; // "Oakwood Garage"
  spaceType: SpaceType;
  description: string;
  photos: string[]; // image paths under /public
  /** Approximate point only (offset from the real spot). Never an exact address. */
  approxLocation: LatLng;
  neighborhood: string; // "Turtle Rock"
  distanceMiles: number; // from campus
  pricePerMonth: Cents;
  capacityBoxes: number; // in medium-box equivalents
  capacityCuFt: number;
  features: ListingFeature[];
  movingMethods: MovingMethod[]; // methods this host supports
  availableFrom: ISODate;
  availableTo: ISODate;
  rating: number; // average, 0 when no reviews
  reviews: Review[];
  isActive: boolean; // paused listings are hidden from search
}

// ---------- needs, estimate, pricing, matching ----------

export type BoxSize = "small" | "medium" | "large";

/** A box the student measured themselves (blueprint Student 01: "number and dimensions of boxes"). */
export interface CustomBox {
  label?: string; // "Guitar case"
  lengthIn: number;
  widthIn: number;
  heightIn: number;
  count: number;
}

export type LargeItemKind =
  | "suitcase"
  | "mini_fridge"
  | "bike"
  | "desk_chair"
  | "lamp"
  | "tv"
  | "rug"
  | "mattress_topper";

export type MovingMethod = "self_dropoff" | "host_pickup" | "partner_movers";

export interface MovingOption {
  method: MovingMethod;
  label: string;
  description: string;
  priceOneWay: Cents;
}

/** What the student told us (homepage bar, calculator, filters). */
export interface StorageNeeds {
  boxes: Record<BoxSize, number>;
  largeItems: Partial<Record<LargeItemKind, number>>;
  customBoxes?: CustomBox[];
  startDate: ISODate;
  endDate: ISODate;
  movingMethod: MovingMethod;
  /** Optional filters. */
  maxPricePerMonth?: Cents;
  maxDistanceMiles?: number;
  requiredFeatures?: ListingFeature[];
}

export type SizeCategory = "small_closet" | "half_room" | "full_room" | "garage_bay";

/** Output of the HomeRobo calculator. */
export interface SpaceEstimate {
  itemsCuFt: number; // raw volume of boxes + items
  requiredCuFt: number; // with packing/access buffer; what a listing must fit
  boxEquivalents: number; // in medium boxes, comparable to Listing.capacityBoxes
  sizeCategory: SizeCategory;
  days: number;
  months: number; // days / 30, rounded to 2 decimals; used for proration
}

export interface PriceBreakdown {
  months: number;
  storage: Cents; // pricePerMonth × months
  moving: Cents; // round trip for the chosen method
  commission: Cents; // student Protection & Service Fee (historic bookings retain their original fee)
  homeownerFee?: Cents; // deducted from storage earnings; absent on older bookings
  total: Cents; // storage + moving + commission
  hostPayout: Cents; // what the host earns over the booking (paid 40/60)
}

export interface Match {
  listing: Listing;
  price: PriceBreakdown;
  score: number; // 0–100, higher is better
  recommended: boolean; // top HomeRobo picks
  reasons: string[]; // short phrases
  reasonText: string; // one line for the card, e.g. "1.2 miles from campus. Ground floor, enclosed storage. Matches capacity requirements."
}

// ---------- bookings ----------

export type BookingStatus =
  | "requested"
  | "accepted"
  | "declined"
  | "signed"
  | "paid"
  | "moved_in"
  | "midpoint_checked"
  | "retrieved"
  | "completed"
  | "cancelled";

/** Events that move a booking through its lifecycle (`engine/booking.ts`). */
export type BookingEvent =
  | { type: "accept" }
  | { type: "decline" }
  | { type: "sign"; signerName: string; signerRole?: Role }
  | { type: "pay" }
  | { type: "move_in" }
  | { type: "check_in" } // midpoint check-in submitted and approved
  | { type: "schedule_retrieval"; at: ISODateTime }
  | { type: "retrieve" }
  | { type: "close_dispute_window" }
  | { type: "cancel"; reason: string; by?: Role | "system" }; // by defaults to "system"

export type TimelineEventType =
  | BookingEvent["type"]
  | "request"
  | "payout_released"
  | "box_scanned"
  | "evidence_added"
  | "incident_opened"
  | "incident_resolved";

export interface TimelineEvent {
  id: string;
  type: TimelineEventType;
  at: ISODateTime;
  actor: Role | "system";
  note?: string;
}

export type BoxStatus = "packed" | "stored" | "missing" | "returned";
export type ScanStage = "move_in" | "midpoint" | "return";

export interface Box {
  id: string; // barcode label, e.g. "HB-102-03"
  bookingId: string;
  size: BoxSize | LargeItemKind | "custom";
  label?: string; // custom box label
  barcode?: string; // scannable payload printed on the label (#27)
  status: BoxStatus;
  photos: string[];
  history: { at: ISODateTime; status: BoxStatus; stage?: ScanStage; note?: string }[];
}

export type PayoutMilestone = "midpoint" | "final";

export interface Payout {
  milestone: PayoutMilestone;
  pct: number; // 40 or 60
  amount: Cents;
  status: "held" | "released" | "cancelled"; // cancelled: never paid because the booking was cancelled
  releasedAt?: ISODateTime;
}

/** Money returned to the student when a booking is cancelled (#26 sets the policy). */
export interface Refund {
  amount: Cents; // back to the student
  at: ISODateTime;
  reason: string;
}

export interface Booking {
  id: string; // "HB-102"
  listingId: string;
  studentId: string;
  hostId: string;
  startDate: ISODate;
  endDate: ISODate;
  needs: StorageNeeds;
  estimate: SpaceEstimate;
  price: PriceBreakdown;
  status: BookingStatus;
  requestedAt: ISODateTime;
  respondBy: ISODateTime; // host response deadline
  acceptedAt?: ISODateTime;
  declinedAt?: ISODateTime;
  signedBy?: string;
  signedAt?: ISODateTime;
  hostSignedBy?: string;
  hostSignedAt?: ISODateTime;
  paidAt?: ISODateTime;
  moveInAt?: ISODateTime; // drop-off appointment the student picked (#33)
  movedInAt?: ISODateTime;
  midpointAt: ISODateTime; // halfway between start and end
  checkInDueAt: ISODateTime; // midpoint + check-in window
  checkedInAt?: ISODateTime;
  retrievalAt?: ISODateTime; // scheduled retrieval
  retrievedAt?: ISODateTime;
  disputeWindowEndsAt?: ISODateTime; // retrievedAt + dispute window
  completedAt?: ISODateTime;
  cancelledAt?: ISODateTime;
  cancelReason?: string;
  cancelledBy?: Role | "system";
  refund?: Refund;
  boxes: Box[];
  payouts: Payout[]; // empty until paid; then [midpoint 40%, final 60%]
  timeline: TimelineEvent[];
}

// ---------- incidents, messages, notifications, offers ----------

export type IncidentType = "missing_box" | "overdue_checkin" | "cancellation";

export interface Incident {
  id: string;
  bookingId: string;
  type: IncidentType;
  status: "open" | "resolved";
  openedAt: ISODateTime;
  boxId?: string;
  description: string;
  resolvedAt?: ISODateTime;
  resolution?: string;
}

export interface Message {
  id: string;
  threadId: string; // booking id, or "support-student" / "support-homeowner"
  from: Role | "support";
  senderId?: string; // Person id; absent for support
  body: string;
  at: ISODateTime;
}

export interface Notification {
  id: string;
  role: Role;
  title: string;
  body: string;
  at: ISODateTime;
  read: boolean;
  href?: string;
}

export interface SponsoredOffer {
  id: string;
  sponsor: string; // fictional partner name
  title: string;
  body: string;
  ctaLabel: string;
  href: string;
  placement: "student_overview" | "booking_confirmation";
  sponsored: true; // always shown with a "Sponsored" label
}

// ---------- demo state ----------

export type DemoMilestone =
  | "acceptance"
  | "signing"
  | "move_in"
  | "midpoint"
  | "retrieval"
  | "final_payout";

/** A demo sign-in (no real auth): one per role, for the demo student and the demo homeowner. */
export interface DemoAccount {
  role: Role;
  email: string; // fictional, on a made-up domain
  password: string; // shown on the sign-in page; not a secret
}

export interface DemoState {
  version: number; // bump when the shape changes so old saved state is discarded
  role: Role;
  signedIn: boolean; // demo sign-in; the account is the demo student or homeowner for `role`
  now: ISODateTime; // simulated clock
  campus: Campus;
  student: Person; // the demo student
  homeowner: Person; // the demo host (owns some listings)
  people: Person[]; // other fictional hosts/students referenced by listings and bookings
  listings: Listing[];
  movingOptions: MovingOption[];
  needs: StorageNeeds; // current search/calculator input
  bookings: Booking[];
  activeBookingId: string | null; // the demo story booking once requested
  incidents: Incident[];
  messages: Message[];
  notifications: Notification[];
  offers: SponsoredOffer[];
}

// ---------- store API (useDemo) ----------

export interface ListingDraft {
  id?: string; // omit to create
  title: string;
  spaceType: SpaceType;
  description: string;
  photos: string[];
  pricePerMonth: Cents;
  capacityBoxes: number;
  features: ListingFeature[];
  movingMethods: MovingMethod[];
  availableFrom: ISODate;
  availableTo: ISODate;
}

export interface DemoActions {
  setRole(role: Role): void;
  /** Demo sign-in as the student or homeowner account; also sets the role. Check credentials with findDemoAccount. */
  signIn(role: Role): void;
  signOut(): void;
  setNeeds(patch: Partial<StorageNeeds>): void;
  /** Creates a booking for the demo student and makes it the active booking. Returns its id. */
  requestBooking(listingId: string): string;
  acceptRequest(bookingId: string): void;
  declineRequest(bookingId: string): void;
  signContract(bookingId: string, signerName: string, signerRole?: Role): void;
  pay(bookingId: string): void;
  scanBox(boxId: string, stage: ScanStage): void;
  addEvidence(boxId: string, photo: string): void;
  submitCheckIn(bookingId: string): void;
  /** Drop-off appointment: after acceptance and before move-in, between the start date and the midpoint. */
  scheduleMoveIn(bookingId: string, at: ISODateTime): void;
  scheduleRetrieval(bookingId: string, at: ISODateTime): void;
  completeRetrieval(bookingId: string): void;
  /** Moves the clock and performs any missing steps on the active booking. */
  advanceTo(milestone: DemoMilestone): void;
  /** Opens an incident on `bookingId` (default: the active booking). */
  simulateIssue(type: IncidentType, bookingId?: string): void;
  resolveIssue(incidentId: string, resolution: string): void;
  /** Cancels a booking as the current role; #26 applies the refund policy. */
  cancelBooking(bookingId: string, reason: string): void;
  upsertListing(draft: ListingDraft): string;
  setListingActive(listingId: string, active: boolean): void;
  sendMessage(threadId: string, body: string): void;
  markNotificationsRead(role: Role): void;
  /** Restores the original sample state. Keeps you signed in. */
  reset(): void;
}

export interface ActionItem {
  id: string;
  title: string; // "Review midpoint report"
  detail?: string;
  dueAt?: ISODateTime;
  href?: string;
}

export interface Deadline {
  id: string;
  bookingId: string;
  role: Role; // who must act
  label: string; // "Respond to request", "Midpoint check-in due"
  dueAt: ISODateTime;
}

export interface StudentOverview {
  activeBookings: number;
  storedBoxes: number;
  percentElapsed: number; // 0–100 for the active booking
  activeBooking: Booking | null;
  activeListing: Listing | null;
  nextActions: ActionItem[];
}

export interface HostEarnings {
  total: Cents; // all booked host payouts
  paid: Cents; // released
  pending: Cents; // held, not yet released
}

export interface HomeownerOverview {
  earnings: HostEarnings;
  activeBookings: number;
  occupancyPct: number; // 0–100 across the host's active listings
  pendingRequests: Booking[];
  tasks: ActionItem[];
}

/** A point on the demo timeline, for the control bar and countdowns. */
export interface MilestoneInfo {
  milestone: DemoMilestone;
  label: string; // "Midpoint check-in"
  at: ISODateTime | null; // when it happens for the active booking (null before a booking exists)
  reached: boolean;
}

export interface Thread {
  id: string; // Message.threadId
  title: string; // "Jordan · HB-101", "HomeBase Support"
  bookingId: string | null;
  lastMessage: Message | null;
}

/** POST /api/estimate (#29). */
export interface EstimateRequest {
  text: string; // "2 suitcases, mini fridge, 6 boxes, bike"
}

export interface EstimateResponse {
  source: "ai" | "fallback";
  items: { name: string; quantity: number; cuFt: number }[];
  /** Ready to pass to actions.setNeeds(). */
  needs: Pick<StorageNeeds, "boxes" | "largeItems" | "customBoxes">;
  notes?: string;
}

export interface DemoStep {
  id: string; // "student-01"
  role: Role;
  number: number; // 1–6
  title: string;
  description: string;
  href: string; // where the step happens
  isDone(state: DemoState): boolean;
  /** Performs the step for a presenter ("Do it for me"). */
  autoplay?(actions: DemoActions, state: DemoState): void;
}

export interface DemoSelectors {
  /** The demo account for `role` (default: the current role) with its persona. */
  account(role?: Role): DemoAccount & { person: Person };
  matches(): Match[];
  listingById(id: string): Listing | undefined;
  bookingById(id: string): Booking | undefined;
  activeBooking(): Booking | null;
  studentOverview(): StudentOverview;
  homeownerOverview(): HomeownerOverview;
  upcomingDeadlines(role?: Role): Deadline[];
  unreadNotifications(role: Role): Notification[];
  /** The active booking's demo timeline, in order. */
  milestones(): MilestoneInfo[];
  offers(placement: SponsoredOffer["placement"]): SponsoredOffer[];
  threads(role: Role): Thread[];
  messages(threadId: string): Message[];
  steps(role: Role): DemoStep[];
  currentStep(role: Role): DemoStep | null;
}

export interface DemoContextValue {
  state: DemoState;
  actions: DemoActions;
  selectors: DemoSelectors;
}
