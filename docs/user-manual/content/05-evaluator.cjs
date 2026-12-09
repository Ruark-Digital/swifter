module.exports = [
  { h1: "5. Evaluator" },
  { p: "As an Evaluator you score vendor proposals. A Procurement Lead assigns you to one or more evaluation groups, and each group has its own documents to review and criteria to score." },
  { table: {
    widths: [34, 66],
    head: ["Your menu", "What you do there"],
    rows: [
      ["Dashboard", "Your evaluation counts, pending actions and recent activity."],
      ["My Evaluation", "The evaluations you have been assigned to."],
      ["Profile", "Your personal details, notifications and password."],
    ],
  } },
  { tip: "Many evaluators are also Approvers. If you do not see **My Evaluation** in your menu, use the role switcher at the top of the screen to change to **Evaluator** (section 2.6)." },
  { shot: "eval-landing", caption: "The Evaluator dashboard" },

  { h2: "5.1 Finding your evaluations" },
  { p: "Click **My Evaluation**. The **Assigned Evaluations** tab lists each solicitation you are evaluating, with its deadline and your progress." },
  { shot: "eval-evaluations", caption: "Assigned Evaluations" },
  { steps: [
    "Click a row to expand it and see your evaluation groups.",
    "Check the group's status. **Released** means the proposals are open to you. **Withheld** means the Procurement Lead has not released them yet, so there is nothing to score.",
    "Click **View** on a released group.",
  ] },
  { shot: "eval-assigned-expanded", caption: "An assigned evaluation expanded to show its groups" },
  { p: "The group page lists every vendor who submitted, with the number of documents they sent." },
  { shot: "eval-group", caption: "The vendors to score in one evaluation group" },

  { h2: "5.2 Scoring a vendor" },
  { steps: [
    "On the group page, click **View** beside a vendor.",
    "On the **Requested Documents** tab, **View** or **Download** each document the vendor submitted and read it.",
    "If the group includes pricing, open the **Pricing Breakdown** tab to see the vendor's prices line by line.",
    "Open the **Evaluation Criteria** tab. Each criterion is a row you can expand.",
    "Expand a criterion and read its **Description**.",
    "Give your score. For a **Pass/Fail** criterion, choose **Pass** or **Fail**. For a **Weight** criterion, choose a number from 1 (**Low**) to 10 (**High**). Each point is worth 10% of the criterion's weight, so 7 earns 70% of it.",
    "Type your reasons in **Comments**. A comment is required for every score.",
    "Click **Save Score**. The criterion is marked **Scored**.",
    "Repeat for every criterion.",
  ] },
  { shot: "eval-vendor-documents", caption: "A vendor's submitted documents" },
  { shot: "eval-criteria", caption: "The Evaluation Criteria tab" },
  { shot: "eval-criteria-open", caption: "A criterion expanded for scoring" },
  { p: "To change a score you have saved, expand the criterion, click **Edit Score**, make the change and click **Update Score**." },

  { h2: "5.3 Submitting your evaluation" },
  { p: "When every criterion for the vendor has a score and a comment, the **Submit Evaluation** button becomes available." },
  { steps: [
    "Click **Submit Evaluation**.",
    "Read the confirmation and click **Submit**.",
    "Click **Back to Evaluation** and score the next vendor in the group.",
  ] },
  { note: "Submitting is final. After you submit, your scores for that vendor are read-only. Check them before you submit." },
  { p: "Once the whole evaluation is **Completed**, a **Revise Score** option appears on each criterion in case a score needs correcting. The page then shows when the score was submitted and when it was revised." },

  { h2: "5.4 Tracking your progress" },
  { p: "The **Progress** column on Assigned Evaluations shows how much of each evaluation you have finished. An evaluation shows **Pending** before its start date, **Active** while scoring is open, and **Completed** when you have scored everything." },
];
