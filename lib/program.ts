// Per-program content. The dashboard is generic across programs (BBA, B.Com …):
// components are designed once and this config plugs in per program. Never hardcode a program name in copy.

export type Point = { icon: string; title: string; sub: string };

export const PROGRAM = {
  name: "BBA",
  full: "Bachelor of Business Administration",
  intake: "2027",
  brochure: "SSB-programme-brochure.pdf",
  info: {
    format: ["Online", "Drona", "30 min", "English"],
    sessionName: "Info session",
    /** v2.1: attending is required to unlock the test; a session counts only if the applicant stays at least this long. */
    minAttendMin: 20,
    whatYoullGet: {
      title: "What you'll get",
      sub: "30 minutes with the admissions team, live and interactive.",
      points: [
        { icon: "BookOpen", title: "The programme, end to end", sub: "Curriculum, the four years, and how you're assessed" },
        { icon: "Briefcase", title: "Internships and careers", sub: "Live projects, internships and where students go next" },
        { icon: "CurrencyInr", title: "Fees and scholarships", sub: "What it costs and how scholarships are decided" },
        { icon: "ChatsCircle", title: "Live Q&A", sub: "Ask anything; parents are welcome to join" },
      ] as Point[],
    },
    beforeYouJoin: [
      { icon: "Laptop", text: "Join from a laptop or phone with a stable connection" },
      { icon: "ChatCircleDots", text: "Keep 2–3 questions ready for the Q&A" },
      { icon: "BookOpen", text: "Skim the brochure" },
      { icon: "UsersThree", text: "Parents are welcome to join with you" },
    ] as { icon: string; text: string }[],
    /** Rendered as-is, as if pulled from the event's About / description field. */
    whatToExpect:
      "A 30-minute live session on Drona with the admissions team.\n\n" +
      "We'll start with a short walkthrough of the programme: what you study each year, how classes work and how you're assessed. Then we cover internships, fees and scholarships.\n\n" +
      "The last 10 minutes are open Q&A. Type your question in the chat or raise your hand.",
  },
  test: {
    name: "SSAT",
    full: "Scaler Scholastic Aptitude Test",
    durationMin: 70,
    window: "7 days from your info session",
    /** v2.1: take the test within this many days of attending the info session (deadline = 11:59 PM IST on that day). */
    deadlineDays: 7,
    /** v2.1: one paid extension once the deadline passes; no second extension. */
    extension: { fee: 200, days: 7, label: "Test deadline extension" },
    /** v2.1: one attempt only, no retake. */
    attempts: 1,
    sections: ["Quantitative aptitude", "Logical reasoning", "English"],
    beforeYouStart: [
      "Use a laptop or desktop; phones and tablets aren't supported",
      "Keep your camera on for the whole test",
      "You'll be asked to share your entire screen",
      "Use Chrome on a stable internet connection",
      "Sit in a quiet, well-lit room, alone",
    ],
  },
  application: {
    keepReady: [
      "Class 10 marksheet (PDF or image)",
      "Class 12 marksheet, or Class 11 if results are awaited",
      "Certificates for any extracurriculars you'll add",
      "A quiet spot for a 2-minute video answer",
    ],
  },
  video: {
    question: "Tell us about a time you took the lead on something. What did you learn about yourself?",
    tips: [
      "Up to 2 minutes; there's no right answer",
      "Be yourself; no script needed",
      "Face the light and find a quiet room",
    ],
  },
  fee: { amount: 1000, label: "Application fee" },
};
