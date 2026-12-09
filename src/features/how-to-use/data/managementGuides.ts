import { GuideItem } from "../types";

export const managementGuides: GuideItem[] = [
  {
    id: "mgmt-first-login",
    category: { en: "Getting Started", ml: "തുടക്കം" },
    title: {
      en: "1. Accessing the App & First-Time Login",
      ml: "1. ആപ്പ് തുറക്കലും ആദ്യത്തെ ലോഗിനും",
    },
    menuPath: { en: "Login Page -> Activate Account", ml: "ലോഗിൻ പേജ് -> അക്കൗണ്ട് ആക്ടിവേറ്റ് ചെയ്യുക" },
    purpose: {
      en: "Sign in safely to your madrassa Management portal and activate your permanent manager password.",
      ml: "നിങ്ങളുടെ മദ്രസ മാനേജ്മെന്റ് പോർട്ടലിലേക്ക് സുരക്ഷിതമായി ലോഗിൻ ചെയ്യാനും സ്ഥിരമായ പാസ്‌വേഡ് സെറ്റ് ചെയ്യാനും.",
    },
    access: {
      en: "Open the application URL in Chrome, Safari, or Edge on mobile or computer.",
      ml: "മൊബൈലിലോ കമ്പ്യൂട്ടറിലോ ബ്രൗസർ വഴി ആപ്പ് വെബ്സൈറ്റ് തുറക്കുക.",
    },
    steps: [
      {
        title: { en: "Enter Email / User ID & Temporary Password", ml: "ഇമെയിൽ / യൂസർ ഐഡിയും താൽക്കാലിക പാസ്‌വേഡും നൽകുക" },
        detail: {
          en: "Type the Email (or User ID) and Temporary Password provided during madrassa registration, then click Sign In.",
          ml: "മദ്രസ രജിസ്റ്റർ ചെയ്തപ്പോൾ ലഭിച്ച ഇമെയിൽ (അല്ലെങ്കിൽ യൂസർ ഐഡി) ഉം താൽക്കാലിക പാസ്‌വേഡും നൽകി Sign In ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Activate Account (First Login Only)", ml: "അക്കൗണ്ട് ആക്ടിവേറ്റ് ചെയ്യുക (ആദ്യ തവണ മാത്രം)" },
        detail: {
          en: "When prompted with Activate Your Account, enter your permanent email address and create a strong new password (at least 6 characters), then click Save & Continue.",
          ml: "ആദ്യമായി ലോഗിൻ ചെയ്യുമ്പോൾ കാണുന്ന വിൻഡോയിൽ, നിങ്ങളുടെ സ്ഥിരമായ ഇമെയിലും പുതിയ പാസ്‌വേഡും (കുറഞ്ഞത് 6 അക്ഷരം) നൽകി Save & Continue ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Mandatory Setup Redirect on Brand-New Madrassa", ml: "പുതിയ മദ്രസയിൽ നിർബന്ധിത സെറ്റപ്പ് പേജ് തുറക്കും" },
        detail: {
          en: "Right after first login on a newly created madrassa, the app automatically takes you directly to Settings -> General Settings to complete your mandatory institution and academic setup before unlocking other menus.",
          ml: "ആദ്യമായി ലോഗിൻ ചെയ്യുമ്പോൾ, മദ്രസയുടെ അടിസ്ഥാന വിവരങ്ങൾ പൂർത്തിയാക്കാനായി ആപ്പ് തനിയെ നിങ്ങളെ Settings -> General Settings പേജിലേക്ക് കൊണ്ടുപോകും.",
        },
      },
    ],
    expectedResult: {
      en: "Your permanent manager login is active and you either enter the mandatory Initial Setup Wizard (first login) or the Management Dashboard.",
      ml: "നിങ്ങളുടെ സ്ഥിരമായ ലോഗിൻ തയ്യാറാവുകയും, ആദ്യ തവണയാണെങ്കിൽ നിർബന്ധിത സെറ്റപ്പ് വിസാർഡിലേക്കും അല്ലെങ്കിൽ ഡാഷ്ബോർഡിലേക്കും പ്രവേശിക്കുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "Always keep your permanent login password confidential and use the same email/password for future logins.",
        ml: "നിങ്ങളുടെ പുതിയ പാസ്‌വേഡ് മറ്റുള്ളവരുമായി പങ്കിടാതിരിക്കുക; ഇനി മുതൽ ഈ ഇമെയിലും പാസ്‌വേഡും ഉപയോഗിച്ച് ലോഗിൻ ചെയ്യുക.",
      },
    ],
  },
  {
    id: "mgmt-mandatory-initial-setup",
    category: { en: "Mandatory First-Time Setup", ml: "നിർബന്ധിത പ്രാരംഭ സെറ്റപ്പ്" },
    title: {
      en: "2. Mandatory Post-Login Setup: Madrassa Details & Academic Configuration",
      ml: "2. ലോഗിൻ ചെയ്ത ഉടൻ നിർബന്ധമായും ചെയ്യേണ്ട സെറ്റിംഗുകൾ (മദ്രസ വിവരങ്ങളും അക്കാദമിക് ഡാറ്റയും)",
    },
    menuPath: {
      en: "Settings -> General -> Academic -> Classes -> Subjects -> Grades -> Attendance -> Promotion -> Fee Management -> Profile",
      ml: "Settings -> General -> Academic -> Classes -> Subjects -> Grades -> Attendance -> Promotion -> Fee Management -> Profile",
    },
    purpose: {
      en: "Complete the compulsory step-by-step setup wizard immediately after your first login so your madrassa identity, active academic year, classes, subjects, holidays, and fees are ready before adding staff or students.",
      ml: "ആദ്യ ലോഗിന് ശേഷം നിർബന്ധമായും പൂർത്തിയാക്കേണ്ട മദ്രസ വിവരങ്ങൾ, അധ്യയന വർഷം, ക്ലാസ്സുകൾ, വിഷയങ്ങൾ, അവധി ദിവസങ്ങൾ, ഫീസ് നിരക്കുകൾ എന്നിവ ക്രമീകരിക്കാൻ.",
    },
    access: {
      en: "Automatically opens at /settings/general on first login until setup is finished (also accessible anytime from Sidebar -> Settings).",
      ml: "ആദ്യ ലോഗിനിൽ തനിയെ തുറന്നുവരും (അല്ലെങ്കിൽ ഇടതുവശത്തെ മെനുവിൽ Settings ക്ലിക്ക് ചെയ്യുക).",
    },
    steps: [
      {
        title: { en: "Step 1 — Add Madrassa Details & Logo (General Settings)", ml: "ഘട്ടം 1 — മദ്രസയുടെ വിവരങ്ങളും ലോഗോയും നൽകുക (General Settings)" },
        detail: {
          en: "Click Change Logo to upload your madrassa logo (JPG/PNG, max 2MB). Check and fill Institution Name, Address Line 1, City, State, Pincode, Phone, and Email (Madrassa ID is pre-filled). Click Save & Continue.",
          ml: "Change Logo അമർത്തി മദ്രസ ലോഗോ അപ്‌ലോഡ് ചെയ്യുക. തുടർന്ന് Institution Name, Address Line 1, City, State, Pincode, Phone, Email എന്നിവ കൃത്യമായി നൽകി Save & Continue ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Step 2 — Create Active Academic Year (Academic)", ml: "ഘട്ടം 2 — അധ്യയന വർഷം ഉണ്ടാക്കുക (Academic)" },
        detail: {
          en: "Enter Year Name (e.g. 2026-2027), Start Date, and End Date, then click Add Year. Make sure your current year is active so admissions, attendance, exams, and fees attach to the right year, then click Save & Continue.",
          ml: "Year Name (ഉദാ: 2026-2027), Start Date, End Date എന്നിവ നൽകി Add Year ക്ലിക്ക് ചെയ്യുക. നിലവിലുള്ള വർഷം ACTIVE ആണെന്ന് ഉറപ്പാക്കി Save & Continue അമർത്തുക.",
        },
      },
      {
        title: { en: "Step 3 — Create All Classes (Class Config)", ml: "ഘട്ടം 3 — ക്ലാസ്സുകൾ നിർമ്മിക്കുക (Class Config)" },
        detail: {
          en: "Add every class running in your madrassa (e.g. Class 1, Class 2, Class 3...). You can assign a Class Teacher now or after adding teachers in Staff. Click Save & Continue once your classes are created.",
          ml: "മദ്രസയിലുള്ള എല്ലാ ക്ലാസ്സുകളും (Class 1, Class 2...) ചേർക്കുക. അധ്യാപകരെ ചേർത്ത ശേഷം ക്ലാസ് ടീച്ചറെ നൽകാവുന്നതാണ്. ശേഷം Save & Continue അമർത്തുക.",
        },
      },
      {
        title: { en: "Step 4 — Add Subjects & Marks (Subject Config)", ml: "ഘട്ടം 4 — വിഷയങ്ങൾ ചേർക്കുക (Subject Config)" },
        detail: {
          en: "Create subjects (such as Quran, Fiqh, Aqeedah, Arabic, Tarikh), link them to the relevant classes, set total/pass marks, and click Save & Continue.",
          ml: "പഠിപ്പിക്കുന്ന വിഷയങ്ങൾ (ഖുർആൻ, ഫിഖ്ഹ്, അറബി മുതലായവ) ചേർത്ത് ക്ലാസ്സുകളുമായി ബന്ധിപ്പിക്കുകയും മാർക്ക് നൽകുകയും ചെയ്ത ശേഷം Save & Continue ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Step 5 — Set Grades, Weekly Holidays & Promotion Rules", ml: "ഘട്ടം 5 — ഗ്രേഡ്, ഹാജർ അവധി ദിവസങ്ങൾ, പ്രൊമോഷൻ നിയമങ്ങൾ" },
        detail: {
          en: "Configure grade ranges in Grades -> Save & Continue. In Attendance Settings, pick your Weekly Holidays (e.g. Friday — these automatically show as holidays on the Calendar & Timetable!) and low-attendance alert %, then click Save & Continue. Confirm default Promotion rules next.",
          ml: "Grades-ൽ ഗ്രേഡ് മാർക്കുകളും, Attendance-ൽ ആഴ്ചയിലെ അവധി ദിവസങ്ങളും (ഉദാ: വെള്ളി — ഇത് കലണ്ടറിലും ടൈംടേബിളിലും തനിയെ അവധിയാകും!) ഹാജർ പരിധിയും, Promotion-ൽ ക്ലാസ് കയറ്റ നിയമങ്ങളും സെറ്റ് ചെയ്ത് Save & Continue അമർത്തുക.",
        },
      },
      {
        title: { en: "Step 6 — Configure Fee Categories & Class Pricing (Fee Management)", ml: "ഘട്ടം 6 — ഫീസ് ഇനങ്ങളും നിരക്കുകളും നിശ്ചയിക്കുക (Fee Management)" },
        detail: {
          en: "Add Recurring Monthly fees (e.g. Tuition Fee) and One-Time fees (e.g. Admission Fee, Book Fee, Exam Fee) with exact amounts per class. Click Save & Continue when done.",
          ml: "മാസ ഫീസ് (Tuition Fee), വൺ-ടൈം ഫീസുകൾ (Admission Fee, Book Fee, Exam Fee) എന്നിവയും ഓരോ ക്ലാസ്സിലെയും തുകയും നൽകി Save & Continue ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Step 7 — Confirm Manager Profile to Unlock Dashboard", ml: "ഘട്ടം 7 — പ്രൊഫൈൽ സ്ഥിരീകരിച്ച് ഡാഷ്ബോർഡ് തുറക്കുക" },
        detail: {
          en: "Verify your Manager Display Name and Email on the final Profile screen and submit. This marks Initial Setup as complete and unlocks the Management Dashboard and every menu.",
          ml: "അവസാനത്തെ Profile പേജിൽ നിങ്ങളുടെ പേരും ഇമെയിലും സേവ് ചെയ്യുന്നതോടെ പ്രാരംഭ സെറ്റപ്പ് പൂർത്തിയാകുകയും മാനേജ്മെന്റ് ഡാഷ്ബോർഡും എല്ലാ മെനുകളും തുറന്നുവരികയും ചെയ്യും.",
        },
      },
    ],
    expectedResult: {
      en: "Your madrassa name, logo, academic year, classes, subjects, weekly holidays, and fee pricing are fully configured, and the entire ERP is unlocked for admitting students and staff.",
      ml: "മദ്രസയുടെ പേര്, ലോഗോ, അധ്യയന വർഷം, ക്ലാസ്സുകൾ, വിഷയങ്ങൾ, അവധി ദിവസങ്ങൾ, ഫീസ് നിരക്കുകൾ എന്നിവ പൂർണ്ണമായി സജ്ജമാകും.",
    },
    notes: [
      {
        en: "MANDATORY RULE: Until this setup wizard is completed, the app locks Management inside Settings so no student or fee is saved without an Active Academic Year and Classes.",
        ml: "നിർബന്ധമായ നിയമം: ഈ സെറ്റപ്പ് പൂർത്തിയാക്കുന്നത് വരെ ഡാഷ്ബോർഡോ മറ്റ് പേജുകളോ തുറക്കില്ല; അധ്യയന വർഷവും ക്ലാസ്സുകളും ഉണ്ടാക്കിയ ശേഷമേ വിദ്യാർത്ഥികളെ ചേർക്കാൻ കഴിയൂ.",
      },
      {
        en: "You can revisit any Settings tab anytime later to add new classes, update fee amounts, or change madrassa details.",
        ml: "പിന്നീട് എപ്പോൾ വേണമെങ്കിലും Settings-ൽ വന്ന് പുതിയ ക്ലാസ്സുകളോ ഫീസ് മാറ്റങ്ങളോ വരുത്താവുന്നതാണ്.",
      },
    ],
  },
  {
    id: "mgmt-dashboard",
    category: { en: "Getting Started", ml: "തുടക്കം" },
    title: {
      en: "3. Understanding the Management Dashboard",
      ml: "3. മാനേജ്മെന്റ് ഡാഷ്ബോർഡ് മനസ്സിലാക്കാം",
    },
    menuPath: { en: "Sidebar -> Dashboard", ml: "സൈഡ്ബാർ -> Dashboard" },
    purpose: {
      en: "Get a quick daily summary of students, staff, fee collections, attendance, pending leaves, upcoming events, and notices.",
      ml: "വിദ്യാർത്ഥികൾ, അധ്യാപകർ, ഫീസ് വരവ്-ചെലവുകൾ, ഹാജർ, അവധി അപേക്ഷകൾ, വരാനിരിക്കുന്ന പരിപാടികൾ എന്നിവ ഒറ്റനോട്ടത്തിൽ കാണാൻ.",
    },
    access: {
      en: "Click Dashboard in the left Sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Dashboard ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: { en: "Check Top Summary Cards", ml: "മുകളിലെ പ്രധാന കാർഡുകൾ നോക്കുക" },
        detail: {
          en: "View Total Students, Teaching Staff, Month Collection (with Today's total), and Pending Fee Dues. Click any card to jump directly to its page.",
          ml: "മൊത്തം വിദ്യാർത്ഥികൾ, അധ്യാപകർ, ഈ മാസത്തെ ഫീസ് വരവ്, ബാക്കിയുള്ള ഫീസ് എന്നിവ കാണാം. ഏതെങ്കിലും കാർഡിൽ ക്ലിക്ക് ചെയ്താൽ ആ പേജിലേക്ക് നേരിട്ട് പോകാം.",
        },
      },
      {
        title: { en: "Review Financial Health & Today's Attendance", ml: "സാമ്പത്തിക നിലയും ഇന്നത്തെ ഹാജരും കാണുക" },
        detail: {
          en: "Check Academic Year fee recovery percentage, monthly Fee Income, Donations, Expenses, Net Balance, Recent Transactions, and how many classes marked attendance today.",
          ml: "ഈ വർഷത്തെ ആകെ ഫീസ് പിരിവ്, സംഭാവനകൾ, ചെലവുകൾ, ബാലൻസ്, അവസാനത്തെ ഇടപാടുകൾ, ഇന്ന് ഹാജർ എടുത്ത ക്ലാസ്സുകളുടെ എണ്ണം എന്നിവ പരിശോധിക്കുക.",
        },
      },
      {
        title: { en: "Use Management Hub, Pending Leaves & Notice Board", ml: "ക്വിക്ക് ലിങ്കുകളും നോട്ടീസും ഉപയോഗിക്കുക" },
        detail: {
          en: "Use Management Hub tiles for fast actions (Add Student, Collect Fees, Staff & Payroll, Send Notice, Calendar, PDF Reports). Click Refresh at the top right when you want fresh counts.",
          ml: "വേഗത്തിൽ ജോലികൾ ചെയ്യാൻ Management Hub ബട്ടണുകൾ ഉപയോഗിക്കുക. പുതിയ കണക്കുകൾ ഉടൻ കാണാൻ മുകളിലുള്ള Refresh അമർത്തുക.",
        },
      },
    ],
    expectedResult: {
      en: "Complete visibility into daily operations and institution finances without opening multiple pages.",
      ml: "പല പേജുകൾ തുറക്കാതെ തന്നെ മദ്രസയുടെ ഇന്നത്തെ മുഴുവൻ അവസ്ഥയും മനസ്സിലാക്കാം.",
    },
    notes: [
      {
        en: "Dashboard counts stay cached briefly to keep Firebase usage low; click Refresh only when needed.",
        ml: "ആപ്പ് വേഗത്തിൽ പ്രവർത്തിക്കാനും ചെലവ് കുറയ്ക്കാനും കണക്കുകൾ കുറച്ചു നേരം സേവ് ചെയ്തു വെക്കും. ആവശ്യമുള്ളപ്പോൾ മാത്രം Refresh ഉപയോഗിക്കുക.",
      },
    ],
  },
  {
    id: "mgmt-single-admission",
    category: { en: "Students & Admission", ml: "വിദ്യാർത്ഥികളും അഡ്മിഷനും" },
    title: {
      en: "4. Individual Student Admission (5-Step Admission Wizard)",
      ml: "4. പുതിയ വിദ്യാർത്ഥി അഡ്മിഷൻ (5-ഘട്ട രജിസ്ട്രേഷൻ)",
    },
    menuPath: { en: "Sidebar -> Students -> New Admission", ml: "സൈഡ്ബാർ -> Students -> New Admission" },
    purpose: {
      en: "Register one new student at a time with full personal records, parent/guardian details (including automatic sibling linking), class placement, and admission fee.",
      ml: "പുതിയൊരു വിദ്യാർത്ഥിയെ ഫോട്ടോ, ജനനത്തീയതി, രക്ഷിതാവിന്റെ വിവരങ്ങൾ, ക്ലാസ്, അഡ്മിഷൻ ഫീസ് എന്നിവയെല്ലാം സഹിതം പൂർണ്ണമായി ചേർക്കാൻ.",
    },
    access: {
      en: "Click Students in the left Sidebar, then click the green New Admission button at the top right.",
      ml: "മെനുവിൽ Students തുറന്ന് മുകളിലെ New Admission ബട്ടൺ ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: { en: "Step 1 — Student Details", ml: "ഘട്ടം 1 — വിദ്യാർത്ഥിയുടെ വിവരങ്ങൾ (Student Details)" },
        detail: {
          en: "Enter Student Name, Gender, Date of Birth, optional Blood Group, Identity Mark, Medical Notes, and upload a student photo if available. Click Next.",
          ml: "കുട്ടിയുടെ പേര്, ആൺ/പെൺ, ജനനത്തീയതി, ആവശ്യമെങ്കിൽ രക്തഗ്രൂപ്പ്, ഫോട്ടോ എന്നിവ നൽകി Next അമർത്തുക.",
        },
      },
      {
        title: { en: "Step 2 — Guardian Details & Sibling Lookup", ml: "ഘട്ടം 2 — രക്ഷിതാവിന്റെ വിവരങ്ങൾ (Guardian Details)" },
        detail: {
          en: "Enter the 10-digit Parent Mobile first to check if this family already exists in the madrassa. If a sibling's parent is found, click Select/Link so both children share one Parent Login! Otherwise enter Father Name, Mother Name, Relation, Mobile, Email, and Address, then click Next.",
          ml: "ആദ്യം രക്ഷിതാവിന്റെ 10 അക്ക ഫോൺ നമ്പർ നൽകുക. മറ്റൊരു കുട്ടി നേരത്തെ പഠിക്കുന്നുണ്ടെങ്കിൽ ആ രക്ഷിതാവിനെ തനിയെ കണ്ടെത്തും—രണ്ടു കുട്ടികൾക്കും ഒരേ ലോഗിൻ കിട്ടാൻ അത് തിരഞ്ഞെടുക്കാം. പുതിയ രക്ഷിതാവാണെങ്കിൽ പേര്, വിലാസം എന്നിവ നൽകി Next ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Step 3 — Academic Info", ml: "ഘട്ടം 3 — ക്ലാസും അഡ്മിഷൻ തീയതിയും (Academic Info)" },
        detail: {
          en: "Select the Class the student is joining and confirm the Admission Date, then click Next.",
          ml: "വിദ്യാർത്ഥി ചേരുന്ന ക്ലാസ്സും അഡ്മിഷൻ തീയതിയും തിരഞ്ഞെടുത്ത് Next ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Step 4 & 5 — Payment & Finalize Admission", ml: "ഘട്ടം 4 & 5 — അഡ്മിഷൻ ഫീസും പൂർത്തീകരണവും (Payment & Finalize)" },
        detail: {
          en: "Check the Admission Fee amount configured in Settings (or keep/collect later as PENDING, CASH, or UPI), review the Finalize summary, and submit. A success window displays the Admission Number and Parent Login credentials.",
          ml: "അഡ്മിഷൻ ഫീസ് തുകയും പണം വാങ്ങുന്ന രീതിയും (PENDING / CASH / UPI) തിരഞ്ഞെടുക്കുക. അവസാനം വിവരങ്ങൾ പരിശോധിച്ച് സേവ് ചെയ്യുമ്പോൾ അഡ്മിഷൻ നമ്പറും രക്ഷിതാവിന്റെ ലോഗിൻ വിവരങ്ങളും ലഭിക്കും.",
        },
      },
    ],
    expectedResult: {
      en: "The student is immediately enrolled in the chosen class, Admission Number and fee ledger are created, and parent login credentials are ready to share.",
      ml: "വിദ്യാർത്ഥി ഉടൻ തന്നെ ക്ലാസ്സിൽ ചേർക്കപ്പെടുകയും അഡ്മിഷൻ നമ്പറും ഫീസ് അക്കൗണ്ടും രക്ഷിതാവിന്റെ ലോഗിനും തയ്യാറാവുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "Always add Classes and Fee Categories in Settings BEFORE starting admissions so class dropdowns and admission fees populate automatically.",
        ml: "അഡ്മിഷൻ തുടങ്ങുന്നതിന് മുമ്പ് Settings-ൽ ക്ലാസ്സുകളും ഫീസും സെറ്റ് ചെയ്തിരിക്കണം.",
      },
      {
        en: "If you need to add 20, 100, or 500+ students at once (for example, during initial madrassa rollout), use Quick Add / Import instead — see the next guide!",
        ml: "ഒരുമിച്ച് 20-ഉം 100-ഉം കുട്ടികളെ ചേർക്കാനുണ്ടെങ്കിൽ New Admission-ന് പകരം അടുത്ത ഗൈഡിലുള്ള Quick Add / Import രീതി ഉപയോഗിക്കുക.",
      },
    ],
  },
  {
    id: "mgmt-bulk-add-students",
    category: { en: "Students & Admission", ml: "വിദ്യാർത്ഥികളും അഡ്മിഷനും" },
    title: {
      en: "5. Bulk Adding Students (Quick Add Table & Excel/CSV Import + Parent Login Cards)",
      ml: "5. ഒരുമിച്ച് നിരവധി വിദ്യാർത്ഥികളെ ചേർക്കുന്ന വിധം (Quick Add Table & Excel Import)",
    },
    menuPath: { en: "Sidebar -> Students -> Quick Add / Import", ml: "സൈഡ്ബാർ -> Students -> Quick Add / Import" },
    purpose: {
      en: "Quickly onboard dozens or hundreds of existing madrassa students in minutes using ONLY 3 required fields (Student Name, Class, Parent Mobile), export printable Parent First-Time Login Cards, and let parents fill remaining profile fields automatically via the compulsory wizard.",
      ml: "നൂറുകണക്കിന് നിലവിലുള്ള വിദ്യാർത്ഥികളെ വെറും 3 വിവരങ്ങൾ (പേര്, ക്ലാസ്, രക്ഷിതാവിന്റെ മൊബൈൽ നമ്പർ) മാത്രം നൽകി മിനിറ്റുകൾക്കുള്ളിൽ ചേർക്കാനും രക്ഷിതാക്കൾക്ക് ലോഗിൻ കാർഡ് പ്രിന്റ് ചെയ്ത് നൽകാനും.",
    },
    access: {
      en: "Click Students in the left Sidebar, then click the Quick Add / Import button beside New Admission.",
      ml: "മെനുവിൽ Students തുറന്ന് New Admission-ന് അടുത്തുള്ള Quick Add / Import ബട്ടൺ ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: { en: "Understand the 3 Required Fields & Automatic Sibling Grouping", ml: "ആവശ്യമുള്ള 3 വിവരങ്ങളും സഹോദരങ്ങളെ ബന്ധിപ്പിക്കുന്ന രീതിയും" },
        detail: {
          en: "You only need Student Name *, Class *, and Parent Mobile * (Father Name and Gender are optional). Important: If two or more students have the exact same 10-digit Parent Mobile, the system automatically groups them as siblings under ONE single Parent Login!",
          ml: "നിർബന്ധമായും വേണ്ടത് Student Name *, Class *, Parent Mobile * എന്നീ 3 കാര്യങ്ങൾ മാത്രമാണ് (Father Name, Gender എന്നിവ നിർബന്ധമില്ല). ഒരേ വീട്ടിലെ രണ്ടോ അതിലധികമോ കുട്ടികൾക്ക് ഒരേ മൊബൈൽ നമ്പർ നൽകിയാൽ സിസ്റ്റം അവർക്ക് എല്ലാവർക്കും കൂടി ഒരു സിംഗിൾ പേരന്റ് ലോഗിൻ തനിയെ ഉണ്ടാക്കും!",
        },
      },
      {
        title: { en: "Method A — Quick Entry Table (Type Directly in App)", ml: "രീതി A — Quick Entry Table (ആപ്പിൽ നേരിട്ട് ടൈപ്പ് ചെയ്ത് ചേർക്കാൻ)" },
        detail: {
          en: "Stay on the Quick Entry Table tab (great for 5 to 40 students). Type Student Name, choose Class from the dropdown, and enter the 10-digit Parent Mobile. Click Add Row or Add 5 Rows to expand the table (each new row copies the previous Class automatically to save time). Click the Trash icon to remove extra blank rows, then click Save All Students.",
          ml: "Quick Entry Table ടാബിൽ ഓരോ വരിയിലുമായി പേര്, ക്ലാസ്, 10 അക്ക ഫോൺ നമ്പർ എന്നിവ ടൈപ്പ് ചെയ്യുക. കൂടുതൽ വരികൾ ചേർക്കാൻ Add Row അല്ലെങ്കിൽ Add 5 Rows അമർത്തുക (പുതിയ വരിയിൽ പഴയ ക്ലാസ് തനിയെ വരും). ശേഷം Save All Students ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Method B (Step 1) — Download Excel Template", ml: "രീതി B (ഘട്ടം 1) — Excel Template ഡൗൺലോഡ് ചെയ്യുക (50–500+ കുട്ടികൾക്ക്)" },
        detail: {
          en: "For 50+ students, switch to the Upload Excel / CSV tab and click Download Template. It downloads Students_Quick_Import_Template.xlsx containing two sheets: 'Students' (with headers Student Name, Class, Parent Mobile, Father Name (Optional), Gender (Optional)) and 'Available Classes' listing your exact class names.",
          ml: "ഒരുപാട് കുട്ടികളെ ചേർക്കാൻ Upload Excel / CSV ടാബ് തുറന്ന് Download Template അമർത്തുക. ലഭിക്കുന്ന എക്സൽ ഫയലിൽ 'Students' എന്ന ഷീറ്റും, നിങ്ങളുടെ ക്ലാസ്സുകളുടെ കൃത്യമായ പേരുകൾ അടങ്ങിയ 'Available Classes' എന്ന ഷീറ്റും ഉണ്ടാകും.",
        },
      },
      {
        title: { en: "Method B (Step 2) — Fill Excel Sheet Carefully", ml: "രീതി B (ഘട്ടം 2) — എക്സൽ ഫയൽ പൂരിപ്പിക്കുക" },
        detail: {
          en: "Open the 'Students' sheet in Excel or Google Sheets. Copy exact Class names from the 'Available Classes' sheet (for example 'Class 1') so spellings match 100%. Enter each student's name and 10-digit mobile number, remove the sample rows, and save as .xlsx, .xls, or .csv.",
          ml: "എക്സലിലെ 'Students' ഷീറ്റിൽ സാമ്പിൾ വരികൾ മാറ്റി നിങ്ങളുടെ കുട്ടികളുടെ വിവരങ്ങൾ ചേർക്കുക. ക്ലാസ് പേരുകളിൽ അക്ഷരത്തെറ്റ് വരാതിരിക്കാൻ 'Available Classes' ഷീറ്റിൽ നിന്ന് പകർത്തി ഇടുക. ഫയൽ സേവ് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Method B (Step 3) — Upload, Check Preview & Import", ml: "രീതി B (ഘട്ടം 3) — ഫയൽ അപ്‌ലോഡ് ചെയ്ത് Preview പരിശോധിക്കുക" },
        detail: {
          en: "Click Choose File and select your filled sheet. A Preview table opens showing Ready vs With Errors badges. Red rows tell you the exact issue (e.g. 'Unknown class' or 'Invalid mobile number'). Click Import Valid Student(s) once ready.",
          ml: "Choose File വഴി ഫയൽ തിരഞ്ഞെടുക്കുമ്പോൾ ഒരു Preview പട്ടിക വരും. ഇതിൽ Ready ആയ എത്ര കുട്ടികളുണ്ടെന്നും ഏതെങ്കിലും വരിയിൽ തെറ്റുണ്ടോ എന്നും (ഉദാ: തെറ്റായ ക്ലാസ് പേര് അല്ലെങ്കിൽ മൊബൈൽ നമ്പർ) കാണിക്കും. ശരിയാണെന്ന് ഉറപ്പാക്കി Import Valid Student(s) ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Step 4 — Download Parent Login Sheet & Distribute Cards", ml: "ഘട്ടം 4 — രക്ഷിതാക്കളുടെ ലോഗിൻ കാർഡ് PDF ഡൗൺലോഡ് ചെയ്ത് നൽകുക" },
        detail: {
          en: "After saving completes, a confirmation table shows every newly generated Dummy User ID and Temp Password grouped per family. Click Download Login PDF (or Excel Logins) immediately, print or share via WhatsApp, and instruct parents to log in and complete their compulsory 3-step profile wizard!",
          ml: "സേവ് ആയാലുടൻ ഓരോ കുടുംബത്തിനും ലഭിച്ച Dummy User ID-യും Temp Password-ഉം അടങ്ങിയ പട്ടിക തെളിയും. Download Login PDF (അല്ലെങ്കിൽ Excel Logins) അമർത്തി ഡൗൺലോഡ് ചെയ്യുക. ഈ വിവരം രക്ഷിതാക്കൾക്ക് നൽകി ആദ്യ ലോഗിൻ ചെയ്യാൻ പറയുക.",
        },
      },
    ],
    expectedResult: {
      en: "Hundreds of students are added in seconds, grouped properly by class and sibling mobile, and ready for attendance and monthly fee generation while parents fill in detailed records themselves.",
      ml: "കുറഞ്ഞ സമയത്തിനുള്ളിൽ എത്ര കുട്ടികളെയും ക്ലാസ്സുകളിൽ ചേർക്കാം. ഹാജരും ഫീസും ഉടൻ ഉപയോഗിക്കാൻ തുടങ്ങാം; ബാക്കി വിവരങ്ങൾ രക്ഷിതാക്കൾ തന്നെ ആപ്പിൽ കയറി പൂരിപ്പിച്ചോളും.",
    },
    notes: [
      {
        en: "Imported students display a 'Profile Pending' badge in the Students list until their parent signs in with the Dummy User ID, finishes the compulsory 3-step wizard, and sets their permanent Email & Password.",
        ml: "ഇങ്ങനെ ചേർത്ത കുട്ടികളുടെ പേരിനൊപ്പം രക്ഷിതാവ് ആദ്യ ലോഗിൻ ചെയ്ത് വിവരങ്ങൾ പൂരിപ്പിക്കുന്നത് വരെ 'Profile Pending' എന്ന് കാണിക്കും.",
      },
      {
        en: "Always keep a copy of the downloaded Parent_Login_Credentials PDF before clicking Add More, or check individual parent credentials later if needed.",
        ml: "Add More അമർത്തുന്നതിന് മുമ്പ് Download Login PDF സേവ് ചെയ്ത് സൂക്ഷിക്കാൻ മറക്കരുത്.",
      },
      {
        en: "Your subscription plan's maximum student limit is automatically verified before saving any bulk batch.",
        ml: "സേവ് ചെയ്യുന്നതിന് മുമ്പ് നിങ്ങളുടെ പ്ലാനിലുള്ള പരമാവധി വിദ്യാർത്ഥികളുടെ എണ്ണം സിസ്റ്റം പരിശോധിക്കും.",
      },
    ],
  },
  {
    id: "mgmt-students-parents-manage",
    category: { en: "Students & Admission", ml: "വിദ്യാർത്ഥികളും അഡ്മിഷനും" },
    title: {
      en: "6. Managing Students & Parents Directory",
      ml: "6. വിദ്യാർത്ഥികളെയും രക്ഷിതാക്കളെയും നിയന്ത്രിക്കുക",
    },
    menuPath: { en: "Sidebar -> Students / Parents", ml: "സൈഡ്ബാർ -> Students / Parents" },
    purpose: {
      en: "Search, view, edit, or export student and parent records.",
      ml: "വിദ്യാർത്ഥികളുടെയും രക്ഷിതാക്കളുടെയും വിവരങ്ങൾ തിരയാനും മാറ്റങ്ങൾ വരുത്താനും PDF/CSV ആയി എടുക്കാനും.",
    },
    access: {
      en: "Open Students or Parents from the left Sidebar.",
      ml: "മെനുവിൽ Students അല്ലെങ്കിൽ Parents തുറക്കുക.",
    },
    steps: [
      {
        title: { en: "Search & Filter", ml: "തിരയുകയും ഫിൽട്ടർ ചെയ്യുകയും" },
        detail: {
          en: "On Students, filter by Class, Status, Admission No, or Name. On Parents, search by Father/Mother name or mobile number.",
          ml: "Students പേജിൽ ക്ലാസ്, പേര്, അഡ്മിഷൻ നമ്പർ എന്നിവ വെച്ച് തിരയാം. Parents പേജിൽ പേരോ ഫോൺ നമ്പറോ നൽകി തിരയാം.",
        },
      },
      {
        title: { en: "View or Edit Profiles", ml: "വിവരങ്ങൾ കാണുകയോ തിരുത്തുകയോ ചെയ്യുക" },
        detail: {
          en: "Click View (or the three-dot menu -> Edit) on any student or parent to update personal, class, or contact details.",
          ml: "ഏതെങ്കിലും ആളുടെ നേരെയുള്ള View അല്ലെങ്കിൽ Edit ബട്ടൺ അമർത്തി വിവരങ്ങൾ മാറ്റാം.",
        },
      },
      {
        title: { en: "Export CSV or Download PDF", ml: "CSV അല്ലെങ്കിൽ PDF ഡൗൺലോഡ് ചെയ്യുക" },
        detail: {
          en: "Click Export for CSV or Download PDF in the table toolbar (or above cards on mobile) to save the filtered list.",
          ml: "പട്ടികയുടെ മുകളിലുള്ള Export അല്ലെങ്കിൽ Download PDF അമർത്തി വിവരങ്ങൾ ഫോണിലേക്കോ കമ്പ്യൂട്ടറിലേക്കോ സേവ് ചെയ്യാം.",
        },
      },
    ],
    expectedResult: {
      en: "Updated profiles reflect immediately across attendance, fees, and parent portals.",
      ml: "തിരുത്തിയ വിവരങ്ങൾ ഉടൻ തന്നെ ഹാജർ, ഫീസ്, പേരന്റ് പോർട്ടൽ എന്നിവയിൽ മാറും.",
    },
    notes: [
      {
        en: "Deleting a student/parent performs a soft delete to protect historical records.",
        ml: "ഡിലീറ്റ് ചെയ്യുമ്പോൾ പഴയ ഹാജർ, ഫീസ് വിവരങ്ങൾ നഷ്ടപ്പെടാതെ സുരക്ഷിതമായി മാറ്റപ്പെടും.",
      },
    ],
  },
  {
    id: "mgmt-staff",
    category: { en: "Staff & Payroll", ml: "അധ്യാപകരും ശമ്പളവും" },
    title: {
      en: "7. Adding & Managing Teachers and Principal",
      ml: "7. അധ്യാപകരെയും പ്രിൻസിപ്പലിനെയും ചേർക്കലും നിയന്ത്രിക്കലും",
    },
    menuPath: { en: "Sidebar -> Staff", ml: "സൈഡ്ബാർ -> Staff" },
    purpose: {
      en: "Onboard teachers and Principal, assign classes, configure base salaries, and export staff lists.",
      ml: "പുതിയ അധ്യാപകരെയും പ്രിൻസിപ്പലിനെയും ചേർക്കാനും ക്ലാസ്സുകൾ നൽകാനും ശമ്പളം നിശ്ചയിക്കാനും.",
    },
    access: {
      en: "Click Staff in the left Sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Staff ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: { en: "Add Staff Member", ml: "പുതിയ സ്റ്റാഫിനെ ചേർക്കുക" },
        detail: {
          en: "Click Add Staff Member, enter name, email, phone, and role (Teacher or Principal), select assigned classes if Teacher, and submit. Copy the temporary password shown and share it with them.",
          ml: "Add Staff Member ക്ലിക്ക് ചെയ്ത് പേര്, ഇമെയിൽ, ഫോൺ, റോൾ (Teacher/Principal), ക്ലാസ്സുകൾ എന്നിവ നൽകി സേവ് ചെയ്യുക. ലഭിക്കുന്ന താൽക്കാലിക പാസ്‌വേഡ് അവർക്ക് നൽകുക.",
        },
      },
      {
        title: { en: "Configure Salary", ml: "ശമ്പളം സെറ്റ് ചെയ്യുക" },
        detail: {
          en: "In the Staff table, click Configure Salary (or open the three-dot menu on a staff row) to set monthly base salary, allowances, or deductions.",
          ml: "Staff പട്ടികയിൽ Configure Salary ക്ലിക്ക് ചെയ്ത് മാസ ശമ്പളം നിശ്ചയിക്കാം.",
        },
      },
      {
        title: { en: "Assign or Update Classes", ml: "ക്ലാസ്സുകൾ മാറ്റുക" },
        detail: {
          en: "Use Edit Staff from the row actions menu or go to Settings -> Class Config to assign a teacher as Class Teacher.",
          ml: "Edit Staff വഴിയോ Settings -> Class Config വഴിയോ അധ്യാപകരുടെ ക്ലാസ്സുകൾ മാറ്റാവുന്നതാണ്.",
        },
      },
    ],
    expectedResult: {
      en: "Staff members can activate their account on first login and access only their assigned classes.",
      ml: "അധ്യാപകർക്ക് ലോഗിൻ ചെയ്യാനും അവർക്ക് നൽകിയ ക്ലാസ്സുകൾ മാത്രം കാണാനും സാധിക്കും.",
    },
    notes: [
      {
        en: "Teachers only see classes assigned to them across Attendance, Marks, Homework, and Timetable.",
        ml: "അധ്യാപകർക്ക് അവർക്ക് അനുവദിച്ച ക്ലാസ്സുകൾ മാത്രമേ കാണാൻ കഴിയൂ.",
      },
    ],
  },
  {
    id: "mgmt-finance",
    category: { en: "Finance & Fees", ml: "സാമ്പത്തികവും ഫീസും" },
    title: {
      en: "8. Managing Fees, Expenses, Donations & Staff Payroll",
      ml: "8. ഫീസ് പിരിവ്, ചെലവുകൾ, സംഭാവനകൾ, ശമ്പളം",
    },
    menuPath: { en: "Sidebar -> Finance", ml: "സൈഡ്ബാർ -> Finance" },
    purpose: {
      en: "Generate monthly fees, collect student payments, track receipts, record madrassa expenses/donations, and pay staff salaries.",
      ml: "മാസ ഫീസ് ഉണ്ടാക്കാനും ഫീസ് വാങ്ങാനും രസീത് നൽകാനും മദ്രസയിലെ വരവ്-ചെലവുകളും ശമ്പള വിതരണവും കൈകാര്യം ചെയ്യാനും.",
    },
    access: {
      en: "Click Finance in the left Sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Finance ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: { en: "Verify Academic Year & Fee Collection Tab", ml: "അധ്യയന വർഷവും Fee Collection ടാബും" },
        detail: {
          en: "Ensure the correct Academic Year is selected at the top right. Open Fee Collection to view class cards or switch to Pending Dues to see students with unpaid balances.",
          ml: "മുകളിൽ ശരിയായ അധ്യയന വർഷം തിരഞ്ഞെടുക്കുക. Fee Collection-ൽ ക്ലാസ് തിരിച്ച് ഫീസ് നിലയും Pending Dues-ൽ ബാക്കിയുള്ളവരുടെ വിവരങ്ങളും കാണാം.",
        },
      },
      {
        title: { en: "Generate Monthly Fee & Collect Payment", ml: "മാസ ഫീസ് ഉണ്ടാക്കലും ഫീസ് വാങ്ങലും" },
        detail: {
          en: "Click the highlighted Generate Monthly Fee button when creating monthly tuition charges. Search a student, open Collect Payment, enter amount & method (Cash/Bank/UPI), and confirm to print/download Receipt PDF.",
          ml: "മാസ ഫീസ് ചേർക്കാൻ Generate Monthly Fee ബട്ടൺ ക്ലിക്ക് ചെയ്യുക. ഒരു വിദ്യാർത്ഥിയെ തിരഞ്ഞ് പണം വാങ്ങി രസീത് PDF എടുക്കാം.",
        },
      },
      {
        title: { en: "Transactions, Expenses & Donations, and Payroll", ml: "Transactions, Expenses & Donations, Payroll" },
        detail: {
          en: "Use Overview for monthly charts, Transactions to audit or void entries, Expenses & Donations to log institutional costs or gifts, and Payroll to pay monthly staff salaries.",
          ml: "Overview-ൽ ആകെ കണക്കുകളും, Transactions-ൽ എല്ലാ ഇടപാടുകളും, Expenses & Donations-ൽ ചെലവുകളും സംഭാവനകളും, Payroll-ൽ സ്റ്റാഫ് ശമ്പളവും കൈകാര്യം ചെയ്യാം.",
        },
      },
    ],
    expectedResult: {
      en: "Balances update automatically across Student Fees, Parent Portal, Finance Overview, and Management Dashboard.",
      ml: "ഫീസ് അടച്ചാൽ ഉടൻ തന്നെ രക്ഷിതാവിന്റെ ആപ്പിലും ഡാഷ്ബോർഡിലും കണക്കുകൾ അപ്ഡേറ്റ് ആകും.",
    },
    notes: [
      {
        en: "Deleted/voided payments remain logged in Transactions for audit transparency.",
        ml: "ഒഴിവാക്കിയ പെയ്മെന്റുകൾ കണക്ക് പരിശോധനയ്ക്കായി Transactions-ൽ രേഖയായി തുടരും.",
      },
    ],
  },
  {
    id: "mgmt-notices",
    category: { en: "Communication", ml: "അറിയിപ്പുകൾ" },
    title: {
      en: "9. Creating & Publishing Notices",
      ml: "9. നോട്ടീസുകൾ തയ്യാറാക്കലും പ്രസിദ്ധീകരിക്കലും",
    },
    menuPath: { en: "Sidebar -> Notices", ml: "സൈഡ്ബാർ -> Notices" },
    purpose: {
      en: "Send announcements to Teachers, Parents, Alumni, or All Stakeholders with optional attachments and startup popup alerts.",
      ml: "അധ്യാപകർക്കോ രക്ഷിതാക്കൾക്കോ എല്ലാവർക്കുമോ അറിയിപ്പുകൾ അയക്കാനും ആപ്പ് തുറക്കുമ്പോൾ പോപ്പ്-അപ്പ് ആയി കാണിക്കാനും.",
    },
    access: {
      en: "Click Notices in the left Sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Notices ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: { en: "Create Notice", ml: "പുതിയ നോട്ടീസ് ഉണ്ടാക്കുക" },
        detail: {
          en: "Click Create Notice (or + button), fill Title, Description, Expiry Date, optional Pin Notice switch, and select Target Audience (All Stakeholders, Teachers, Parents, or Alumni).",
          ml: "പുതിയ നോട്ടീസ് ബട്ടൺ അമർത്തി തലക്കെട്ട്, വിവരണം, അവസാന തീയതി, ആർക്കൊക്കെയാണ് കാണേണ്ടത് എന്നിവ തിരഞ്ഞെടുക്കുക.",
        },
      },
      {
        title: { en: "Save as Draft or Publish", ml: "ഡ്രാഫ്റ്റ് അല്ലെങ്കിൽ പബ്ലിഷ് ചെയ്യുക" },
        detail: {
          en: "Set Status to PUBLISHED (or save as DRAFT to publish later) and submit.",
          ml: "ഉടൻ അയക്കാൻ Status 'PUBLISHED' ആക്കി സേവ് ചെയ്യുക.",
        },
      },
    ],
    expectedResult: {
      en: "Published notices immediately appear on Notice Boards, send in-app bell notifications, and pop up automatically when targeted users open the app.",
      ml: "പ്രസിദ്ധീകരിച്ച നോട്ടീസുകൾ ഡാഷ്ബോർഡിലും നോട്ടിഫിക്കേഷൻ ബെല്ലിലും ആപ്പ് തുറക്കുമ്പോഴുള്ള പോപ്പ്-അപ്പിലും കാണാം.",
    },
    notes: [
      {
        en: "Notices automatically stop showing in popups and notice boards after their Expiry Date passes.",
        ml: "അവസാന തീയതി കഴിഞ്ഞാൽ നോട്ടീസുകൾ തനിയെ അപ്രത്യക്ഷമാകും.",
      },
    ],
  },
  {
    id: "mgmt-calendar-timetable",
    category: { en: "Schedule & Events", ml: "കലണ്ടറും ടൈംടേബിളും" },
    title: {
      en: "10. Madrassa Calendar & Class Timetable",
      ml: "10. മദ്രസ കലണ്ടറും ക്ലാസ് ടൈംടേബിളും",
    },
    menuPath: { en: "Sidebar -> Calendar / Timetable", ml: "സൈഡ്ബാർ -> Calendar / Timetable" },
    purpose: {
      en: "Manage English & Hijri calendar holidays/events and build class timetables with JPG download.",
      ml: "ഇംഗ്ലീഷ്-ഹിജ്റ തീയതികളിലുള്ള അവധികളും പരിപാടികളും ചേർക്കാനും ക്ലാസ് ടൈംടേബിൾ ഉണ്ടാക്കി JPG ആയി ഡൗൺലോഡ് ചെയ്യാനും.",
    },
    access: {
      en: "Click Calendar or Timetable in the left Sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Calendar അല്ലെങ്കിൽ Timetable ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: { en: "Manage Calendar Events & Hijri Offset", ml: "കലണ്ടർ പരിപാടികളും ഹിജ്റ തീയതി ക്രമീകരണവും" },
        detail: {
          en: "On Calendar, browse months with Today / Next / Previous buttons. Click Add Event to create Madrassa Events, Islamic Days, Holidays, Exams, Celebrations, or Meetings. Adjust the Hijri moon-sighting offset if needed.",
          ml: "Calendar പേജിൽ Add Event ക്ലിക്ക് ചെയ്ത് പരിപാടികളും അവധികളും ചേർക്കാം. ചന്ദ്രക്കല അനുസരിച്ച് ഹിജ്റ തീയതിയിൽ മാറ്റമുണ്ടെങ്കിൽ Offset ഉപയോഗിച്ച് ശരിയാക്കാം.",
        },
      },
      {
        title: { en: "Build Timetable & Download JPG", ml: "ടൈംടേബിൾ ഉണ്ടാക്കലും JPG ഡൗൺലോഡും" },
        detail: {
          en: "On Timetable, pick a Class, click Add Period on any day (set Start/End time, Subject, Teacher), use Copy Day to duplicate schedules to other working days, and click Download JPG to export the full weekly chart.",
          ml: "Timetable പേജിൽ ക്ലാസ് തിരഞ്ഞെടുത്ത് ഓരോ ദിവസത്തെയും പീരിയഡുകൾ ചേർക്കുക. Copy Day വഴി മറ്റ് ദിവസങ്ങളിലേക്ക് പകർത്താം. Download JPG അമർത്തി ചിത്രം സേവ് ചെയ്യാം.",
        },
      },
    ],
    expectedResult: {
      en: "Parents, Teachers, and Principal see updated calendar highlights and Today's Timetable automatically.",
      ml: "രക്ഷിതാക്കൾക്കും അധ്യാപകർക്കും കലണ്ടറും ഇന്നത്തെ ടൈംടേബിളും ഡാഷ്ബോർഡിൽ കാണാൻ സാധിക്കും.",
    },
    notes: [
      {
        en: "Weekly holidays from Settings -> Attendance automatically appear as Holidays on the Calendar and rest days on Timetable.",
        ml: "സെറ്റിംഗിൽ കൊടുത്ത ആഴ്ചയിലെ അവധി ദിവസങ്ങൾ കലണ്ടറിലും ടൈംടേബിളിലും തനിയെ അവധിയായി കാണിക്കും.",
      },
    ],
  },
  {
    id: "mgmt-reports-alumni-leave",
    category: { en: "Reports, Alumni & Leave", ml: "റിപ്പോർട്ടുകൾ, അലുമ്നി, അവധി" },
    title: {
      en: "11. Reports (PDF/Excel), Alumni Pledges & Leave Approvals",
      ml: "11. റിപ്പോർട്ടുകൾ, പൂർവ്വ വിദ്യാർത്ഥി സംഭാവനകൾ, അവധി അനുമതി",
    },
    menuPath: { en: "Sidebar -> Reports / Alumni Directory / Leave", ml: "സൈഡ്ബാർ -> Reports / Alumni Directory / Leave" },
    purpose: {
      en: "Download official A4 PDF/Excel reports, approve alumni donations, and review staff leave requests.",
      ml: "ഹാജർ, ഫീസ്, പരീക്ഷ റിപ്പോർട്ടുകൾ PDF ആയി എടുക്കാനും പൂർവ്വ വിദ്യാർത്ഥികളുടെ സംഭാവനകൾ അംഗീകരിക്കാനും സ്റ്റാഫ് ലീവ് അപേക്ഷകൾ പരിശോധിക്കാനും.",
    },
    access: {
      en: "Open Reports, Alumni Directory, or Leave from the Sidebar.",
      ml: "മെനുവിൽ Reports, Alumni Directory, അല്ലെങ്കിൽ Leave തുറക്കുക.",
    },
    steps: [
      {
        title: { en: "Generate Reports (Attendance, Fees, Pending Fees, Exams, Lists)", ml: "റിപ്പോർട്ടുകൾ എടുക്കുക" },
        detail: {
          en: "In Reports, choose a tab (Attendance, Fees, Pending Fees, Exams, or Lists), select your filters, click Show Report / Show List, then click Download PDF or Excel / Export.",
          ml: "Reports പേജിൽ ആവശ്യമുള്ള ടാബ് തിരഞ്ഞെടുത്ത് Show Report അമർത്തുക. തുടർന്ന് Download PDF അല്ലെങ്കിൽ Excel ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: { en: "Alumni Directory & Donation Pledges", ml: "പൂർവ്വ വിദ്യാർത്ഥികളും സംഭാവനകളും" },
        detail: {
          en: "In Alumni Directory, configure Donation Settings (QR/description) and open the Donation Pledges tab to Approve or Reject submitted pledges. Approving automatically records the donation in Finance.",
          ml: "Alumni Directory-ൽ Donation Pledges ടാബ് തുറന്ന് പൂർവ്വ വിദ്യാർത്ഥികൾ അയച്ച സംഭാവനകൾ Approve അല്ലെങ്കിൽ Reject ചെയ്യാം.",
        },
      },
      {
        title: { en: "Approve or Reject Staff Leaves", ml: "സ്റ്റാഫ് അവധി അപേക്ഷകൾ പരിശോധിക്കുക" },
        detail: {
          en: "In Leave, review pending Staff Leave requests (approve or reject with a note) and view Student Leave records (read-only; teachers approve student leaves).",
          ml: "Leave പേജിൽ അധ്യാപകരുടെയും പ്രിൻസിപ്പലിന്റെയും അവധി അപേക്ഷകൾ പരിശോധിക്കാം.",
        },
      },
    ],
    expectedResult: {
      en: "Clean A4 PDFs download for records, approved donations update Finance totals, and staff receive leave status notifications.",
      ml: "റിപ്പോർട്ടുകൾ PDF ആയി ലഭിക്കും, അംഗീകരിച്ച സംഭാവനകൾ ഫൈനാൻസിൽ ചേരും, ലീവ് അനുമതി സ്റ്റാഫിന് നോട്ടിഫിക്കേഷനായി ലഭിക്കും.",
    },
    notes: [
      {
        en: "Management accounts review staff leaves and do not submit personal leave requests.",
        ml: "മാനേജ്മെന്റ് അക്കൗണ്ടുകൾ ലീവ് അപേക്ഷകൾ അംഗീകരിക്കാനുള്ളതാണ്; സ്വന്തം ലീവ് അപേക്ഷിക്കാൻ കഴിയില്ല.",
      },
    ],
  },
  {
    id: "mgmt-fest-management",
    category: { en: "Fest & Events", ml: "ഫെസ്റ്റും പരിപാടികളും" },
    title: {
      en: "12. Fest Management (Powered by Evento)",
      ml: "12. ഫെസ്റ്റ് മാനേജ്മെന്റ് (Evento വഴി കലോത്സവങ്ങൾ നടത്താം)",
    },
    menuPath: { en: "Sidebar -> Fest Management", ml: "സൈഡ്ബാർ -> Fest Management" },
    purpose: {
      en: "Manage madrassa arts, literary, and Musabaqah competitions using our integrated Evento fest suite.",
      ml: "മദ്രസയിലെ കലോത്സവങ്ങൾ, മുസാബഖ, മറ്റ് മത്സരങ്ങൾ എന്നിവ Evento പ്ലാറ്റ്ഫോം വഴി എളുപ്പത്തിൽ നടത്താൻ.",
    },
    access: {
      en: "Click Fest Management in the left Sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Fest Management ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: { en: "Explore Fest Features & Launch Evento Portal", ml: "Evento പോർട്ടൽ തുറക്കുക" },
        detail: {
          en: "Open Fest Management and click Open Evento Portal (https://evento-fest.web.app/) to access team setup, competition items, code letters, digital judging, and live points tables.",
          ml: "Fest Management പേജിലെ Open Evento Portal (https://evento-fest.web.app/) ക്ലിക്ക് ചെയ്ത് ടീമുകൾ, ഇനങ്ങൾ, ജഡ്ജിംഗ്, ലൈവ് പോയിന്റ് ടേബിൾ എന്നിവ ഉപയോഗിക്കാം.",
        },
      },
      {
        title: { en: "Contact Support for Activation", ml: "ആക്ടിവേഷനായി ബന്ധപ്പെടുക" },
        detail: {
          en: "Click Call Now or WhatsApp Us (99472 12784) on the Fest Management page to enable Evento for your upcoming madrassa fest.",
          ml: "നിങ്ങളുടെ മദ്രസയ്ക്കായി ഈ സേവനം തുടങ്ങാൻ പേജിലുള്ള Call Now അല്ലെങ്കിൽ WhatsApp (99472 12784) വഴി ബന്ധപ്പെടുക.",
        },
      },
    ],
    expectedResult: {
      en: "Your institution gets direct access to full arts fest automation alongside Hikma ERP.",
      ml: "മദ്രസയുടെ കലോത്സവങ്ങളും മത്സര ഫലങ്ങളും പേപ്പർ വർക്കില്ലാതെ വേഗത്തിൽ പൂർത്തിയാക്കാം.",
    },
    notes: [
      {
        en: "Contact 99472 12784 for quick institution setup and guided staff onboarding on Evento.",
        ml: "വേഗത്തിലുള്ള സെറ്റപ്പിനും സഹായത്തിനും 99472 12784 എന്ന നമ്പറിൽ വിളിക്കുകയോ വാട്സ്ആപ്പ് ചെയ്യുകയോ ചെയ്യാം.",
      },
    ],
  },
];
