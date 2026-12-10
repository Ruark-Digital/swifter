module.exports = [
  { h1: "11. Quick reference" },

  { h2: "11.1 Who does what on a contract" },
  { table: {
    widths: [28, 24, 48],
    head: ["Item", "Raised by", "Decided by"],
    rows: [
      ["New contract or MSA", "Contract Manager", "Vendor's Project Manager, then the approvers"],
      ["Deliverable", "Project Manager", "Contract Manager or approver"],
      ["Invoice", "Project Manager", "Contract Manager, then the approvers"],
      ["Holdback release", "Project Manager", "Contract Manager, then the approvers"],
      ["Rate sheet", "Project Manager", "Contract Manager"],
      ["LEM report", "Project Manager", "Contract Manager or approver"],
      ["Vendor's report", "Project Manager", "For information only"],
      ["Change Request / Proposal", "Project Manager", "Contract Manager, then the approvers"],
      ["Change Order", "Either side", "The other side, then the approvers"],
      ["Change Directive", "Contract Manager", "Project Manager converts it to an order or proposal"],
      ["Claim", "Either side", "Contract Manager or the assigned approvers"],
      ["Amendment", "Contract Manager or Company Admin", "Project Manager, then the approvers where required"],
      ["Insurance and security", "Project Manager", "Contract Manager"],
      ["RFI", "Contract Manager, approver or Project Manager", "The chosen responder replies. The issuer closes it."],
      ["NCR", "Contract Manager, approver or Project Manager", "The responder submits a corrective action. The issuer approves and closes it."],
    ],
  } },

  { h2: "11.2 From solicitation to contract" },
  { steps: [
    "**Company Admin** sets up the company, divisions, users and vendors (chapter 3).",
    "**Procurement Lead** publishes a solicitation and invites vendors (chapter 4).",
    "**Vendor** confirms interest, asks questions and submits a proposal (chapter 8).",
    "**Evaluators** score the proposals (chapter 5).",
    "**Procurement Lead** compares the scores and awards a vendor (chapter 4).",
    "**Contract Manager** creates the contract from the awarded solicitation and publishes it (chapter 6).",
    "**Project Manager** and **Approvers** approve the contract (chapters 9 and 7).",
    "**Project Manager** delivers, invoices and reports. **Contract Manager** and **Approvers** review (chapters 6, 7 and 9).",
    "**Contract Manager** completes the contract when the work is done (chapter 6).",
  ] },

  { h2: "11.3 Common questions" },
  { table: {
    widths: [40, 60],
    head: ["Problem", "What to check"],
    rows: [
      ["I cannot see a menu item described in this manual.", "Menus depend on your role and on the modules your company has switched on. If you hold two roles, switch role at the top of the page. Otherwise ask your Company Admin."],
      ["A button is missing or greyed out inside a contract.", "Check the contract status. Most actions are locked while it is Pending Approval, Suspended, Terminated or Expired. Some actions are only for the contract's owner or the vendor's Project Manager."],
      ["I cannot see Approve or Reject on a contract.", "It is not yet your turn, or you have already decided. The vendor's Project Manager approves first."],
      ["I was signed out.", "SwiftPro signs you out after 20 minutes without activity. Sign in again."],
      ["I did not receive my invitation email.", "Check your junk folder, then ask the person who invited you to send it again."],
      ["A vendor cannot submit a proposal.", "The evaluation's submission instruction may not be published yet, or the submission deadline has passed (chapter 4)."],
      ["An evaluator cannot see proposals.", "The evaluation group has not been released yet (chapter 4)."],
      ["I submitted a proposal with a mistake.", "Vendors cannot change a submitted proposal. Contact the client's Procurement Lead."],
      ["I forgot my password.", "Click **Forgot Password?** on the sign-in page (section 2.3)."],
    ],
  } },

  { h2: "11.4 Getting help" },
  { bullets: [
    "Use the **SwiftPro Assistant** button at the bottom right of any page to ask how to do something (section 2.7).",
    "Use **Contact Us** at the bottom of any page to reach SwiftPro support.",
    "For access, roles or missing menus, ask your Company Admin first.",
  ] },
];
