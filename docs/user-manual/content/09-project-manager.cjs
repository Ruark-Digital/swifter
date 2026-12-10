module.exports = [
  { h1: "9. Project Manager (Vendor)" },
  { p: "The Project Manager works for the vendor and runs the vendor's side of a contract. You approve new contracts on behalf of your company, submit deliverables, invoices and reports, and raise changes and claims. The client's Contract Manager names you as Project Manager when the contract is created." },
  { table: {
    widths: [34, 66],
    head: ["Your menu", "What you do there"],
    rows: [
      ["Dashboard", "See your company's contract totals, your pending actions and recent updates."],
      ["Contract Management > Contracts", "Open and work on contracts."],
      ["Contract Management > Master Service Agreements (MSA)", "Open and approve MSAs."],
      ["Profile", "Your personal details, notifications and password."],
    ],
  } },
  { tip: "If you also hold the Vendor role, use the role switcher at the top of the page to move between **Vendor** (bidding) and **Project Manager** (contracts). See section 2.6." },

  { h2: "9.1 Dashboard and contract list" },
  { p: "The Dashboard shows cards for All Contracts, Active, Completed, Suspended, Expired and Cancelled, with **My Actions** and **General Updates** below." },
  { shot: "pm-dashboard", caption: "Project Manager dashboard" },
  { p: "Click **Contract Management**, then **Contracts**. **All Contracts** lists your company's contracts with the client. **My Contracts** lists the ones where you are the Project Manager. Open a contract from its **Actions** menu with **View Details**." },
  { shot: "pm-contracts", caption: "The Contracts list for a Project Manager" },
  { h3: "Taking over a contract" },
  { p: "If a colleague was the Project Manager and you need to take over, open the **Actions** menu on the contract under **All Contracts** and click **Request take-over**. The client's Contract Manager must approve the request before the contract becomes yours." },

  { h2: "9.2 Approving a new contract" },
  { p: "When the client publishes a contract, it comes to you first. Its status is **Pending Approval**." },
  { steps: [
    "Open the contract from **My Actions** or the Contracts list.",
    "Read every tab, in particular **Overview**, **Payment Summary**, **Deliverables**, **Compliance & Security** and **Documents**.",
    "Click **Approve Contract**, add a comment if you wish, and confirm.",
    "If something is wrong, click **Reject Contract** and give your reason. The Contract Manager corrects it and sends it again.",
  ] },
  { shot: "pm-contract-overview", caption: "A contract waiting for the Project Manager's approval" },
  { shot: "pm-approve-dialog", caption: "Confirming the approval" },
  { note: "An approval cannot be undone. After you approve, the contract goes to the client's approvers. It becomes **Published** when they have all approved. Most actions in this chapter are available only once the contract is Published." },
  { p: "MSAs are approved the same way with **Approve MSA** and **Reject MSA**." },
  { h3: "Negotiating a document" },
  { p: "While the contract is Pending Approval, you can mark up a Word document together with the Contract Manager. On the **Documents** tab, open the menu on a .docx file and click **Edit in Collaboration Tool**. Make changes when the status reads **Your turn**, then click **Send** to pass it back. Section 6.10 describes the tool." },

  { h2: "9.3 Deliverables" },
  { p: "The **Deliverables** tab lists what you must deliver and when. The table shows whether each one is early or late." },
  { steps: [
    "Open the **Deliverables** tab.",
    "On the deliverable, click **Submit**.",
    "Add the people who should review it under **Add Responders**, enter a description and upload your files.",
    "Submit. The client approves or rejects it.",
  ] },
  { p: "If a deliverable is rejected, read the comment and click **Resubmit**." },
  { shot: "pm-published-deliverables", caption: "Deliverables tab" },

  { h2: "9.4 Invoices" },
  { steps: [
    "Open the **Invoice** tab and click **Submit Invoice**.",
    "Enter the **Invoice Title** and choose the **Invoice Type**: Progress Draw, Monthly Payment, Milestone Payment or Holdback Release.",
    "Choose the **Tax Code**: HST, GST, PST/QST or Others. For Others, enter the tax value.",
    "Add a **Description**.",
    "Choose **Manual** to enter line items (item, description, quantity, unit and unit price), or **Upload File** to attach your own invoice.",
    "Click **Submit Invoice**.",
  ] },
  { shot: "pm-submit-invoice", caption: "Submit Invoice" },
  { p: "The Contract Manager reviews the invoice first, then the client's approvers. Follow its status on the Invoice tab. You can **Edit** an invoice while it is pending, and **Resubmit** one that was rejected." },

  { h2: "9.5 Payment Summary and holdback release" },
  { p: "The **Payment Summary** tab shows the contract value, holdback, amount billed to date, current balance and milestones." },
  { shot: "pm-published-payment", caption: "Payment Summary tab" },
  { p: "If the contract has a holdback, click **Apply for Holdback Release**. Choose **Partial Release** or **Full Release**, enter the amount and a description, and attach supporting files. You can have one release request pending at a time." },

  { h2: "9.6 Rate sheets, LEM and reports" },
  { bullets: [
    "**Rate Sheets**: click **Submit Rate Sheet**, enter a title and description and upload the file. The Contract Manager approves it.",
    "**LEM**: click **Submit LEM**, enter the title, amount and description, and upload the Labor, Equipment and Material report as an Excel file. SwiftPro checks it against the approved rate sheet. Do not change the number of decimal places in the file, or the report is marked non-compliant.",
    "**Vendor's Reports**: click **Submit Report**, enter a title and description and upload your progress report.",
  ] },
  { shot: "pm-submit-lem", caption: "Submit LEM" },
  { p: "You can resubmit a rate sheet or LEM report that was rejected." },

  { h2: "9.7 Changes" },
  { p: "Use the **Change Management** tab to ask for a change to scope or value." },
  { steps: [
    "Click **Create Change**.",
    "Enter the **Change Name** and choose the **Change Type**: **Change Request**, **Change Order** or **Change Proposal**.",
    "Enter the **Amount**, the **Level of Urgency** and a **Description**, and upload supporting files.",
    "Click the submit button.",
  ] },
  { shot: "pm-create-change", caption: "Create Change" },
  { bullets: [
    "The Contract Manager decides first, then the client's approvers.",
    "When the client sends you a **Change Order**, open it and click **Approve** or **Reject Change**.",
    "When the client sends a **Change Directive**, open it and click **Convert Directive** to turn it into a Change Order or Change Proposal for approval.",
    "You can **Edit** a change while it is pending and **Resubmit** one that was rejected.",
  ] },

  { h2: "9.8 Claims" },
  { steps: [
    "Open the **Claims** tab and click **Create Claim**.",
    "Enter the **Claim Title** and choose the **Claim Type**, for example Company-caused Delay, Scope Change or Weather Conditions.",
    "Choose the impact: **Time Impact**, **Cost Impact** or **Time & Cost Impact**, and enter the number of days or the amount.",
    "Describe the claim and attach supporting documents.",
    "Click **Submit Claim**.",
  ] },
  { shot: "pm-create-claim", caption: "Create Claim" },
  { p: "The status shows as **Under Review** until the client decides. You can edit a pending claim and resubmit a rejected one." },

  { h2: "9.9 RFIs and NCRs" },
  { bullets: [
    "**RFI**: click **Issue RFI** to ask the client a question. Enter a title, the response deadline and your question, and choose who should answer. When the client sends you an RFI, open it and click **Respond**.",
    "**NCR**: on a Published contract, click **Create NCR** to raise a Non-Compliance Report. When one is raised against you, open it and click **Submit Corrective Action and Preventive Action**, with a timeline and description.",
  ] },
  { shot: "pm-issue-rfi", caption: "Issue RFI" },

  { h2: "9.10 Amendments" },
  { p: "When the client creates an amendment, it appears on the **Amendments** tab. Open it with **View**, read the details and the attached document, then click **Accept Amendment** or **Reject Amendment**. If you reject it, the Contract Manager can modify it and send it again." },

  { h2: "9.11 Insurance and security" },
  { p: "The **Compliance & Security** tab lists the insurance policies and security the contract requires." },
  { steps: [
    "Under **Insurance Coverage**, click **Submit Policies** and upload your certificates of insurance.",
    "Under **Contract Security**, click **Submit** on each item and upload the document, such as a performance bond.",
    "The Contract Manager approves or rejects each one. Resubmit anything that is rejected.",
    "Before a policy expires, click **Upload New COI** to provide the renewed certificate.",
  ] },
  { shot: "pm-published-compliance", caption: "Compliance & Security tab" },
];
