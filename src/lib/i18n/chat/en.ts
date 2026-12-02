/** Website chat wording (09 §1 #3), English. The other languages copy these keys. */
export const en = {
  open: "AI Assistant",
  close: "Close the chat",
  language: "Language",
  intro: "Leave your details and your question; the team replies here and by email or phone.",
  name: "Name",
  email: "Email",
  phone: "Phone",
  message: "Your message",
  start: "Start the chat",
  send: "Send",
  placeholder: "Ask about a home, an area or a viewing…",
  lockedPlaceholder: "Leave your details above to keep chatting",
  you: "You",
  team: "Team",
  assistant: "Assistant",
  waiting: "Thanks. Someone from the team will reply here shortly.",
  typing: "Typing…",
  /** What the assistant is doing while a tool runs (the streamed answer, /api/chat/reply). */
  working: {
    search_listings: "Searching homes…",
    get_listing: "Looking up the home…",
    get_project: "Looking up the project…",
    compare: "Comparing homes…",
    available_slots: "Checking viewing times…",
    book_viewing: "Booking the viewing…",
    area_info: "Looking up the area…",
    nearby: "Checking what is nearby…",
    mortgage_estimate: "Working out the numbers…",
    rental_return: "Working out the numbers…",
  } as Record<string, string>,
  workingOther: "Checking…",
  person: "Talk to a person",
  listings: "Homes",
  homesCount: "{n} homes",
  oneHome: "1 home",
  previousHomes: "Previous homes",
  nextHomes: "Next homes",
  cardOpen: "Open",
  cardTour: "Book tour",
  subtitle: "AI assistant · replies in seconds",
  subtitleTeam: "The team replies here",
  footerAi: "AI replies can be wrong.",
  welcomeTitle: "How can we help?",
  welcomeText: "Ask about buying, renting or viewing a home. A person can step in any time.",
  /** The first bubble in languages other than English (English uses Settings -> AI). */
  greeting: "Hi! I can help you find a home, answer questions and book a viewing.",
  footerTeam: "We reply here and by email or phone.",
  suggestTitle: "Popular questions",
  /** Chips under the greeting; the prompt is sent as the visitor's first message. */
  suggestions: [
    { label: "Homes to rent", prompt: "I'm looking for a home to rent." },
    { label: "Homes to buy", prompt: "I'm looking for a home to buy." },
    { label: "Off-plan projects", prompt: "What off-plan projects do you have?" },
    { label: "Book a viewing", prompt: "I'd like to book a viewing." },
  ],
  failed: "Could not send. Please try again.",
  /** Server answers by code, shown in the visitor's language. */
  errors: {
    RATE_LIMITED: "Too many messages in a short time. Please wait a minute.",
    OFF: "Chat is not available right now.",
    NO_CHAT: "This chat has ended. Start a new one.",
    NO_VISITOR: "Please reload the page and try again.",
    VALIDATION: "Please check the highlighted fields.",
  } as Record<string, string>,
  /** The small form in the chat (after the 5th and 10th message) and the stop at the 15th. */
  contactTitle: "Want the team to follow up?",
  contactText: "Leave your name and a phone or email. We'll send you homes like these.",
  contactRequired:
    "Leave your details and your question; the team replies here and by email or phone.",
  contactSave: "Send my details",
  contactSaving: "Sending…",
  contactLater: "Not now",
  contactThanks: "Thanks, {name}. The team will be in touch; keep asking here.",
  contactNeedOne: "Enter a phone number or an email.",
  /** Field errors from the server (in English), by their English text. */
  validation: {
    "Enter your name": "Enter your name",
    "Use at most 80 characters": "Use at most 80 characters",
    "Enter a valid email address": "Enter a valid email address",
    "That number is too long": "That number is too long",
    "Write your message": "Write your message",
    "Use at most 2,000 characters": "Use at most 2,000 characters",
    "Enter an email address or a phone number so we can reply":
      "Enter an email address or a phone number so we can reply",
  } as Record<string, string>,
  /** Lines the server writes into the chat (saved as messages). */
  notices: {
    fallback: "Thanks for your message. Someone from our team will reply here shortly.",
    handover: "Good question for our team. I've asked {agent} to reply to you.",
    personAsked: "I've asked {agent} to reply to you here. You can keep writing in the meantime.",
    stepsExhausted: "I need a moment longer on that one. I've asked our team to help you.",
    ourTeam: "our team",
  },
};

export type ChatText = typeof en;
