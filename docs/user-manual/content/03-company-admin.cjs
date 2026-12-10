module.exports = [
  { h1: "3. Company Admin" },
  { p: "As a Company Admin you set SwiftPro up for your organisation and keep it running: you add users and give them roles, add vendors, maintain business divisions and keep the company profile current. You can also see solicitations, evaluations, projects, contracts and MSAs across the whole company." },
  { table: {
    widths: [34, 66],
    head: ["Your menu", "What you do there"],
    rows: [
      ["Dashboard", "Company-wide counts for solicitations and contracts, with recent activity."],
      ["Solicitation Management", "View every solicitation. Edit a solicitation or extend its deadlines when needed."],
      ["Evaluation Management", "View every evaluation and its progress."],
      ["Projects", "View and manage projects."],
      ["Contract Management", "View contracts and Master Service Agreements."],
      ["Business Divisions", "Create and maintain your company's divisions."],
      ["User Management", "Invite users, assign roles, and suspend or remove accounts."],
      ["Vendor Management", "Add vendors and control their access."],
      ["Profile", "Your details, the company profile, notifications and password."],
    ],
  } },
  { shot: "admin-dashboard", caption: "The Company Admin dashboard. The Dashboard and Contracts buttons switch between procurement and contract figures." },

  { h2: "3.1 Setting up your company: a suggested order" },
  { steps: [
    "Complete the **Company Profile** (section 3.2).",
    "Create your **Business Divisions** (section 3.3).",
    "Invite your **users** and give each one a role (section 3.4).",
    "Add your **vendors** (section 3.6).",
  ] },

  { h2: "3.2 Company profile" },
  { p: "Click **Profile**, then the **Company Profile** tab." },
  { steps: [
    "To add your logo, click the picture and choose a JPG or PNG file.",
    "Check or complete **Company Name**, **Email Address**, **Contact**, **Phone Number**, **Business Type**, **Address** and **Website**.",
    "Choose the **Default Currency** used for your contracts and projects.",
    "In **Accounts Payable Email(s)**, enter the addresses that should receive invoice emails (submitted, approved and rejected). Press Enter or type a comma after each address.",
    "Click **Save Changes**.",
  ] },
  { shot: "admin-company-profile", caption: "The Company Profile tab" },

  { h2: "3.3 Business divisions" },
  { p: "A business division is a part of your organisation, such as a site, region or business unit. Projects, contracts and MSAs are assigned to a division, and SwiftPro totals their value by division." },
  { p: "Click **Business Divisions**. The list shows each division with its total contracts, contract value, projects and budget. Click **View** to see a division's details, including its location and the date it was created. **Export** downloads the list." },
  { shot: "admin-divisions", caption: "Business Divisions" },
  { shot: "admin-division-detail", caption: "Business Division Details" },
  { p: "To add a division, click **Create Division**, enter the **Division Name** and **Location**, and click **Create Division**. Create your divisions before your team starts creating projects and contracts, because each of those forms asks for one." },
  { shot: "admin-create-division", caption: "Create Division" },

  { h2: "3.4 Managing users" },
  { p: "Click **User Management**. The cards at the top count **All Users**, **Active Users**, **Suspended Users** and **Inactive Users**. Click a card to filter the list. You can also search by name and filter by **Role** or **Status**." },
  { shot: "admin-users", caption: "User Management" },

  { h3: "Inviting a user" },
  { steps: [
    "Click **Add User**.",
    "On the **Single User** tab, enter the **First Name** and **Last Name**. **Middle Name** and **Employee ID** are optional.",
    "In **Role(s)**, choose the user's role. You can choose a second role if it is an allowed pair (see below).",
    "Enter the user's **Email Address**.",
    "Click **Send Invite**.",
  ] },
  { shot: "admin-add-user", caption: "Add User" },
  { p: "The user appears in the list as **pending** and receives a registration email. When they complete registration (section 2.1), their status changes to **accepted**." },
  { tip: "To invite several people at once, use the **Multiple Users** tab and upload an XLS, XLSX or CSV file containing each person's name and email address. Check each person's role afterwards with **Edit User**." },

  { h3: "Roles you can assign" },
  { table: {
    widths: [28, 72],
    head: ["Role", "Give this to"],
    rows: [
      ["Company Admin", "People who administer SwiftPro for your organisation."],
      ["Procurement", "Procurement Leads who run solicitations and evaluations."],
      ["Evaluator", "People who score vendor proposals."],
      ["Contract Manager", "People who create and manage projects, contracts and MSAs."],
      ["Approver", "People who approve contracts, MSAs and changes."],
      ["View Only", "People who need to read contracts and MSAs but not change them."],
    ],
  } },
  { p: "A user can hold two roles only in these pairs: **Approver + Evaluator**, or **Contract Manager + Procurement**. After you pick the first role, the list shows only its allowed partner. Company Admin and View Only are always held alone." },
  { note: "Vendor and vendor Project Manager accounts are not created here. Add vendors in Vendor Management (section 3.6)." },

  { h3: "Changing or removing a user" },
  { p: "Open the **Actions** menu at the end of a user's row." },
  { shot: "admin-user-actions", caption: "The Actions menu for a user" },
  { table: {
    widths: [28, 72],
    head: ["Action", "What it does"],
    rows: [
      ["View User", "Opens the user's details and a summary of their activity."],
      ["Send Reminder", "Re-sends the registration email. Shown for pending users."],
      ["Edit User", "Changes the user's name, phone number, department or roles. The email address cannot be changed."],
      ["Suspend User", "Temporarily blocks the user from signing in. Use **Unsuspend User** to restore access."],
      ["Deactivate User", "Removes the user's access without deleting their account."],
      ["Delete User", "Permanently removes the account and frees its user seat. This cannot be undone."],
    ],
  } },
  { p: "Each of these asks you to confirm before it takes effect." },
  { shot: "admin-user-details", caption: "User Details, opened with View User" },
  { shot: "admin-edit-user", caption: "Edit User" },

  { h3: "User statuses" },
  { table: {
    widths: [24, 76],
    head: ["Status", "Meaning"],
    rows: [
      ["pending", "Invited. The user has not completed registration."],
      ["accepted / active", "Registered and able to sign in."],
      ["suspended", "Temporarily blocked by an admin."],
      ["inactive", "Deactivated."],
      ["expired", "The account has lapsed. Use **Activate User** to restore it."],
    ],
  } },

  { h2: "3.5 Solicitations and evaluations" },
  { p: "You see every solicitation and evaluation in your company, read-only for the most part. The pages are described in chapter 4. As Company Admin you have three abilities a Procurement Lead does not:" },
  { bullets: [
    "**Edit Solicitation** at any status, from the solicitation's Overview tab.",
    "**Extend Deadline** for a vendor, from the Vendor & Proposals tab. Set the new **Submission Deadline**, optionally a new **Question Deadline**, and the **Timezone**.",
    "**Create Addendum** even after a solicitation has closed.",
  ] },
  { shot: "admin-solicitations", caption: "Solicitations as seen by a Company Admin" },
  { p: "You can also restore a solicitation someone deleted. Deleted solicitations appear greyed out in the list, with **Undelete** in their Actions menu." },

  { h2: "3.6 Managing vendors" },
  { p: "Click **Vendor Management**. Adding, reminding, suspending and editing vendors works exactly as described for Procurement Leads in section 4.10." },
  { shot: "admin-vendors", caption: "Vendor Management" },

  { h3: "Controlling what a vendor account can access" },
  { p: "Only a Company Admin can do this. A vendor account can work on solicitations, on contracts, or both." },
  { steps: [
    "Open the vendor with **View Vendor**.",
    "Click **Manage Access**.",
    "In **Access**, choose **Vendor (Solicitation)**, **Vendor-PM (CLM)** or both.",
    "Click **Save Access**.",
  ] },
  { table: {
    widths: [30, 70],
    head: ["Access", "What it allows"],
    rows: [
      ["Vendor (Solicitation)", "Receive invitations, ask questions and submit proposals."],
      ["Vendor-PM (CLM)", "Work on the vendor's contracts and MSAs as a project manager."],
    ],
  } },
  { shot: "admin-vendor-access", caption: "Manage Access for a vendor" },
  { p: "A vendor's own project managers are listed on the vendor's **Project Managers** tab. From there you can **Manage Access** for each one or **Resend Invite** to one who has not registered." },
  { shot: "admin-vendor-pms", caption: "A vendor's Project Managers tab" },

  { h2: "3.7 Projects, contracts and MSAs" },
  { p: "You can open **Projects**, **Contracts** and **Master Service Agreements (MSA)** to see everything in your company. These pages are described in chapter 6." },
  { shot: "admin-contracts", caption: "Contracts as seen by a Company Admin" },
];
