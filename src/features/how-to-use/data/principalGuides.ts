import { GuideItem } from "../types";

export const principalGuides: GuideItem[] = [
  {
    id: "prin-dashboard-login",
    category: { en: "Getting Started", ml: "ആരംഭം" },
    title: {
      en: "First-Time Login & Principal Dashboard",
      ml: "ആദ്യ ലോഗിനും പ്രിൻസിപ്പൽ ഡാഷ്ബോർഡും",
    },
    menuPath: {
      en: "Login Page -> Set Password -> Principal Dashboard",
      ml: "ലോഗിൻ പേജ് -> പാസ്‌വേഡ് സെറ്റ് ചെയ്യുക -> പ്രിൻസിപ്പൽ ഡാഷ്ബോർഡ്",
    },
    purpose: {
      en: "Understand how a Principal activates their account for the first time and monitors daily madrassa academics from the Dashboard.",
      ml: "പ്രിൻസിപ്പൽ ആദ്യമായി അക്കൗണ്ട് ആക്ടിവേറ്റ് ചെയ്യുന്നതും ഡാഷ്ബോർഡിലൂടെ ദൈനംദിന പഠന കാര്യങ്ങൾ പരിശോധിക്കുന്നതും എങ്ങനെയെന്ന് മനസ്സിലാക്കാൻ.",
    },
    access: {
      en: "Open the application login page or click Dashboard from the left sidebar.",
      ml: "ലോഗിൻ പേജ് തുറക്കുക അല്ലെങ്കിൽ ഇടതുവശത്തെ മെനുവിൽ Dashboard ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Sign in for the first time",
          ml: "ആദ്യമായി ലോഗിൻ ചെയ്യുക",
        },
        detail: {
          en: "Enter the User ID and Temporary Password provided by Management, then click Sign In. When prompted, enter your Email Address and create a new permanent Password.",
          ml: "മാനേജ്‌മെന്റ് നൽകിയ User ID-യും Temporary Password-ഉം നൽകി Sign In ക്ലിക്ക് ചെയ്യുക. തുടർന്ന് കാണുന്ന സ്ക്രീനിൽ നിങ്ങളുടെ ഇമെയിലും പുതിയ പാസ്‌വേഡും നൽകി അക്കൗണ്ട് ആക്ടിവേറ്റ് ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Review active Notices and pending actions",
          ml: "നോട്ടീസുകളും പ്രധാന അറിയിപ്പുകളും പരിശോധിക്കുക",
        },
        detail: {
          en: "Any active notice or pending action (such as leave approvals) automatically pops up when opening the dashboard so you do not miss urgent updates.",
          ml: "അടിയന്തര നോട്ടീസുകളോ അംഗീകരിക്കാനുള്ള അവധി അപേക്ഷകളോ ഉണ്ടെങ്കിൽ ഡാഷ്ബോർഡ് തുറക്കുമ്പോൾ തന്നെ പോപ്പ്-അപ്പ് ബോക്സായി തെളിയും.",
        },
      },
      {
        title: {
          en: "Monitor stats and Academic Management Hub",
          ml: "സ്ഥിതിവിവരക്കണക്കുകളും അക്കാദമിക് ഹബ്ബും ഉപയോഗിക്കുക",
        },
        detail: {
          en: "Check summary cards (Students, Attendance, Pending Leaves), review the Pending Leaves Widget, and use quick links in the Academic Management Hub to jump directly to Homework, Materials, Examinations, Attendance, or Promotion.",
          ml: "ഡാഷ്ബോർഡിലെ സ്റ്റാറ്റസ് കാർഡുകൾ, Pending Leaves വിഡ്ജറ്റ്, Active Classes Overview എന്നിവ പരിശോധിക്കുക. Academic Management Hub വഴി Homework, Materials, Examinations, Attendance, Promotion എന്നിവിടങ്ങളിലേക്ക് വേഗത്തിൽ പോകാം.",
        },
      },
    ],
    expectedResult: {
      en: "Your permanent login is activated and you have a single-screen overview of classes, pending leaves, notices, and academic shortcuts.",
      ml: "നിങ്ങളുടെ സ്ഥിരമായ ലോഗിൻ തയ്യാറാകുകയും ക്ലാസുകൾ, അവധി അപേക്ഷകൾ, നോട്ടീസുകൾ എന്നിവ ഒരു സ്ക്രീനിൽ തന്നെ കാണുകയും ചെയ്യാം.",
    },
    notes: [
      {
        en: "Click your name at the bottom of the sidebar and select My Profile to update your own profile information anytime.",
        ml: "നിങ്ങളുടെ പ്രൊഫൈൽ വിവരങ്ങൾ മാറ്റാൻ സൈഡ്ബാറിന്റെ താഴെയുള്ള പേരിൽ ക്ലിക്ക് ചെയ്ത് My Profile തുറക്കാം.",
      },
    ],
  },
  {
    id: "prin-academic-settings",
    category: { en: "Academic Setup", ml: "അക്കാദമിക് ക്രമീകരണങ്ങൾ" },
    title: {
      en: "Configure Academic Years, Classes, Subjects & Grades",
      ml: "അധ്യയന വർഷം, ക്ലാസുകൾ, വിഷയങ്ങൾ, ഗ്രേഡുകൾ എന്നിവ ക്രമീകരിക്കുക",
    },
    menuPath: {
      en: "Sidebar -> Settings -> Academic / Class Config / Subject Config / Grades / Attendance / Promotion",
      ml: "സൈഡ്ബാർ -> Settings -> Academic / Class Config / Subject Config / Grades / Attendance / Promotion",
    },
    purpose: {
      en: "Set up academic years, class divisions, class teachers, subjects, grading scales, attendance edit rules, and promotion rules.",
      ml: "അധ്യയന വർഷം, ക്ലാസുകൾ, ക്ലാസ് ടീച്ചർമാർ, വിഷയങ്ങൾ, ഗ്രേഡിംഗ് രീതി, ഹാജർ നിയമങ്ങൾ, പ്രൊമോഷൻ നിയമങ്ങൾ എന്നിവ ക്രമീകരിക്കാൻ.",
    },
    access: {
      en: "Click Settings in the left sidebar to access the 6 academic configuration tabs available to Principals.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Settings ക്ലിക്ക് ചെയ്ത് പ്രിൻസിപ്പലിന് ലഭ്യമായ 6 ടാബുകൾ ഉപയോഗിക്കുക.",
    },
    steps: [
      {
        title: {
          en: "Set Active Academic Year",
          ml: "സജീവമായ അധ്യയന വർഷം തിരഞ്ഞെടുക്കുക",
        },
        detail: {
          en: "Open the Academic tab to add an academic year or set the active academic year used across attendance, exams, and promotions.",
          ml: "Academic ടാബ് തുറന്ന് പുതിയ അധ്യയന വർഷം ചേർക്കുകയോ നിലവിൽ നടക്കുന്ന വർഷം Active ആയി സെറ്റ് ചെയ്യുകയോ ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Configure Classes & Subjects",
          ml: "ക്ലാസുകളും വിഷയങ്ങളും ചേർക്കുക",
        },
        detail: {
          en: "Under Class Config, add or edit classes and assign a Class Teacher. Under Subject Config, create subjects (e.g., Quran, Fiqh, Arabic) and link them to each class.",
          ml: "Class Config ടാബിൽ ക്ലാസുകൾ ചേർക്കുകയും ക്ലാസ് ടീച്ചർമാരെ നിശ്ചയിക്കുകയും ചെയ്യുക. Subject Config-ൽ വിഷയങ്ങൾ ചേർത്ത് ഓരോ ക്ലാസിനും നൽകുക.",
        },
      },
      {
        title: {
          en: "Set Grades, Attendance & Promotion settings",
          ml: "ഗ്രേഡുകൾ, ഹാജർ, പ്രൊമോഷൻ ക്രമീകരണങ്ങൾ നൽകുക",
        },
        detail: {
          en: "Configure mark-to-grade bands in Grades, set allowed past attendance edit days and weekly holidays in Attendance, and set pass criteria in Promotion.",
          ml: "Grades ടാബിൽ മാർക്കിനനുസരിച്ചുള്ള ഗ്രേഡുകൾ നിശ്ചയിക്കുക. Attendance ടാബിൽ പഴയ ഹാജർ എഡിറ്റ് ചെയ്യാവുന്ന ദിവസങ്ങളും അവധി ദിവസവും, Promotion ടാബിൽ വിജയ മാനദണ്ഡവും ക്രമീകരിക്കുക.",
        },
      },
    ],
    expectedResult: {
      en: "Teachers, exams, calendar holidays, and report cards automatically use the academic rules you configured.",
      ml: "നിങ്ങൾ നൽകിയ ക്രമീകരണങ്ങൾ അനുസരിച്ച് അധ്യാപകരുടെ ഹാജർ, പരീക്ഷ, കലണ്ടർ അവധികൾ, പ്രോഗ്രസ് കാർഡ് എന്നിവ പ്രവർത്തിക്കും.",
    },
    notes: [
      {
        en: "General Institution Info, Fee Management, and Subscription settings can only be changed by Management.",
        ml: "സ്ഥാപനത്തിന്റെ പൊതുവിവരങ്ങൾ, ഫീസ് നിരക്കുകൾ, സബ്സ്ക്രിപ്ഷൻ എന്നിവ മാനേജ്‌മെന്റിന് മാത്രമേ മാറ്റാൻ സാധിക്കൂ.",
      },
    ],
  },
  {
    id: "prin-students-parents",
    category: { en: "Students & Parents", ml: "വിദ്യാർത്ഥികളും രക്ഷിതാക്കളും" },
    title: {
      en: "View & Manage Students and Parents",
      ml: "വിദ്യാർത്ഥികളെയും രക്ഷിതാക്കളെയും പരിശോധിക്കുക",
    },
    menuPath: {
      en: "Sidebar -> Students / Parents",
      ml: "സൈഡ്ബാർ -> Students / Parents",
    },
    purpose: {
      en: "View student profiles, class assignments, admission records, and parent contact details, or add students via admission/quick-add.",
      ml: "വിദ്യാർത്ഥികളുടെ വിവരങ്ങൾ, ക്ലാസുകൾ, രക്ഷിതാക്കളുടെ ഫോൺ നമ്പറുകൾ എന്നിവ കാണാനും പുതിയ അഡ്മിഷൻ നടത്താനും.",
    },
    access: {
      en: "Click Students or Parents from the left sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Students അല്ലെങ്കിൽ Parents ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Search or filter students by class",
          ml: "ക്ലാസ് അടിസ്ഥാനത്തിൽ വിദ്യാർത്ഥികളെ തിരയുക",
        },
        detail: {
          en: "Open Students and use the search box or class filter to locate any student. Click a student row to open their full details.",
          ml: "Students പേജിൽ പേര് അല്ലെങ്കിൽ ക്ലാസ് ഉപയോഗിച്ച് വിദ്യാർത്ഥിയെ കണ്ടെത്തുക. പൂർണ്ണ വിവരങ്ങൾ കാണാൻ വിദ്യാർത്ഥിയുടെ പേരിൽ ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Add students or share Parent Login Cards",
          ml: "പുതിയ വിദ്യാർത്ഥികളെ ചേർക്കുകയും ലോഗിൻ കാർഡ് നൽകുകയും ചെയ്യുക",
        },
        detail: {
          en: "Use New Admission for complete registration, or Quick Add / Import to onboard batches using basic Name, Mobile Number, and Class and download Parent Login Cards PDF.",
          ml: "പൂർണ്ണമായ അഡ്മിഷനായി New Admission ഉപയോഗിക്കുക. വേഗത്തിൽ ചേർക്കാൻ Quick Add / Import വഴി പേര്, ഫോൺ നമ്പർ, ക്ലാസ് എന്നിവ നൽകി Parent Login Cards PDF ഡൗൺലോഡ് ചെയ്യാം.",
        },
      },
      {
        title: {
          en: "Review Parents directory",
          ml: "Parents വിഭാഗം പരിശോധിക്കുക",
        },
        detail: {
          en: "Open Parents to verify parent names, contact numbers, linked children, and onboarding completion status.",
          ml: "Parents പേജ് തുറന്ന് രക്ഷിതാക്കളുടെ പേര്, ഫോൺ നമ്പർ, കുട്ടികളുടെ വിവരങ്ങൾ, പ്രൊഫൈൽ പൂർത്തീകരണ നില എന്നിവ കാണാം.",
        },
      },
    ],
    expectedResult: {
      en: "Student rosters stay organized by class and linked accurately to parent accounts.",
      ml: "വിദ്യാർത്ഥികളുടെയും രക്ഷിതാക്കളുടെയും വിവരങ്ങൾ കൃത്യമായി ക്ലാസ് തിരിച്ച് ക്രമീകരിക്കപ്പെടുന്നു.",
    },
    notes: [
      {
        en: "Only Management can permanently remove staff or change financial fee structure settings.",
        ml: "സ്റ്റാഫുകളെ നീക്കം ചെയ്യാനും ഫീസ് നിരക്കുകൾ മാറ്റാനും മാനേജ്‌മെന്റിന് മാത്രമേ അനുമതിയുള്ളൂ.",
      },
    ],
  },
  {
    id: "prin-attendance",
    category: { en: "Daily Operations", ml: "ദൈനംദിന പ്രവർത്തനങ്ങൾ" },
    title: {
      en: "Monitor, Edit, Lock & Review Attendance",
      ml: "ഹാജർ പരിശോധിക്കുക, എഡിറ്റ് ചെയ്യുക, ലോക്ക് ചെയ്യുക",
    },
    menuPath: {
      en: "Sidebar -> Attendance -> Class Card / Attendance Reports",
      ml: "സൈഡ്ബാർ -> Attendance -> ക്ലാസ് കാർഡ് / Attendance Reports",
    },
    purpose: {
      en: "Supervise daily class attendance across all classes, take attendance when needed, lock submitted registers, and view detailed reports.",
      ml: "എല്ലാ ക്ലാസുകളിലെയും ഹാജർ നില പരിശോധിക്കാനും, ആവശ്യമെങ്കിൽ ഹാജർ രേഖപ്പെടുത്താനും, ലോക്ക് ചെയ്യാനും, റിപ്പോർട്ട് കാണാനും.",
    },
    access: {
      en: "Click Attendance in the sidebar (or from the Academic Management Hub on the dashboard).",
      ml: "സൈഡ്ബാറിലെ Attendance ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Check daily class attendance status",
          ml: "ദൈനംദിന ക്ലാസ് ഹാജർ നില കാണുക",
        },
        detail: {
          en: "Pick a date at the top of the Attendance page. Each class card shows Not Taken, Draft, Submitted, or Locked along with present/absent counts.",
          ml: "Attendance പേജിന്റെ മുകളിൽ തീയതി തിരഞ്ഞെടുക്കുക. ഓരോ ക്ലാസിനും Not Taken, Draft, Submitted അല്ലെങ്കിൽ Locked എന്ന സ്റ്റാറ്റസ് കാണാം.",
        },
      },
      {
        title: {
          en: "Open a class register or Lock Attendance",
          ml: "ക്ലാസ് രജിസ്റ്റർ തുറക്കുക അല്ലെങ്കിൽ ലോക്ക് ചെയ്യുക",
        },
        detail: {
          en: "Click any class card to mark Present, Absent, or Late, or click Lock to prevent further changes once verified. You can also use Mark All Present for quick entry.",
          ml: "ഏതെങ്കിലും ക്ലാസ് കാർഡിൽ ക്ലിക്ക് ചെയ്ത് Present, Absent, Late എന്നിവ രേഖപ്പെടുത്താം. പരിശോധനയ്ക്ക് ശേഷം മാറ്റങ്ങൾ തടയാൻ Lock ഉപയോഗിക്കാം.",
        },
      },
      {
        title: {
          en: "Open Attendance Reports",
          ml: "ഹാജർ റിപ്പോർട്ടുകൾ തുറക്കുക",
        },
        detail: {
          en: "Click Attendance Reports at the top right to analyze class-wise and student-wise attendance percentages over any date range.",
          ml: "മുകളിൽ വലതുവശത്തുള്ള Attendance Reports ക്ലിക്ക് ചെയ്ത് ക്ലാസ്-വിദ്യാർത്ഥി അടിസ്ഥാനത്തിലുള്ള ഹാജർ ശതമാനം പരിശോധിക്കുക.",
        },
      },
    ],
    expectedResult: {
      en: "Daily attendance for the whole madrassa is verified, locked when finalized, and available in reports.",
      ml: "മദ്രസയിലെ മുഴുവൻ ക്ലാസുകളുടെയും ഹാജർ കൃത്യമായി രേഖപ്പെടുത്തി ഉറപ്പുവരുത്തപ്പെടുന്നു.",
    },
    notes: [
      {
        en: "Teachers can only edit attendance for their assigned classes within the past-edit days limit set in Settings -> Attendance.",
        ml: "അധ്യാപകർക്ക് അവരുടെ സ്വന്തം ക്ലാസുകളിലെ ഹാജർ Settings-ൽ അനുവദിച്ച ദിവസങ്ങൾക്കുള്ളിൽ മാത്രമേ മാറ്റാൻ സാധിക്കൂ.",
      },
    ],
  },
  {
    id: "prin-routines-homework-materials",
    category: { en: "Academic Activities", ml: "പഠന പ്രവർത്തനങ്ങൾ" },
    title: {
      en: "Manage Daily Routines, Study Materials & Homework",
      ml: "ദൈനംദിന റൂട്ടീൻ, പഠന സാമഗ്രികൾ, ഹോംവർക്ക് എന്നിവ കൈകാര്യം ചെയ്യുക",
    },
    menuPath: {
      en: "Sidebar -> Routines / Dashboard Hub -> Study Materials & Homework",
      ml: "സൈഡ്ബാർ -> Routines / ഡാഷ്ബോർഡ് ഹബ് -> Study Materials & Homework",
    },
    purpose: {
      en: "Create daily Islamic routine templates for students, monitor class routine completion, upload study materials, and review homework.",
      ml: "കുട്ടികൾക്കുള്ള ദൈനംദിന ഇസ്ലാമിക റൂട്ടീൻ ടെംപ്ലേറ്റുകൾ തയ്യാറാക്കാനും, പഠന സാമഗ്രികളും ഹോംവർക്കുകളും നൽകാനും.",
    },
    access: {
      en: "Click Routines in the sidebar for templates/progress, and use the Academic Management Hub (or `/study-materials` and `/homework`) for learning content.",
      ml: "റൂട്ടീനുകൾക്കായി സൈഡ്ബാറിൽ Routines ക്ലിക്ക് ചെയ്യുക. പഠന സാമഗ്രികൾക്കും ഹോംവർക്കിനുമായി ഡാഷ്ബോർഡിലെ Academic Management Hub ഉപയോഗിക്കുക.",
    },
    steps: [
      {
        title: {
          en: "Create Daily Routine Templates",
          ml: "ഡെയ്ലി റൂട്ടീൻ ടെംപ്ലേറ്റുകൾ നിർമ്മിക്കുക",
        },
        detail: {
          en: "Open Routines -> Routine Templates. Add daily tasks (such as Five-Time Prayers, Quran Recitation, Adhkar) and assign them to classes so parents can mark them daily. Switch to Class Progress to view completion across classes.",
          ml: "Routines -> Routine Templates തുറന്ന് ദൈനംദിന ശീലങ്ങൾ (നിസ്കാരം, ഖുർആൻ പാരായണം, ദിക്ർ മുതലായവ) ക്ലാസുകൾക്ക് നൽകുക. Class Progress ടാബിൽ കുട്ടികളുടെ പുരോഗതി കാണാം.",
        },
      },
      {
        title: {
          en: "Publish Study Materials",
          ml: "പഠന സാമഗ്രികൾ (Study Materials) നൽകുക",
        },
        detail: {
          en: "Open Study Materials from the Academic Management Hub, select Class and Subject, enter title/description, attach files or links, and save.",
          ml: "Study Materials തുറന്ന് ക്ലാസും വിഷയവും തിരഞ്ഞെടുത്ത് നോട്ടുകൾ, ഫയലുകൾ അല്ലെങ്കിൽ ലിങ്കുകൾ അപ്‌ലോഡ് ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Assign and review Homework",
          ml: "ഹോംവർക്ക് നൽകുകയും പരിശോധിക്കുകയും ചെയ്യുക",
        },
        detail: {
          en: "Open Homework to create new class assignments with a due date and review submissions from students.",
          ml: "Homework പേജിൽ തീയതി നിശ്ചയിച്ച് പുതിയ ഹോംവർക്കുകൾ നൽകുകയും വിദ്യാർത്ഥികളുടെ സമർപ്പണങ്ങൾ പരിശോധിക്കുകയും ചെയ്യുക.",
        },
      },
    ],
    expectedResult: {
      en: "Routine tasks, materials, and homework immediately appear inside Teacher and Parent dashboards for the selected classes.",
      ml: "നൽകിയ റൂട്ടീനുകൾ, പഠന സാമഗ്രികൾ, ഹോംവർക്കുകൾ എന്നിവ അധ്യാപകരുടെയും രക്ഷിതാക്കളുടെയും പേജിൽ ഉടൻ ലഭ്യമാകും.",
    },
    notes: [
      {
        en: "Only the Principal can create or edit Routine Templates; Teachers have view access to Class Progress.",
        ml: "Routine Templates നിർമ്മിക്കാനും മാറ്റാനും പ്രിൻസിപ്പലിന് മാത്രമേ അനുമതിയുള്ളൂ; അധ്യാപകർക്ക് Class Progress മാത്രമേ കാണാൻ കഴിയൂ.",
      },
    ],
  },
  {
    id: "prin-exams-marks-results-promotion",
    category: { en: "Exams & Promotions", ml: "പരീക്ഷകളും ക്ലാസ് പ്രൊമോഷനും" },
    title: {
      en: "Manage Exams, Marks, Published Results & Student Promotions",
      ml: "പരീക്ഷകൾ, മാർക്കുകൾ, ഫലപ്രഖ്യാപനം, ക്ലാസ് കയറ്റം",
    },
    menuPath: {
      en: "Sidebar -> Exams / Marks / Results / Promotions",
      ml: "സൈഡ്ബാർ -> Exams / Marks / Results / Promotions",
    },
    purpose: {
      en: "Schedule exams, supervise teacher mark entry, generate and publish official exam results to parents, and promote students at year-end.",
      ml: "പരീക്ഷകൾ പ്രഖ്യാപിക്കുക, മാർക്കുകൾ പരിശോധിക്കുക, ഫലങ്ങൾ പ്രസിദ്ധീകരിക്കുക, വർഷാവസാനം കുട്ടികൾക്ക് ക്ലാസ് കയറ്റം നൽകുക.",
    },
    access: {
      en: "Click Exams, Marks, Results, or Promotions in the left sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Exams, Marks, Results അല്ലെങ്കിൽ Promotions ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Create an Examination",
          ml: "പരീക്ഷ സൃഷ്ടിക്കുക (Exams)",
        },
        detail: {
          en: "Go to Exams, click Create Exam, choose the Academic Year, exam title, exam type (e.g., Term / Final), classes, subjects, max marks, and pass marks, and set status to ACTIVE when ready for mark entry.",
          ml: "Exams പേജിൽ Create Exam ക്ലിക്ക് ചെയ്ത് പേര്, വർഷം, ക്ലാസുകൾ, വിഷയങ്ങൾ, പരമാവധി/പാസ് മാർക്കുകൾ എന്നിവ നൽകുക. മാർക്ക് ചേർക്കാൻ തയ്യാറാകുമ്പോൾ സ്റ്റാറ്റസ് ACTIVE ആക്കുക.",
        },
      },
      {
        title: {
          en: "Verify or enter Marks",
          ml: "മാർക്കുകൾ പരിശോധിക്കുക / ചേർക്കുക (Marks)",
        },
        detail: {
          en: "Open Marks, pick the Exam, Class, and Subject, inspect teacher entries or fill marks directly, and save.",
          ml: "Marks പേജിൽ പരീക്ഷ, ക്ലാസ്, വിഷയം എന്നിവ തിരഞ്ഞെടുത്ത് അധ്യാപകർ ചേർത്ത മാർക്കുകൾ പരിശോധിക്കുകയോ പുതുക്കുകയോ ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Generate & Publish Results",
          ml: "ഫലം തയ്യാറാക്കി പ്രസിദ്ധീകരിക്കുക (Results)",
        },
        detail: {
          en: "Open Results, select the Exam and Class, generate the compiled marksheets/ranks, and click Publish so parents can view their children's results (or Unpublish to hide).",
          ml: "Results പേജിൽ പരീക്ഷയും ക്ലാസും തിരഞ്ഞെടുത്ത് ഫലങ്ങൾ Generate ചെയ്യുക. രക്ഷിതാക്കൾക്ക് കാണാനായി Publish ബട്ടൺ അമർത്തുക.",
        },
      },
      {
        title: {
          en: "Promote students at Academic Year end",
          ml: "അധ്യയന വർഷാവസാനം പ്രൊമോഷൻ നടത്തുക (Promotions)",
        },
        detail: {
          en: "Open Promotions, choose the Source Academic Year, Class, and completed Final Exam. Review automatic pass/fail recommendations (Promote, Detain, or Graduate), confirm adjustments, and apply promotion. Use the History tab to rollback if needed.",
          ml: "Promotions പേജിൽ വർഷം, ക്ലാസ്, ഫൈനൽ പരീക്ഷ എന്നിവ തിരഞ്ഞെടുക്കുക. Promote, Detain അല്ലെങ്കിൽ Graduate എന്ന നിർദ്ദേശങ്ങൾ പരിശോധിച്ച് പ്രൊമോഷൻ പൂർത്തിയാക്കുക. ആവശ്യമെങ്കിൽ History ടാബിൽ തിരുത്താം.",
        },
      },
    ],
    expectedResult: {
      en: "Published results appear cleanly on parent portals, and promoted students move seamlessly into the new academic year and next class.",
      ml: "പ്രസിദ്ധീകരിച്ച പരീക്ഷാ ഫലം രക്ഷിതാക്കൾക്ക് കാണാനും, പ്രൊമോഷൻ നൽകിയ കുട്ടികൾ പുതിയ ക്ലാസിലേക്ക് മാറുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "Always mark an exam as COMPLETED and publish final results before running year-end Promotions.",
        ml: "പ്രൊമോഷൻ നടത്തുന്നതിന് മുമ്പ് ഫൈനൽ പരീക്ഷ COMPLETED ആക്കുകയും ഫലങ്ങൾ തയ്യാറാക്കുകയും വേണം.",
      },
    ],
  },
  {
    id: "prin-finance-overview",
    category: { en: "Finance", ml: "സാമ്പത്തികം" },
    title: {
      en: "Collect Fees & Track Expenses/Donations (Without Payroll)",
      ml: "ഫീസ് പിരിവും ചെലവ്/സംഭാവന കണക്കുകളും കാണുക",
    },
    menuPath: {
      en: "Sidebar -> Finance",
      ml: "സൈഡ്ബാർ -> Finance",
    },
    purpose: {
      en: "View fee collection overview, record student fee payments, view transactions, and log expenses or donations.",
      ml: "ഫീസ് പിരിവിന്റെ നിലവിലെ അവസ്ഥ കാണാനും, ഫീസ് വാങ്ങാനും, വരവ്-ചെലവുകൾ രേഖപ്പെടുത്താനും.",
    },
    access: {
      en: "Click Finance in the left sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Finance ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Check Overview and Fee Collection",
          ml: "Overview, Fee Collection ടാബുകൾ പരിശോധിക്കുക",
        },
        detail: {
          en: "Select the Academic Year at top right. Review collection stats on Overview, then switch to Fee Collection to collect monthly/one-time dues from students or inspect Pending Dues.",
          ml: "മുകളിൽ അധ്യയന വർഷം തിരഞ്ഞെടുത്ത് Overview കാണുക. Fee Collection ടാബിൽ വിദ്യാർത്ഥികളുടെ ഫീസ് സ്വീകരിക്കുകയും Pending Dues പരിശോധിക്കുകയും ചെയ്യാം.",
        },
      },
      {
        title: {
          en: "Review Transactions & Expenses/Donations",
          ml: "Transactions, Expenses & Donations പരിശോധിക്കുക",
        },
        detail: {
          en: "Use Transactions to print or review fee receipts, and Expenses & Donations to view or record day-to-day income and expenses.",
          ml: "Transactions ടാബിൽ രസീതുകളും പഴയ പേയ്മെന്റുകളും കാണാം. Expenses & Donations ടാബിൽ മറ്റ് ചെലവുകളും സംഭാവനകളും രേഖപ്പെടുത്താം.",
        },
      },
    ],
    expectedResult: {
      en: "All student fee records stay updated and receipts are ready immediately.",
      ml: "വിദ്യാർത്ഥികളുടെ ഫീസ് വിവരങ്ങൾ കൃത്യമായി രേഖപ്പെടുത്തുകയും രസീത് ഉടൻ ലഭിക്കുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "Staff Payroll and Fee Structure configuration are restricted to Management.",
        ml: "സ്റ്റാഫ് ശമ്പളവും (Payroll) ഫീസ് നിരക്ക് മാറ്റങ്ങളും മാനേജ്‌മെന്റിന് മാത്രമായി പരിമിതപ്പെടുത്തിയിരിക്കുന്നു.",
      },
    ],
  },
  {
    id: "prin-notices-calendar-timetable",
    category: { en: "Communication & Schedule", ml: "അറിയിപ്പുകളും സമയക്രമവും" },
    title: {
      en: "Post Notices, Manage Calendar Events & Edit Class Timetables",
      ml: "നോട്ടീസുകൾ, കലണ്ടർ ഇവന്റുകൾ, ടൈംടേബിൾ എന്നിവ കൈകാര്യം ചെയ്യുക",
    },
    menuPath: {
      en: "Sidebar -> Notices / Calendar / Timetable",
      ml: "സൈഡ്ബാർ -> Notices / Calendar / Timetable",
    },
    purpose: {
      en: "Broadcast announcements, maintain the bilingual Gregorian + Hijri Madrassa Calendar, and create/update class timetables with JPG export.",
      ml: "അറിയിപ്പുകൾ നൽകാനും, ഹിജ്‌രി-ഇംഗ്ലീഷ് കലണ്ടറിലെ ഇവന്റുകൾ ചേർക്കാനും, ക്ലാസ് ടൈംടേബിൾ തയ്യാറാക്കാനും.",
    },
    access: {
      en: "Click Notices, Calendar, or Timetable in the left sidebar.",
      ml: "സൈഡ്ബാറിലെ Notices, Calendar അല്ലെങ്കിൽ Timetable ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Post active Notices",
          ml: "പുതിയ നോട്ടീസ് പ്രസിദ്ധീകരിക്കുക",
        },
        detail: {
          en: "Open Notices and click Post Notice. Active notices automatically appear inside dashboards and as popup alerts for Teachers, Parents, or all users.",
          ml: "Notices പേജിൽ Post Notice ക്ലിക്ക് ചെയ്ത് വിവരം നൽകുക. സജീവമായ നോട്ടീസുകൾ അധ്യാപകർക്കും രക്ഷിതാക്കൾക്കും ആപ്പ് തുറക്കുമ്പോൾ പോപ്പ്-അപ്പ് ആയി കാണിക്കും.",
        },
      },
      {
        title: {
          en: "Add, Edit or Delete Calendar Events",
          ml: "കലണ്ടറിൽ ഇവന്റുകൾ ചേർക്കുക / മാറ്റുക",
        },
        detail: {
          en: "Open Calendar to see Gregorian dates, Hijri dates, and automatic weekly holidays from Settings. As Principal, click Add Event to schedule Holidays, Examinations, Special Islamic Days, Programmes, or Meetings, or select a date to edit/delete events.",
          ml: "Calendar പേജിൽ ഇംഗ്ലീഷ്-ഹിജ്‌രി തീയതികളും ഓട്ടോമാറ്റിക് അവധികളും കാണാം. Add Event വഴി അവധികൾ, പരീക്ഷകൾ, പ്രോഗ്രാമുകൾ, മീറ്റിംഗുകൾ എന്നിവ ചേർക്കുകയോ എഡിറ്റ്/ഡിലീറ്റ് ചെയ്യുകയോ ചെയ്യാം.",
        },
      },
      {
        title: {
          en: "Create Class Timetables & Download JPG",
          ml: "ടൈംടേബിൾ നിർമ്മിച്ച് JPG ആയി ഡൗൺലോഡ് ചെയ്യുക",
        },
        detail: {
          en: "Open Timetable, pick any class, add or edit period timings, subjects, and teachers across all working days, and save. Click Download JPG to export the full weekly timetable image.",
          ml: "Timetable പേജിൽ ഏതെങ്കിലും ക്ലാസ് തിരഞ്ഞെടുത്ത് ദിവസവും പിരിയഡുകളും വിഷയവും നൽകി സേവ് ചെയ്യുക. Download JPG ക്ലിക്ക് ചെയ്ത് ടൈംടേബിൾ ചിത്രമായി സേവ് ചെയ്യാം.",
        },
      },
    ],
    expectedResult: {
      en: "Notices pop up reliably, Calendar highlights events for everyone, and Today's Timetable highlights on Parent dashboards.",
      ml: "നോട്ടീസുകൾ എല്ലാവരിലും എത്തുകയും, കലണ്ടർ ഇവന്റുകളും അന്നത്തെ ടൈംടേബിളും രക്ഷിതാക്കളുടെ ഡാഷ്ബോർഡിൽ തെളിയുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "If Hijri dates differ by a day due to local moon sighting, you can adjust the Hijri day offset right on the Calendar header.",
        ml: "മാസപ്പിറവി വ്യത്യാസം കാരണം ഹിജ്‌രി തീയതിയിൽ മാറ്റമുണ്ടെങ്കിൽ കലണ്ടറിലെ ഹിജ്‌രി അഡ്ജസ്റ്റ്മെന്റ് വഴി ക്രമീകരിക്കാം.",
      },
    ],
  },
  {
    id: "prin-leave-alumni",
    category: { en: "Requests & Community", ml: "അപേക്ഷകളും കൂട്ടായ്മയും" },
    title: {
      en: "Approve Leave Requests, Submit My Leave & View Alumni",
      ml: "അവധി അപേക്ഷകൾ അംഗീകരിക്കുക, സ്വന്തം അവധിക്ക് അപേക്ഷിക്കുക, അലുംനി കാണുക",
    },
    menuPath: {
      en: "Sidebar -> Leave / Alumni Directory",
      ml: "സൈഡ്ബാർ -> Leave / Alumni Directory",
    },
    purpose: {
      en: "Approve or reject staff leave requests, monitor student leaves, submit your own Principal leave request, and browse the Alumni Directory.",
      ml: "അധ്യാപകരുടെ അവധി അപേക്ഷകളിൽ തീരുമാനമെടുക്കാനും, നിങ്ങളുടെ സ്വന്തം അവധിക്ക് അപേക്ഷിക്കാനും, പൂർവ്വ വിദ്യാർത്ഥികളെ കാണാനും.",
    },
    access: {
      en: "Click Leave or Alumni Directory in the left sidebar.",
      ml: "സൈഡ്ബാറിലെ Leave അല്ലെങ്കിൽ Alumni Directory ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Review Staff Leave & Student Leave",
          ml: "സ്റ്റാഫ് / വിദ്യാർത്ഥി അവധികൾ പരിശോധിക്കുക",
        },
        detail: {
          en: "Open Leave. Under Staff Leave, click Approve or Reject on pending teacher requests (with optional remarks). Switch to Student Leave to inspect class-wise student leave applications.",
          ml: "Leave പേജിലെ Staff Leave ടാബിൽ അധ്യാപകരുടെ അവധി അപേക്ഷകൾ Approve അല്ലെങ്കിൽ Reject ചെയ്യാം. Student Leave ടാബിൽ കുട്ടികളുടെ അവധികൾ കാണാം.",
        },
      },
      {
        title: {
          en: "Submit your own leave (My Leave)",
          ml: "സ്വന്തം അവധിക്ക് അപേക്ഷിക്കുക (My Leave)",
        },
        detail: {
          en: "Switch to the My Leave tab, click Request Leave, choose the date range and reason, and submit for Management approval.",
          ml: "My Leave ടാബിൽ Request Leave ക്ലിക്ക് ചെയ്ത് തീയതിയും കാരണവും നൽകി അപേക്ഷ സമർപ്പിക്കുക.",
        },
      },
      {
        title: {
          en: "Browse Alumni Directory",
          ml: "അലുംനി ഡയറക്ടറി പരിശോധിക്കുക",
        },
        detail: {
          en: "Open Alumni Directory from the sidebar to view registered former students and alumni contribution updates.",
          ml: "Alumni Directory തുറന്ന് പൂർവ്വ വിദ്യാർത്ഥികളുടെ വിവരങ്ങൾ പരിശോധിക്കാം.",
        },
      },
    ],
    expectedResult: {
      en: "Leave decisions trigger automatic notifications for staff, and your own requests go straight to Management.",
      ml: "അവധി തീരുമാനങ്ങൾ ഉടൻ ബന്ധപ്പെട്ട സ്റ്റാഫിന് അറിയിപ്പായി എത്തും; നിങ്ങളുടെ അപേക്ഷ മാനേജ്‌മെന്റിന് ലഭിക്കും.",
    },
    notes: [
      {
        en: "Pending Staff Leave requests also trigger popup reminders when you open the Principal Dashboard.",
        ml: "അംഗീകരിക്കാനുള്ള സ്റ്റാഫ് അവധികൾ ഉണ്ടെങ്കിൽ ഡാഷ്ബോർഡ് തുറക്കുമ്പോൾ തന്നെ ഓർമ്മപ്പെടുത്തൽ ലഭിക്കും.",
      },
    ],
  },
];
