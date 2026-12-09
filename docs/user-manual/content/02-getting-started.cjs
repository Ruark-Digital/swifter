module.exports = [
  { h1: "2. Getting started" },
  { p: "This chapter applies to every role." },

  { h2: "2.1 Accepting your invitation" },
  { p: "You cannot register yourself. Someone invites you, and SwiftPro emails you a registration link. Which form you see depends on who you are." },

  { h3: "Company users (staff of the client organisation)" },
  { p: "Your Company Admin adds you in User Management. Open the link in the email to reach the **Complete Registration** page." },
  { steps: [
    "Check the pre-filled **Company Name** and **Email Address**. These cannot be changed.",
    "Correct your **Name** if needed.",
    "Enter a **Contact Email** and choose your **Time Zone**.",
    "Enter a **Password** of at least 8 characters, and type it again in **Confirm Password**.",
    "Click **Complete**. You are signed in and taken straight into SwiftPro.",
  ] },

  { h3: "Vendors" },
  { p: "A Procurement Lead or Company Admin adds your business in Vendor Management. Open the link in the email and complete the three steps." },
  { steps: [
    "**Step 1, Basic Account Setup.** Check your **Name** and **Email Address**, choose a **Category**, and set a **Password** (at least 8 characters) with **Confirm Password**. Click **Continue**.",
    "**Step 2, Vendor Information.** Choose your **Business Type**, then enter your **Business Address**, **Phone Number** and **Time Zone**. **Website** is optional. Click **Continue**.",
    "**Step 3, Document Upload (optional).** Drag in or choose any company documents you want on file (DOC, DOCX, PDF, XLS, XLSX, ZIP, PNG or JPEG).",
    "Click **Complete Registration**. You are returned to the sign-in page. Sign in with the email and password you just set.",
  ] },

  { h3: "Vendor project managers" },
  { p: "Open the link in your email to reach **Project Manager Registration**. Check your **Name**, enter your **Phone Number** and **Time Zone**, set a **Password** and **Confirm Password**, then click **Complete Registration**. You are returned to the sign-in page." },

  { h3: "Vendors invited by a second company" },
  { p: "If you already have a SwiftPro account and another company invites you, the email contains a confirmation link instead of a registration form. Open it, and SwiftPro adds you to that company and shows **You're all set**. The link works once. If it has expired, ask the company to send the invitation again." },

  { note: "Registration links are personal. If a link shows **Invalid Link** or **Link Error**, ask the person who invited you to send a reminder." },

  { h2: "2.2 Signing in" },
  { steps: [
    "Go to your SwiftPro address in your browser.",
    "Enter your **Email Address** and **Password**.",
    "Click **Log In**. SwiftPro opens on the first page in your menu.",
  ] },
  { shot: "00-login", caption: "The SwiftPro sign-in page" },
  { p: "SwiftPro signs you out after 20 minutes without activity. When that happens you see **Your session expired. Please sign in again.** Sign in again to continue. Save drafts before stepping away from a long form." },

  { h2: "2.3 Forgotten password" },
  { steps: [
    "On the sign-in page, click **Forgot Password?**",
    "Enter your **Email Address** and click **Continue**.",
    "Open the email from SwiftPro and follow the reset link.",
    "Enter a **New Password** of at least 8 characters, repeat it in **Confirm New Password**, and click **Reset Password**.",
    "Sign in with the new password.",
  ] },

  { h2: "2.4 Finding your way around" },
  { p: "Every page has the same layout." },
  { table: {
    widths: [26, 74],
    head: ["Area", "What it is for"],
    rows: [
      ["Menu (left)", "The pages available to your role. The current page is highlighted. **Contract Management** opens to show **Contracts** and **Master Service Agreements (MSA)**."],
      ["Page title (top)", "The name of the area you are in."],
      ["Role switcher (top right)", "Shown only if you hold two roles. See section 2.6."],
      ["Theme button (top right)", "Switches between **Light**, **Dark** and **System** appearance."],
      ["Your name (top right)", "Opens a menu with **My Profile** and **Log out**."],
      ["Assistant button (bottom right)", "Opens the SwiftPro Assistant, if your company has it. See section 2.7."],
    ],
  } },
  { shot: "admin-dashboard", caption: "The SwiftPro layout: menu on the left, page title and account controls at the top" },

  { h3: "Working with lists" },
  { p: "Most pages open on a list. Lists work the same way throughout SwiftPro." },
  { bullets: [
    "**Summary cards** above the list show counts, for example All, Active and Draft. On most pages, clicking a card filters the list.",
    "**Search** finds records by name.",
    "**Filters** to the right of the search narrow the list by date or status.",
    "**Actions** at the end of each row opens the things you can do with that record, such as viewing or editing it.",
    "**Previous** and **Next** under the list move between pages.",
  ] },

  { h3: "The dashboard" },
  { p: "If your company has Reports & Analytics enabled, your menu starts with **Dashboard**. It shows headline numbers for your role, a **My Actions** list of things waiting for you, and **General Updates**, a feed of recent activity on your records. Names in the feed are links to the record." },

  { h2: "2.5 Your profile" },
  { p: "Click **Profile** in the menu, or your name at the top right and then **My Profile**." },
  { shot: "admin-profile", caption: "My Profile, showing the Profile information tab" },

  { h3: "Profile information" },
  { steps: [
    "To add a photo, click the picture and choose a JPG or PNG file up to 4 MB.",
    "Update your **Name** and **Phone Number**. Some roles also see **Department**, **Website**, **Category**, **Business Type** or **Location**.",
    "Click **Save Changes**.",
  ] },
  { note: "Your **Email Address** and **Role** cannot be changed here. Ask your Company Admin to change your role." },

  { h3: "Notification Setting" },
  { p: "Choose how SwiftPro contacts you about each kind of event. For **New solicitations**, **Proposal updates**, **Evaluation assignments**, **Upcoming deadlines** and **Questions Update**, switch **Push**, **Email** and **SMS** on or off. Each switch saves as soon as you change it." },
  { shot: "profile-notifications", caption: "Notification settings" },

  { h3: "Security settings" },
  { steps: [
    "Open the **Security settings** tab.",
    "Enter your **Current Password**.",
    "Enter a **New Password** of at least 8 characters and repeat it in **Confirm New Password**.",
    "Click **Update Password**.",
  ] },
  { shot: "profile-security", caption: "Changing your password" },

  { h2: "2.6 Switching roles" },
  { p: "If you hold two roles, a role switcher appears at the top of the screen showing the role you are working in." },
  { steps: [
    "Click the role switcher.",
    "Under **Switch Role**, click the other role. The role you are in is marked **Current**.",
    "SwiftPro reloads with that role's menu and opens its first page.",
  ] },
  { shot: "shell-role-switcher", caption: "The role switcher for a user who is both Approver and Evaluator" },
  { p: "SwiftPro remembers the role you last used on that browser. The first time you sign in, it opens in Contract Manager (for Contract Manager + Procurement Lead) or Approver (for Approver + Evaluator)." },

  { h2: "2.7 The SwiftPro Assistant" },
  { p: "If your company has the AI Assistant enabled, a round **S** button sits at the bottom right of every page." },
  { steps: [
    "Click the **S** button to open the Assistant.",
    "Type a question, or pick one of the **Try asking** suggestions, and press **Enter**. Use **Shift + Enter** for a new line.",
    "To include a file, click the paperclip or drag the file into the panel. Images, PDF, Word and text files up to 10 MB each are accepted.",
    "If you ask for a document, it downloads to your computer as a PDF or Word file when it is ready.",
  ] },
  { p: "The buttons at the top of the panel widen it, clear the conversation, minimise it or close it. The Assistant answers from the records your account can see." },
  { shot: "shell-assistant", caption: "The SwiftPro Assistant panel" },

  { h2: "2.8 Signing out" },
  { p: "Click your name at the top right, choose **Log out**, and confirm with **Logout**." },
  { shot: "shell-user-menu", caption: "The account menu" },
];
