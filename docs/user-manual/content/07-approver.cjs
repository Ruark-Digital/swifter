module.exports = [
  { h1: "7. Approver" },
  { p: "The Approver reviews and approves contracts, MSAs and the financial items raised under them, such as invoices, change orders and claims. Your Contract Manager adds you to an approval group on each contract, with an approval level and an amount threshold." },
  { table: {
    widths: [34, 66],
    head: ["Your menu", "What you do there"],
    rows: [
      ["Dashboard", "See contract totals, your pending actions and recent updates."],
      ["Contract Management > Contracts", "Open contracts to review and approve."],
      ["Contract Management > Master Service Agreements (MSA)", "Open MSAs to review and approve."],
      ["Profile", "Your personal details, notifications and password."],
    ],
  } },
  { tip: "If you are also an Evaluator, use the role switcher at the top of the page to move between **Approver** and **Evaluator** (section 2.6)." },

  { h2: "7.1 Dashboard" },
  { p: "The Dashboard shows the same contract cards and charts as the Contract Manager's (section 6.1). **My Actions** is the quickest way to find what is waiting for you. Click an item to open it." },
  { shot: "appr-dashboard", caption: "Approver dashboard" },
  { shot: "appr-dashboard-analytics", caption: "Approver dashboard, Analytics" },

  { h2: "7.2 Finding a contract" },
  { p: "Click **Contract Management**, then **Contracts**. Use the cards, the search box and the filters to find a contract, then open its **Actions** menu and click **View Contract**. The **Pending Approval** card lists contracts still waiting for approval." },
  { shot: "appr-contracts", caption: "The Contracts list for an Approver" },
  { p: "Inside a contract you see these tabs: Overview, Analytics, Documents, Amendments, Deliverables, Payment Summary, Rate Sheets, LEM, Invoice, Change Management, Claims, RFI, NCR Log, Vendor's Reports and Clause Library. Section 6.6 describes each one." },
  { shot: "appr-contract", caption: "A contract as an Approver sees it" },

  { h2: "7.3 Approving a contract or MSA" },
  { p: "A new contract goes first to the vendor's Project Manager, then to the approvers chosen by the Contract Manager. When it is your turn, the buttons **Approve Contract** and **Reject Contract** appear at the top of the contract." },
  { steps: [
    "Open the contract from **My Actions** or from the Contracts list.",
    "Read the **Overview**, **Payment Summary** and **Documents** tabs. Use the **Clause Library** tab for a quick view of the key clauses and risks.",
    "Click **Approve Contract**, add a comment if you wish, and confirm.",
    "To send it back instead, click **Reject Contract**, give your reason and confirm. The Contract Manager can then correct and resubmit it.",
  ] },
  { shot: "appr-pending", caption: "A contract in Pending Approval. The approve and reject buttons appear here when it is your turn." },
  { shot: "pm-approve-dialog", caption: "Confirming an approval" },
  { note: "An approval cannot be undone. If you do not see the approve and reject buttons, it is not yet your turn, or you have already decided." },
  { p: "MSAs work the same way. Open the MSA from **Master Service Agreements (MSA)** and use **Approve MSA** or **Reject MSA**." },
  { shot: "appr-msa", caption: "The MSA list for an Approver" },

  { h2: "7.4 Approving items under a contract" },
  { p: "During the life of a contract you are asked to approve individual items. In most cases the Contract Manager reviews the item first, and it then comes to the approvers assigned to it." },
  { table: {
    widths: [26, 74],
    head: ["Item", "Where and how you decide"],
    rows: [
      ["Invoice", "**Invoice** tab. Open the invoice and click **Approve** or **Reject**."],
      ["Change", "**Change Management** tab. Open the change, read the Overview and Comments, then click **Approve** or **Reject** and add your comment."],
      ["Claim", "**Claims** tab. Open the claim and click **Approve** or **Reject Claim**."],
      ["Amendment", "**Amendments** tab. Open the amendment and click **Approve** or **Reject**."],
      ["Deliverable", "**Deliverables** tab. Open a submitted deliverable and click **Approve** or **Reject**."],
      ["LEM report", "**LEM** tab. Open the report, check the **LEM Summary**, then click **Approve** or **Reject LEM**."],
      ["Holdback release", "**Payment Summary** tab, under **Holdback Release**. Click **Approve Holdback** or **Reject Holdback**."],
    ],
  } },
  { shot: "appr-contract-invoice", caption: "Invoice tab as an Approver" },
  { shot: "appr-contract-change-management", caption: "Change Management tab as an Approver" },
  { p: "Rate sheets are shown to you for reference. The Contract Manager approves them." },

  { h2: "7.5 RFIs and NCRs" },
  { bullets: [
    "**RFI**: you can raise a Request for Information. Open the **RFI** tab, click **Issue RFI**, enter your question, choose the responder and a deadline. If an RFI is addressed to you, open it and click **Respond**.",
    "**NCR**: on a Published contract you can raise a Non-Compliance Report. Open the **NCR Log** tab and click **Create NCR**. The responder submits a corrective action for you to approve, and you then close the NCR.",
  ] },

  { h2: "7.6 What you cannot do" },
  { bullets: [
    "Create or edit contracts, MSAs or projects.",
    "Suspend, terminate or complete a contract.",
    "See the Approvers, KPI, Compliance & Security, Vendor Key Personnel or Action Log tabs.",
  ] },
];
