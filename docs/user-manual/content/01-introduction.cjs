module.exports = [
  { h1: "1. Welcome to SwiftPro" },
  { p: "SwiftPro is a web portal for running procurement and contracts in one place. Your organisation uses it to publish solicitations, receive and score vendor proposals, award work, and then manage the resulting contracts and Master Service Agreements (MSAs) through to completion." },
  { p: "This manual is organised by role. Read chapter 2 first, because it covers what every user does (signing in, finding your way around, your profile). Then go to the chapter for your role." },

  { h2: "1.1 Roles at a glance" },
  { p: "Every user has a role. Your role decides which menu items you see and what you can do on each page." },
  { table: {
    widths: [22, 48, 30],
    head: ["Role", "What this person does in SwiftPro", "Chapter"],
    rows: [
      ["Company Admin", "Sets up the company: users, vendors, business divisions and company profile. Can see solicitations, evaluations, projects and contracts across the company.", "3. Company Admin"],
      ["Procurement Lead", "Creates and publishes solicitations, invites vendors, answers questions, sets up evaluations and awards the winning vendor.", "4. Procurement Lead"],
      ["Evaluator", "Scores vendor proposals in the evaluation groups they are assigned to.", "5. Evaluator"],
      ["Contract Manager", "Creates projects, contracts and MSAs, sends them for approval and manages them day to day.", "6. Contract Manager"],
      ["Approver", "Reviews contracts, MSAs and changes sent for approval, then approves or rejects them.", "7. Approver"],
      ["Vendor", "Responds to invitations, asks questions, submits proposals and works on awarded contracts.", "8. Vendor"],
      ["Project Manager (vendor side)", "A vendor's project manager. Works on the contracts and MSAs assigned to them.", "9. Project Manager"],
      ["View Only", "Reads contracts and MSAs without being able to change them.", "10. View Only"],
    ],
  } },

  { h2: "1.2 Holding two roles" },
  { p: "One person can hold two roles, in these combinations only:" },
  { bullets: [
    "**Approver + Evaluator**",
    "**Contract Manager + Procurement Lead**",
    "**Vendor + Project Manager** (set by the Company Admin from the vendor's record)",
  ] },
  { p: "If you hold two roles, you work in one at a time and switch between them from the top of the screen. See section 2.6." },

  { h2: "1.3 Modules" },
  { p: "SwiftPro is made up of modules, such as Solicitation Management, Evaluation Management, Vendor Management and Contract Management. Each company has its own set switched on. If a menu item described in this manual does not appear for you, that module is not enabled for your company. Contact your SwiftPro representative to have it enabled." },

  { h2: "1.4 What you need" },
  { bullets: [
    "A current web browser (Chrome, Edge, Safari or Firefox) and an internet connection.",
    "The invitation email from SwiftPro, or your email address and password if you have already registered.",
  ] },
];
