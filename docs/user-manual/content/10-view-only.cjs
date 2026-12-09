module.exports = [
  { h1: "10. View Only" },
  { p: "The View Only role is for people who need to read contracts and Master Service Agreements without changing them, such as auditors, finance staff or senior management." },
  { table: {
    widths: [34, 66],
    head: ["Your menu", "What you do there"],
    rows: [
      ["Contract Management > Contracts", "Read your company's contracts."],
      ["Contract Management > Master Service Agreements (MSA)", "Read your company's MSAs."],
      ["Profile", "Your personal details, notifications and password."],
    ],
  } },
  { p: "When you sign in, SwiftPro opens on the **Contracts** list. You do not have a Dashboard, Projects or Business Divisions." },

  { h2: "10.1 Reading a contract or MSA" },
  { steps: [
    "Click **Contract Management**, then **Contracts** or **Master Service Agreements (MSA)**.",
    "Use the summary cards, search box and filters to find the record (section 2.4).",
    "Open the record from its **Actions** menu.",
    "Use the tabs across the top of the record to read each part of it. The tabs are described in section 6.6.",
  ] },

  { h2: "10.2 What you cannot do" },
  { bullets: [
    "Create, edit, suspend or terminate a contract or MSA.",
    "Approve or reject anything.",
    "Add or respond to items inside a contract, such as invoices, RFIs, claims or change orders.",
    "Export the contract list or the contract overview report.",
  ] },
  { p: "If you need to do any of these, ask your Company Admin to change your role." },
];
