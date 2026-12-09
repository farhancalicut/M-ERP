import { GuideItem } from "../types";

export const parentGuides: GuideItem[] = [
  {
    id: "par-first-login-wizard",
    category: { en: "Getting Started", ml: "ആരംഭം" },
    title: {
      en: "First-Time Login & Compulsory Profile Setup Wizard",
      ml: "ആദ്യ ലോഗിനും നിർബന്ധിത പ്രൊഫൈൽ വിസാർഡും",
    },
    menuPath: {
      en: "Login Page -> Dummy User ID -> 3-Step Onboarding Wizard -> Parent Dashboard",
      ml: "ലോഗിൻ പേജ് -> താൽക്കാലിക User ID -> 3-ഘട്ട വിവരശേഖരണം -> പേരന്റ് ഡാഷ്ബോർഡ്",
    },
    purpose: {
      en: "Sign in for the first time using the login card from your madrassa, complete required family & student details, and create your permanent Email & Password.",
      ml: "മദ്രസയിൽ നിന്ന് ലഭിച്ച ലോഗിൻ കാർഡ് ഉപയോഗിച്ച് ആദ്യമായി കയറാനും, കുടുംബ-വിദ്യാർത്ഥി വിവരങ്ങൾ പൂർത്തിയാക്കാനും, സ്ഥിരമായ ഇമെയിൽ ലോഗിൻ സജ്ജീകരിക്കാനും.",
    },
    access: {
      en: "Open the app login screen and sign in with the User ID and Temporary Password from your Parent Login Card.",
      ml: "ആപ്പിന്റെ ലോഗിൻ പേജിൽ മദ്രസ നൽകിയ കാർഡിലെ User ID-യും താൽക്കാലിക പാസ്‌വേഡും നൽകുക.",
    },
    steps: [
      {
        title: {
          en: "Sign in with Temporary Login Card",
          ml: "ലോഗിൻ കാർഡ് ഉപയോഗിച്ച് പ്രവേശിക്കുക",
        },
        detail: {
          en: "Enter the User ID (or email) and Temporary Password printed on the card provided by the madrassa, then click Sign In.",
          ml: "മദ്രസയിൽ നിന്ന് ലഭിച്ച പേപ്പർ/PDF കാർഡിലെ User ID-യും Password-ഉം നൽകി Sign In ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Step 1 & 2: Complete Parent & Student Information",
          ml: "ഘട്ടം 1 & 2: രക്ഷിതാവിന്റെയും കുട്ടിയുടെയും വിവരങ്ങൾ നൽകുക",
        },
        detail: {
          en: "Fill out Step 1 (Parent & Home Details such as address and guardian contact) and Step 2 (Student Information such as date of birth, admission details, and previous study info), then click Next.",
          ml: "ആദ്യ ഘട്ടത്തിൽ രക്ഷിതാവിന്റെയും വീടിന്റെയും വിലാസം/ഫോൺ വിവരങ്ങൾ നൽകുക. രണ്ടാം ഘട്ടത്തിൽ കുട്ടിയുടെ ജനനത്തീയതിയും മറ്റ് വിവരങ്ങളും പൂരിപ്പിച്ച് Next അമർത്തുക.",
        },
      },
      {
        title: {
          en: "Step 3: Create your Permanent Email & Password",
          ml: "ഘട്ടം 3: സ്ഥിരമായ ഇമെയിലും പാസ്‌വേഡും ഉണ്ടാക്കുക",
        },
        detail: {
          en: "Enter your working Email Address and choose a new Password (at least 6 characters). Click Finish Setup to save everything and unlock your permanent login.",
          ml: "നിങ്ങളുടെ സ്വന്തം ഇമെയിൽ വിലാസവും ഓർത്തിരിക്കാൻ എളുപ്പമുള്ള പുതിയ പാസ്‌വേഡും നൽകി Finish Setup ക്ലിക്ക് ചെയ്യുക.",
        },
      },
    ],
    expectedResult: {
      en: "Your child's profile is completely updated, your permanent Firebase login is created, and the full Parent Dashboard opens.",
      ml: "കുട്ടിയുടെ വിവരങ്ങൾ പൂർണ്ണമാവുകയും നിങ്ങളുടെ സ്ഥിരമായ ലോഗിൻ വഴി പേരന്റ് ഡാഷ്ബോർഡ് തുറക്കുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "The 3-step profile wizard is compulsory on first login—you must complete it before viewing attendance, fees, or results. Always use your new Email and Password for future logins.",
        ml: "ആദ്യ തവണ ഈ 3 ഘട്ടങ്ങൾ പൂർത്തിയാക്കിയാൽ മാത്രമേ മറ്റ് പേജുകൾ തുറക്കാൻ കഴിയൂ. ഇനി മുതൽ ലോഗിൻ ചെയ്യാൻ നിങ്ങൾ നൽകിയ പുതിയ ഇമെയിലും പാസ്‌വേഡും ഉപയോഗിക്കുക.",
      },
    ],
  },
  {
    id: "par-dashboard-child-switch",
    category: { en: "Dashboard & Overview", ml: "ഡാഷ്ബോർഡ്" },
    title: {
      en: "Use Parent Dashboard, Switch Children & Check Today's Timetable",
      ml: "ഡാഷ്ബോർഡ്, കുട്ടികളെ മാറ്റൽ, ഇന്നത്തെ ടൈംടേബിൾ",
    },
    menuPath: {
      en: "Sidebar -> Dashboard",
      ml: "സൈഡ്ബാർ -> Dashboard",
    },
    purpose: {
      en: "View your child's daily attendance, pending fees, homework count, latest result, routine status, and Today's Timetable in one place.",
      ml: "കുട്ടിയുടെ ഇന്നത്തെ ഹാജർ, ഫീസ് ബാക്കി, ഹോംവർക്ക്, പരീക്ഷാ ഫലം, ഇന്നത്തെ ടൈംടേബിൾ എന്നിവ ഒരു പേജിൽ തന്നെ കാണാൻ.",
    },
    access: {
      en: "Click Dashboard in the left sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Dashboard ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Switch between children (for multiple children)",
          ml: "ഒന്നിലധികം കുട്ടികൾ ഉണ്ടെങ്കിൽ പരസ്പരം മാറുക",
        },
        detail: {
          en: "If more than one child is linked to your account, tap the Switch button or student selector at the top of the dashboard to view each child's records.",
          ml: "ഒന്നിൽ കൂടുതൽ കുട്ടികൾ പഠിക്കുന്നുണ്ടെങ്കിൽ മുകളിലുള്ള Switch ബട്ടൺ വഴി ഓരോ കുട്ടിയുടെയും വിവരങ്ങൾ മാറിമാറി കാണാം.",
        },
      },
      {
        title: {
          en: "Check Today's Timetable Highlight",
          ml: "ഇന്നത്തെ ടൈംടേബിൾ പരിശോധിക്കുക",
        },
        detail: {
          en: "Look at the highlighted Today's Timetable card on the dashboard to prepare books and lessons before class starts.",
          ml: "ഡാഷ്ബോർഡിൽ പ്രത്യേകം കാണിച്ചിരിക്കുന്ന Today's Timetable വഴി ഇന്ന് പഠിപ്പിക്കുന്ന വിഷയങ്ങളും പുസ്തകങ്ങളും പരിശോധിക്കാം.",
        },
      },
      {
        title: {
          en: "Read popup Notices & Summary Cards",
          ml: "പ്രധാന നോട്ടീസുകളും കാർഡുകളും കാണുക",
        },
        detail: {
          en: "Active madrassa notices pop up automatically when you open the app. Tap any dashboard card (Attendance, Fees, Homework, Results, Daily Routine) to open full details.",
          ml: "ആപ്പ് തുറക്കുമ്പോൾ പ്രധാന നോട്ടീസുകൾ പോപ്പ്-അപ്പ് ആയി കാണാം. ഹാജർ, ഫീസ്, ഹോംവർക്ക്, ഫലം എന്നീ കാർഡുകളിൽ ക്ലിക്ക് ചെയ്താൽ വിശദമായ പേജിലേക്ക് പോകാം.",
        },
      },
    ],
    expectedResult: {
      en: "You get a complete daily snapshot for each child within seconds of opening the app.",
      ml: "ആപ്പ് തുറന്ന ഉടൻ തന്നെ കുട്ടിയുടെ അന്നത്തെ പ്രധാന വിവരങ്ങളെല്ലാം എളുപ്പത്തിൽ മനസ്സിലാക്കാം.",
    },
    notes: [
      {
        en: "Use the Bell icon in the top bar anytime to revisit unread notifications and alerts.",
        ml: "മുകളിലെ ബെൽ ഐക്കണിൽ (Bell icon) ക്ലിക്ക് ചെയ്താൽ പഴയ അറിയിപ്പുകളും കാണാം.",
      },
    ],
  },
  {
    id: "par-attendance-routine",
    category: { en: "Daily Tracking", ml: "ദൈനംദിന നിരീക്ഷണം" },
    title: {
      en: "Check Attendance & Submit Child's Daily Routine",
      ml: "ഹാജർ പരിശോധിക്കുകയും ഡെയ്ലി റൂട്ടീൻ രേഖപ്പെടുത്തുകയും ചെയ്യുക",
    },
    menuPath: {
      en: "Sidebar -> Attendance / Daily Routine",
      ml: "സൈഡ്ബാർ -> Attendance / Daily Routine",
    },
    purpose: {
      en: "Track monthly and daily attendance records, and mark your child's daily Islamic activities under Daily Routine.",
      ml: "കുട്ടിയുടെ മാസാന്ത ഹാജർ നില പരിശോധിക്കാനും, വീട്ടിലെ ദൈനംദിന ഇസ്ലാമിക ശീലങ്ങൾ (പ്രാർത്ഥന, ഖുർആൻ മുതലായവ) രേഖപ്പെടുത്താനും.",
    },
    access: {
      en: "Click Attendance or Daily Routine in the left sidebar.",
      ml: "സൈഡ്ബാറിലെ Attendance അല്ലെങ്കിൽ Daily Routine ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "View Monthly Attendance",
          ml: "മാസാന്ത ഹാജർ പരിശോധിക്കുക",
        },
        detail: {
          en: "Open Attendance to see Present, Absent, and Late status day by day along with your child's overall attendance percentage.",
          ml: "Attendance പേജിൽ ഓരോ ദിവസത്തെയും ഹാജരും മൊത്തം ഹാജർ ശതമാനവും വ്യക്തമായി കാണാം.",
        },
      },
      {
        title: {
          en: "Complete & Submit Daily Routine",
          ml: "ഡെയ്ലി റൂട്ടീൻ മാർക്ക് ചെയ്ത് സമർപ്പിക്കുക",
        },
        detail: {
          en: "Open Daily Routine, tick off each task your child completed today (e.g., Prayers, Quran practice), and click Submit Routine.",
          ml: "Daily Routine തുറന്ന് കുട്ടി ഇന്ന് ചെയ്ത കാര്യങ്ങൾ (നിസ്കാരം, ഖുർആൻ പാരായണം തുടങ്ങിയവ) ടിക്ക് ചെയ്ത് Submit Routine അമർത്തുക.",
        },
      },
    ],
    expectedResult: {
      en: "Your child's routine checklist is submitted for their teacher and principal to review, and attendance stays transparent.",
      ml: "കുട്ടിയുടെ ദൈനംദിന റൂട്ടീൻ റിപ്പോർട്ട് അധ്യാപകനും പ്രിൻസിപ്പലിനും കാണാൻ സാധിക്കും.",
    },
    notes: [
      {
        en: "If you have multiple children, switch to each child to submit their individual Daily Routine.",
        ml: "ഒന്നിൽ കൂടുതൽ കുട്ടികൾ ഉണ്ടെങ്കിൽ ഓരോ കുട്ടിക്കും പ്രത്യേകം Daily Routine സമർപ്പിക്കുക.",
      },
    ],
  },
  {
    id: "par-materials-homework-results",
    category: { en: "Studies & Results", ml: "പഠനവും പരീക്ഷാ ഫലവും" },
    title: {
      en: "Access Study Materials, Complete Homework & View Results",
      ml: "പഠന സാമഗ്രികൾ, ഹോംവർക്ക്, പരീക്ഷാ ഫലം എന്നിവ കാണുക",
    },
    menuPath: {
      en: "Sidebar -> Study Materials / Homework / Results",
      ml: "സൈഡ്ബാർ -> Study Materials / Homework / Results",
    },
    purpose: {
      en: "Download notes shared by teachers, view and submit homework assignments, and inspect published exam marksheets.",
      ml: "അധ്യാപകർ നൽകിയ നോട്ടുകൾ കാണാനും, ഹോംവർക്ക് പരിശോധിക്കാനും, പ്രസിദ്ധീകരിച്ച പരീക്ഷാ ഫലം ഡൗൺലോഡ് ചെയ്യാനും.",
    },
    access: {
      en: "Click Study Materials, Homework, or Results in the left sidebar.",
      ml: "സൈഡ്ബാറിലെ Study Materials, Homework അല്ലെങ്കിൽ Results ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Open Study Materials",
          ml: "പഠന സാമഗ്രികൾ (Study Materials) തുറക്കുക",
        },
        detail: {
          en: "Click Study Materials to see subject-wise lessons, PDF notes, or links uploaded for your child's class.",
          ml: "Study Materials പേജിൽ കുട്ടിയുടെ ക്ലാസിലേക്ക് അധ്യാപകർ നൽകിയ നോട്ടുകളും ഫയലുകളും തുറന്ന് വായിക്കുകയോ ഡൗൺലോഡ് ചെയ്യുകയോ ചെയ്യാം.",
        },
      },
      {
        title: {
          en: "View & Submit Homework",
          ml: "ഹോംവർക്ക് കാണുക & സമർപ്പിക്കുക",
        },
        detail: {
          en: "Open Homework to see pending assignments and due dates. Follow the submission instructions to mark or upload completed work.",
          ml: "Homework പേജിൽ നൽകിയ ഹോംവർക്കുകളും അവസാന തീയതിയും കാണാം. പൂർത്തിയാക്കിയ വിവരങ്ങൾ അവിടെ സമർപ്പിക്കാം.",
        },
      },
      {
        title: {
          en: "Check Published Exam Results",
          ml: "പരീക്ഷാ ഫലം പരിശോധിക്കുക",
        },
        detail: {
          en: "Open Results and select any published exam to view subject marks, total score, grade, and pass status.",
          ml: "Results പേജിൽ പ്രസിദ്ധീകരിച്ച പരീക്ഷ തിരഞ്ഞെടുത്താൽ ഓരോ വിഷയത്തിലെയും മാർക്ക്, ഗ്രേഡ്, വിജയ നില എന്നിവ കാണാം.",
        },
      },
    ],
    expectedResult: {
      en: "You can help your child keep up with homework and review official marksheets right on your phone.",
      ml: "കുട്ടിയുടെ പഠന പുരോഗതിയും പരീക്ഷാ മാർക്ക് ലിസ്റ്റും ഫോണിൽ തന്നെ കൃത്യമായി പരിശോധിക്കാം.",
    },
    notes: [
      {
        en: "An exam result becomes visible only after the Principal clicks Publish for that class.",
        ml: "പ്രിൻസിപ്പൽ ഫലം Publish ചെയ്തതിന് ശേഷം മാത്രമേ പരീക്ഷാ ഫലം ഈ പേജിൽ കാണാൻ സാധിക്കൂ.",
      },
    ],
  },
  {
    id: "par-fees-receipts",
    category: { en: "Fees & Payments", ml: "ഫീസും രസീതുകളും" },
    title: {
      en: "View Fee Dues & Download Payment Receipts",
      ml: "ഫീസ് കുടിശ്ശിക കാണുക & പേയ്മെന്റ് രസീത് ഡൗൺലോഡ് ചെയ്യുക",
    },
    menuPath: {
      en: "Sidebar -> Fees",
      ml: "സൈഡ്ബാർ -> Fees",
    },
    purpose: {
      en: "Check monthly and one-time fee dues, inspect payment history, and download or view payment receipts.",
      ml: "മാസാന്ത ഫീസും മറ്റ് ഫീസുകളും അടയ്ക്കാനുള്ള ബാക്കി എത്രയാണെന്നും, അടച്ച ഫീസുകളുടെ രസീതും കാണാൻ.",
    },
    access: {
      en: "Click Fees in the left sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Fees ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Check Pending & Paid Summary",
          ml: "അടയ്ക്കാനുള്ള ഫീസും അടച്ച വിവരവും കാണുക",
        },
        detail: {
          en: "Open Fees to view total billed, paid amount, and any pending installments for your child.",
          ml: "Fees പേജ് തുറന്നാൽ ആകെ ഫീസ്, അടച്ച തുക, ബാക്കിയുള്ള മാസങ്ങൾ എന്നിവ വ്യക്തമായി കാണാം.",
        },
      },
      {
        title: {
          en: "Open or Download Payment Receipt",
          ml: "പേയ്മെന്റ് രസീത് തുറക്കുക / ഡൗൺലോഡ് ചെയ്യുക",
        },
        detail: {
          en: "Click View Receipt beside any completed fee payment to open the receipt popup and save or print a copy for your records.",
          ml: "അടച്ച ഫീസിന് നേരെയുള്ള View Receipt ക്ലിക്ക് ചെയ്താൽ ഔദ്യോഗിക രസീത് കാണാനും സേവ് ചെയ്യാനും സാധിക്കും.",
        },
      },
    ],
    expectedResult: {
      en: "Full fee transparency with instant digital receipts for every payment recorded by the madrassa.",
      ml: "മദ്രസയിൽ അടച്ച എല്ലാ ഫീസുകളുടെയും വിവരങ്ങളും രസീതുകളും എപ്പോൾ വേണമെങ്കിലും കാണാം.",
    },
    notes: [
      {
        en: "Contact your teacher or madrassa office if a recent offline cash payment has not yet appeared in your Fees history.",
        ml: "പണം നേരിട്ട് അടച്ചതിന് ശേഷം രസീത് കാണുന്നില്ലെങ്കിൽ ക്ലാസ് ടീച്ചറുമായോ ഓഫീസുമായോ ബന്ധപ്പെടുക.",
      },
    ],
  },
  {
    id: "par-calendar-timetable-leave",
    category: { en: "Calendar & Leave", ml: "കലണ്ടർ, ടൈംടേബിൾ, അവധി" },
    title: {
      en: "View Calendar, Download Timetable & Request Student Leave",
      ml: "കലണ്ടർ കാണുക, ടൈംടേബിൾ ഡൗൺലോഡ് ചെയ്യുക, അവധിക്ക് അപേക്ഷിക്കുക",
    },
    menuPath: {
      en: "Sidebar -> Calendar / Timetable / Leave",
      ml: "സൈഡ്ബാർ -> Calendar / Timetable / Leave",
    },
    purpose: {
      en: "Follow Gregorian & Hijri dates and madrassa holidays, view or download the weekly class timetable, and apply for child leave online.",
      ml: "മദ്രസ കലണ്ടറിലെ അവധികളും ഹിജ്‌രി തീയതികളും കാണാനും, ക്ലാസ് ടൈംടേബിൾ ഡൗൺലോഡ് ചെയ്യാനും, കുട്ടിക്ക് അവധിക്ക് അപേക്ഷിക്കാനും.",
    },
    access: {
      en: "Click Calendar, Timetable, or Leave in the left sidebar.",
      ml: "സൈഡ്ബാറിൽ Calendar, Timetable അല്ലെങ്കിൽ Leave ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Check Madrassa Calendar (Gregorian & Hijri)",
          ml: "മദ്രസ കലണ്ടർ (ഇംഗ്ലീഷ് & ഹിജ്‌രി) പരിശോധിക്കുക",
        },
        detail: {
          en: "Open Calendar to see both Gregorian and Hijri dates, weekly holidays, exam dates, and special events. Tap any highlighted day to read event details.",
          ml: "Calendar തുറന്നാൽ ഇംഗ്ലീഷ് തീയതിയും ഹിജ്‌രി തീയതിയും അവധി ദിവസങ്ങളും വിശേഷ ദിവസങ്ങളും കാണാം. തീയതിയിൽ തൊട്ടാൽ കൂടുതൽ വിവരങ്ങൾ തെളിയും.",
        },
      },
      {
        title: {
          en: "View Timetable & Download as JPG",
          ml: "ടൈംടേബിൾ കാണുക & JPG ആയി ഡൗൺലോഡ് ചെയ്യുക",
        },
        detail: {
          en: "Open Timetable to view the full weekly period schedule for your child's class. Click Download JPG to save the timetable image onto your phone.",
          ml: "Timetable പേജിൽ കുട്ടിയുടെ ക്ലാസിലെ ആഴ്ചയിലെ മുഴുവൻ ടൈംടേബിളും കാണാം. Download JPG അമർത്തിയാൽ അത് ഫോണിലേക്ക് ചിത്രമായി സേവ് ആകും.",
        },
      },
      {
        title: {
          en: "Apply for Student Leave",
          ml: "കുട്ടിക്ക് അവധിക്ക് അപേക്ഷിക്കുക (Leave)",
        },
        detail: {
          en: "Open Leave, select your child, click Request Leave, choose the From Date, To Date, and Reason, and submit. You can check Pending, Approved, or Rejected status on the same page.",
          ml: "Leave പേജിൽ കുട്ടിയെ തിരഞ്ഞെടുത്ത് Request Leave ക്ലിക്ക് ചെയ്യുക. അവധി വേണ്ട തീയതിയും കാരണവും നൽകി സമർപ്പിക്കുക. അപേക്ഷയുടെ നില (Approved/Pending) അവിടെ തന്നെ കാണാം.",
        },
      },
    ],
    expectedResult: {
      en: "You stay informed on all holidays and timetables, and leave requests go directly to the class teacher with real-time approval status.",
      ml: "അവധികളും ടൈംടേബിളും കൃത്യമായി അറിയാനും, ക്ലാസ് ടീച്ചർക്ക് നേരിട്ട് അവധി അപേക്ഷ അയക്കാനും സാധിക്കും.",
    },
    notes: [
      {
        en: "Parents have view-only access to the Calendar and Timetable; submit leave requests before or on the day of absence.",
        ml: "രക്ഷിതാക്കൾക്ക് കലണ്ടറും ടൈംടേബിളും കാണാനും ഡൗൺലോഡ് ചെയ്യാനും മാത്രമേ അനുമതിയുള്ളൂ. അവധി അപേക്ഷകൾ അവധി ദിവസമോ അതിന് മുമ്പോ അയക്കുക.",
      },
    ],
  },
];
