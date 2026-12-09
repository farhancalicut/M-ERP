import { GuideItem } from "../types";

export const teacherGuides: GuideItem[] = [
  {
    id: "tch-login-dashboard",
    category: { en: "Getting Started", ml: "ആരംഭം" },
    title: {
      en: "First-Time Login & Teacher Dashboard",
      ml: "ആദ്യ ലോഗിനും ടീച്ചർ ഡാഷ്ബോർഡും",
    },
    menuPath: {
      en: "Login Page -> Set Password -> Teacher Dashboard",
      ml: "ലോഗിൻ പേജ് -> പാസ്‌വേഡ് സെറ്റ് ചെയ്യുക -> ടീച്ചർ ഡാഷ്ബോർഡ്",
    },
    purpose: {
      en: "Activate your Teacher login for the first time and understand the daily overview on your Teacher Dashboard.",
      ml: "അധ്യാപക അക്കൗണ്ട് ആദ്യമായി ആക്ടിവേറ്റ് ചെയ്യാനും ഡാഷ്ബോർഡിലെ പ്രധാന വിവരങ്ങൾ കാണാനും.",
    },
    access: {
      en: "Sign in at the login page or click Dashboard from the left sidebar.",
      ml: "ലോഗിൻ പേജിൽ പ്രവേശിക്കുക അല്ലെങ്കിൽ സൈഡ്ബാറിൽ Dashboard ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Complete First-Time Account Activation",
          ml: "ആദ്യ ലോഗിൻ പൂർത്തിയാക്കുക",
        },
        detail: {
          en: "Enter the User ID and Temporary Password given by Management and click Sign In. Enter your Email Address and set a strong new permanent Password.",
          ml: "മാനേജ്‌മെന്റ് നൽകിയ User ID-യും Temporary Password-ഉം നൽകി Sign In ചെയ്യുക. തുടർന്ന് നിങ്ങളുടെ ഇമെയിലും പുതിയ പാസ്‌വേഡും നൽകി അക്കൗണ്ട് സ്ഥിരപ്പെടുത്തുക.",
        },
      },
      {
        title: {
          en: "Check popup alerts for Notices & Student Leaves",
          ml: "നോട്ടീസുകളും വിദ്യാർത്ഥികളുടെ അവധി അറിയിപ്പുകളും കാണുക",
        },
        detail: {
          en: "Active madrassa notices and pending student leave requests requiring your action appear automatically as popups when you open the app.",
          ml: "പ്രധാന നോട്ടീസുകളോ നിങ്ങളുടെ ക്ലാസിലെ വിദ്യാർത്ഥികളുടെ അംഗീകരിക്കാനുള്ള അവധി അപേക്ഷകളോ ആപ്പ് തുറക്കുമ്പോൾ തന്നെ പോപ്പ്-അപ്പ് ആയി തെളിയും.",
        },
      },
      {
        title: {
          en: "View My Classes, Students & Quick Actions",
          ml: "നിങ്ങളുടെ ക്ലാസുകളും കുറുക്കുവഴികളും ഉപയോഗിക്കുക",
        },
        detail: {
          en: "The Teacher Dashboard displays My Classes, My Students count, today's attendance status, active Notice Board messages, and quick shortcuts.",
          ml: "ഡാഷ്ബോർഡിൽ നിങ്ങൾക്ക് ചുമതലയുള്ള ക്ലാസുകൾ, വിദ്യാർത്ഥികളുടെ എണ്ണം, ഇന്നത്തെ ഹാജർ നില, നോട്ടീസ് ബോർഡ് എന്നിവ കാണാം.",
        },
      },
    ],
    expectedResult: {
      en: "You land directly on your personalized Teacher Dashboard showing only your assigned classes and daily tasks.",
      ml: "നിങ്ങൾക്ക് ചുമതലയുള്ള ക്ലാസുകളും ദൈനംദിന ചുമതലകളും മാത്രമുള്ള ഡാഷ്ബോർഡിലേക്ക് പ്രവേശിക്കാം.",
    },
    notes: [
      {
        en: "Use the bottom-left user menu -> My Profile anytime to view or update your contact details.",
        ml: "ഇടതുവശത്ത് താഴെയുള്ള നിങ്ങളുടെ പേരിൽ ക്ലിക്ക് ചെയ്ത് My Profile വഴി വിവരങ്ങൾ പരിശോധിക്കാം.",
      },
    ],
  },
  {
    id: "tch-attendance",
    category: { en: "Daily Attendance", ml: "ദൈനംദിന ഹാജർ" },
    title: {
      en: "Take & Submit Daily Class Attendance",
      ml: "ദൈനംദിന ക്ലാസ് ഹാജർ രേഖപ്പെടുത്തുക",
    },
    menuPath: {
      en: "Sidebar -> Attendance -> Select Class",
      ml: "സൈഡ്ബാർ -> Attendance -> ക്ലാസ് തിരഞ്ഞെടുക്കുക",
    },
    purpose: {
      en: "Mark daily student attendance (Present, Absent, Late) accurately for your assigned classes.",
      ml: "നിങ്ങളുടെ ക്ലാസുകളിലെ വിദ്യാർത്ഥികളുടെ ദൈനംദിന ഹാജർ (Present, Absent, Late) രേഖപ്പെടുത്താൻ.",
    },
    access: {
      en: "Click Attendance in the left sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Attendance ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Select the Date and Class",
          ml: "തീയതിയും ക്ലാസും തിരഞ്ഞെടുക്കുക",
        },
        detail: {
          en: "Verify the date at the top of the Attendance page. Click on your assigned class card (showing Not Taken or Draft).",
          ml: "മുകളിൽ ശരിയായ തീയതിയാണെന്ന് ഉറപ്പാക്കുക. തുടർന്ന് നിങ്ങളുടെ ക്ലാസ് കാർഡിൽ ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Mark Present, Absent, or Late",
          ml: "ഹാജർ അടയാളപ്പെടുത്തുക",
        },
        detail: {
          en: "Click Mark All Present to start quickly, then mark any absent or late students individually and add optional remarks if needed.",
          ml: "വേഗത്തിൽ ഹാജരാക്കാൻ Mark All Present അമർത്തുക. തുടർന്ന് വരാത്തവരെയോ (Absent) വൈകിയെത്തിയവരെയോ (Late) പ്രത്യേകം മാറ്റുക.",
        },
      },
      {
        title: {
          en: "Save Draft or Submit Register",
          ml: "സേവ് ചെയ്യുക അല്ലെങ്കിൽ സബ്മിറ്റ് ചെയ്യുക",
        },
        detail: {
          en: "Click Save Draft if taking attendance mid-session, or click Submit once finalized for the day.",
          ml: "താൽക്കാലികമായി സേവ് ചെയ്യാൻ Save Draft ഉം, പൂർത്തിയാകുമ്പോൾ Submit ഉം ക്ലിക്ക് ചെയ്യുക.",
        },
      },
    ],
    expectedResult: {
      en: "Attendance status updates immediately for the Principal and Parents of that class.",
      ml: "രേഖപ്പെടുത്തിയ ഹാജർ ഉടൻ തന്നെ പ്രിൻസിപ്പലിനും രക്ഷിതാക്കൾക്കും കാണാൻ സാധിക്കും.",
    },
    notes: [
      {
        en: "Teachers only see their assigned classes, cannot edit past dates older than the days limit configured in Attendance Settings, and cannot edit a register once Locked by the Principal.",
        ml: "നിങ്ങൾക്ക് നൽകിയ ക്ലാസുകളിൽ മാത്രമേ ഹാജർ എടുക്കാൻ കഴിയൂ. പ്രിൻസിപ്പൽ Lock ചെയ്ത ഹാജരോ പഴയ പരിധി കഴിഞ്ഞ ഹാജരോ മാറ്റാൻ കഴിയില്ല.",
      },
    ],
  },
  {
    id: "tch-materials-homework-routines",
    category: { en: "Teaching & Learning", ml: "പഠനവും ഹോംവർക്കും" },
    title: {
      en: "Upload Study Materials, Assign Homework & Track Routines",
      ml: "പഠന സാമഗ്രികൾ, ഹോംവർക്ക്, റൂട്ടീൻ പുരോഗതി എന്നിവ",
    },
    menuPath: {
      en: "Sidebar -> Study Materials / Homework / Routines",
      ml: "സൈഡ്ബാർ -> Study Materials / Homework / Routines",
    },
    purpose: {
      en: "Share study notes with students, assign and evaluate homework, and monitor student daily Islamic routine submissions.",
      ml: "വിദ്യാർത്ഥികൾക്ക് പഠന നോട്ടുകൾ നൽകാനും, ഹോംവർക്കുകൾ നൽകി പരിശോധിക്കാനും, ദൈനംദിന റൂട്ടീൻ പുരോഗതി കാണാനും.",
    },
    access: {
      en: "Click Study Materials, Homework, or Routines in the left sidebar.",
      ml: "സൈഡ്ബാറിൽ Study Materials, Homework അല്ലെങ്കിൽ Routines ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Add Study Materials",
          ml: "പഠന സാമഗ്രികൾ (Study Materials) നൽകുക",
        },
        detail: {
          en: "Open Study Materials, select your Class and Subject, enter a clear title and instructions, attach files or links, and publish.",
          ml: "Study Materials തുറന്ന് ക്ലാസ്, വിഷയം, തലക്കെട്ട്, വിവരണം എന്നിവയും ഫയലോ ലിങ്കോ ഉണ്ടെങ്കിൽ അതും ചേർത്ത് പ്രസിദ്ധീകരിക്കുക.",
        },
      },
      {
        title: {
          en: "Create Homework & Review Submissions",
          ml: "ഹോംവർക്ക് നൽകുകയും പരിശോധിക്കുകയും ചെയ്യുക",
        },
        detail: {
          en: "Open Homework, click Create Homework, choose Class, Subject, Due Date, and question/notes. After students/parents submit, open the homework item to review submissions.",
          ml: "Homework പേജിൽ ക്ലാസും വിഷയവും അവസാന തീയതിയും നൽകി ഹോംവർക്ക് ചേർക്കുക. കുട്ടികൾ സമർപ്പിച്ചതിന് ശേഷം അത് തുറന്ന് പരിശോധിക്കാം.",
        },
      },
      {
        title: {
          en: "Monitor Class Routine Progress",
          ml: "ക്ലാസ് റൂട്ടീൻ പുരോഗതി കാണുക",
        },
        detail: {
          en: "Open Routines in the sidebar to view Class Progress showing which students are completing daily Islamic routines assigned by the Principal.",
          ml: "Routines പേജ് തുറന്നാൽ നിങ്ങളുടെ ക്ലാസിലെ കുട്ടികൾ ദൈനംദിന റൂട്ടീനുകൾ എത്രത്തോളം പൂർത്തിയാക്കുന്നു എന്ന് കാണാം.",
        },
      },
    ],
    expectedResult: {
      en: "Study materials and homework reach parents immediately, and daily routine compliance is visible per class.",
      ml: "പഠന സാമഗ്രികളും ഹോംവർക്കും ഉടൻ രക്ഷിതാക്കളിലേക്ക് എത്തുകയും റൂട്ടീൻ വിവരങ്ങൾ കാണാൻ സാധിക്കുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "Only the Principal can create or modify Routine Templates; teachers view Class Progress.",
        ml: "പുതിയ റൂട്ടീൻ ടെംപ്ലേറ്റുകൾ നിർമ്മിക്കാനുള്ള അനുമതി പ്രിൻസിപ്പലിന് മാത്രമാണ്.",
      },
    ],
  },
  {
    id: "tch-marks-results",
    category: { en: "Exams & Marks", ml: "പരീക്ഷകളും മാർക്കും" },
    title: {
      en: "Enter Student Marks & View Exam Results",
      ml: "പരീക്ഷാ മാർക്കുകൾ ചേർക്കുക & ഫലങ്ങൾ കാണുക",
    },
    menuPath: {
      en: "Sidebar -> Marks / Results",
      ml: "സൈഡ്ബാർ -> Marks / Results",
    },
    purpose: {
      en: "Enter subject marks for assigned classes during active examinations and inspect compiled results.",
      ml: "നിങ്ങളുടെ ക്ലാസുകളിലെ പരീക്ഷാ മാർക്കുകൾ ചേർക്കാനും ക്ലാസ് ഫലങ്ങൾ പരിശോധിക്കാനും.",
    },
    access: {
      en: "Click Marks or Results in the left sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Marks അല്ലെങ്കിൽ Results ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Select Exam, Class & Subject on Marks page",
          ml: "പരീക്ഷ, ക്ലാസ്, വിഷയം എന്നിവ തിരഞ്ഞെടുക്കുക",
        },
        detail: {
          en: "Open Marks, pick an ACTIVE or COMPLETED exam, select your assigned Class and Subject to load the student list.",
          ml: "Marks പേജ് തുറന്ന് ACTIVE അല്ലെങ്കിൽ COMPLETED ആയ പരീക്ഷയും നിങ്ങളുടെ ക്ലാസും വിഷയവും തിരഞ്ഞെടുക്കുക.",
        },
      },
      {
        title: {
          en: "Enter marks and Save",
          ml: "മാർക്കുകൾ ടൈപ്പ് ചെയ്ത് സേവ് ചെയ്യുക",
        },
        detail: {
          en: "Type each student's obtained mark (within the allowed maximum) or mark absent if applicable, then click Save Marks.",
          ml: "ഓരോ വിദ്യാർത്ഥിയുടെയും മാർക്ക് (പരമാവധി മാർക്കിനുള്ളിൽ) നൽകുക. പരീക്ഷ എഴുതാത്തവരെ Absent ആയി അടയാളപ്പെടുത്തി Save Marks ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Check compiled class results",
          ml: "ക്ലാസ് ഫലങ്ങൾ കാണുക",
        },
        detail: {
          en: "Open Results to view marksheets and subject summaries once results are generated by the Principal.",
          ml: "Results പേജിൽ പോയി പ്രിൻസിപ്പൽ തയ്യാറാക്കിയ മാർക്ക് ലിസ്റ്റുകളും ഫലങ്ങളും കാണാം.",
        },
      },
    ],
    expectedResult: {
      en: "Marks are stored accurately for result generation and report cards.",
      ml: "മാർക്കുകൾ കൃത്യമായി സേവ് ചെയ്യപ്പെടുകയും റിസൾട്ട് തയ്യാറാക്കാൻ ലഭ്യമാകുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "Teachers can only enter marks for their assigned classes and cannot create/delete exams or publish results to parents.",
        ml: "അധ്യാപകർക്ക് സ്വന്തം ക്ലാസിലെ മാർക്ക് മാത്രമേ ചേർക്കാൻ കഴിയൂ; പരീക്ഷ സൃഷ്ടിക്കാനും ഫലം പ്രസിദ്ധീകരിക്കാനും പ്രിൻസിപ്പലിന് മാത്രമാണ് അനുമതി.",
      },
    ],
  },
  {
    id: "tch-collect-fees",
    category: { en: "Fee Collection", ml: "ഫീസ് പിരിവ്" },
    title: {
      en: "Collect Student Fees & Generate Receipts",
      ml: "വിദ്യാർത്ഥികളുടെ ഫീസ് സ്വീകരിക്കുകയും രസീത് നൽകുകയും ചെയ്യുക",
    },
    menuPath: {
      en: "Sidebar -> Collect Fees",
      ml: "സൈഡ്ബാർ -> Collect Fees",
    },
    purpose: {
      en: "Search any student, view pending fee dues, collect Cash/UPI/Bank payments, and provide a payment receipt.",
      ml: "വിദ്യാർത്ഥിയെ തിരഞ്ഞ് കുടിശ്ശികയുള്ള ഫീസ് സ്വീകരിക്കാനും രസീത് നൽകാനും.",
    },
    access: {
      en: "Click Collect Fees in the left sidebar.",
      ml: "ഇടതുവശത്തെ മെനുവിൽ Collect Fees ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Find the Student",
          ml: "വിദ്യാർത്ഥിയെ തിരയുക",
        },
        detail: {
          en: "Select the Academic Year if needed, then search by Student Name, Admission Number, or Class to open the student's fee record.",
          ml: "വിദ്യാർത്ഥിയുടെ പേരോ അഡ്മിഷൻ നമ്പറോ ക്ലാസോ നൽകി ഫീസ് വിവരങ്ങൾ തുറക്കുക.",
        },
      },
      {
        title: {
          en: "Collect payment and record method",
          ml: "തുകയും പേയ്മെന്റ് രീതിയും രേഖപ്പെടുത്തുക",
        },
        detail: {
          en: "Select the unpaid fee installment(s), enter the paid amount and payment method (e.g., Cash, UPI), and click Confirm Payment.",
          ml: "ബാക്കിയുള്ള ഫീസ് തിരഞ്ഞെടുത്ത് തുകയും പണം ലഭിച്ച രീതിയും (Cash/UPI) നൽകി Confirm Payment ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Share or print the Receipt",
          ml: "രസീത് പ്രിന്റ് ചെയ്യുകയോ കാണുകയോ ചെയ്യുക",
        },
        detail: {
          en: "View or download the generated receipt immediately after payment confirmation.",
          ml: "പേയ്മെന്റ് പൂർത്തിയായാലുടൻ ലഭിക്കുന്ന രസീത് രക്ഷിതാവിന് നൽകുകയോ സേവ് ചെയ്യുകയോ ചെയ്യാം.",
        },
      },
    ],
    expectedResult: {
      en: "The student's fee ledger is updated in real time and Parents immediately see the paid receipt on their portal.",
      ml: "വിദ്യാർത്ഥിയുടെ ഫീസ് കണക്ക് ഉടൻ അപ്ഡേറ്റ് ആകുകയും രക്ഷിതാവിന്റെ ആപ്പിൽ രസീത് കാണുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "Teachers only have access to Fee Collection; overall Expenses, Payroll, and Fee Structure settings are not shown.",
        ml: "അധ്യാപകർക്ക് ഫീസ് പിരിക്കാൻ മാത്രമേ അനുമതിയുള്ളൂ; ചെലവുകളും ശമ്പളവും (Payroll) മാനേജ്‌മെന്റിനുള്ളതാണ്.",
      },
    ],
  },
  {
    id: "tch-calendar-timetable-leave",
    category: { en: "Schedule & Leave", ml: "ടൈംടേബിൾ, കലണ്ടർ, അവധി" },
    title: {
      en: "View Calendar, Manage Class Timetable & Handle Leaves",
      ml: "കലണ്ടർ, ടൈംടേബിൾ, അവധി അപേക്ഷകൾ എന്നിവ കൈകാര്യം ചെയ്യുക",
    },
    menuPath: {
      en: "Sidebar -> Calendar / Timetable / Leave",
      ml: "സൈഡ്ബാർ -> Calendar / Timetable / Leave",
    },
    purpose: {
      en: "Check Madrassa holidays & Hijri dates, set class timetables with JPG download, review student leave requests, and apply for your own leave.",
      ml: "മദ്രസ കലണ്ടർ നോക്കാനും, ക്ലാസ് ടൈംടേബിൾ തയ്യാറാക്കി ഡൗൺലോഡ് ചെയ്യാനും, കുട്ടികളുടെ അവധി അംഗീകരിക്കാനും, സ്വന്തം അവധിക്ക് അപേക്ഷിക്കാനും.",
    },
    access: {
      en: "Click Calendar, Timetable, or Leave in the left sidebar.",
      ml: "സൈഡ്ബാറിൽ Calendar, Timetable അല്ലെങ്കിൽ Leave ക്ലിക്ക് ചെയ്യുക.",
    },
    steps: [
      {
        title: {
          en: "Check Madrassa Calendar (View Only)",
          ml: "മദ്രസ കലണ്ടർ പരിശോധിക്കുക",
        },
        detail: {
          en: "Open Calendar to check Gregorian and Hijri dates, weekly holidays, exams, and programmes. Click any highlighted date for event details.",
          ml: "Calendar പേജിൽ ഇംഗ്ലീഷ്-ഹിജ്‌രി തീയതികളും അവധികളും പരീക്ഷകളും കാണാം. വിശദാംശങ്ങൾ അറിയാൻ തീയതിയിൽ ക്ലിക്ക് ചെയ്യുക.",
        },
      },
      {
        title: {
          en: "Manage Timetable & Download JPG",
          ml: "ക്ലാസ് ടൈംടേബിൾ തയ്യാറാക്കി JPG ഡൗൺലോഡ് ചെയ്യുക",
        },
        detail: {
          en: "Open Timetable, select your assigned class, add or update periods/subjects for all working days, and click Save. Click Download JPG to share the timetable image in parent WhatsApp groups.",
          ml: "Timetable പേജിൽ നിങ്ങളുടെ ക്ലാസ് തിരഞ്ഞെടുത്ത് ഓരോ ദിവസത്തെയും വിഷയങ്ങളും സമയവും ചേർത്ത് സേവ് ചെയ്യുക. Download JPG അമർത്തി ചിത്രമായി ഡൗൺലോഡ് ചെയ്യാം.",
        },
      },
      {
        title: {
          en: "Review Student Leaves & Submit My Leave",
          ml: "കുട്ടികളുടെ അവധിയും സ്വന്തം അവധിയും കൈകാര്യം ചെയ്യുക",
        },
        detail: {
          en: "Open Leave. Under Student Leave, approve or reject leave applications from your class students. Switch to My Leave and click Request Leave to submit your own leave request for Principal/Management approval.",
          ml: "Leave പേജിലെ Student Leave ടാബിൽ കുട്ടികളുടെ അവധി അപേക്ഷകൾ Approve അല്ലെങ്കിൽ Reject ചെയ്യുക. നിങ്ങളുടെ സ്വന്തം അവധിക്ക് അപേക്ഷിക്കാൻ My Leave -> Request Leave ഉപയോഗിക്കുക.",
        },
      },
    ],
    expectedResult: {
      en: "Updated timetables show on Parent dashboards, student leaves are decided promptly, and your own leave status stays tracked.",
      ml: "പുതുക്കിയ ടൈംടേബിൾ രക്ഷിതാക്കളുടെ ഡാഷ്ബോർഡിൽ എത്തുകയും അവധി അപേക്ഷകൾ കൃത്യമായി കൈകാര്യം ചെയ്യപ്പെടുകയും ചെയ്യും.",
    },
    notes: [
      {
        en: "Only Principal and Management can add or edit Calendar events; Teachers have view-only Calendar access.",
        ml: "കലണ്ടറിൽ ഇവന്റുകൾ ചേർക്കാനും മാറ്റാനും പ്രിൻസിപ്പലിനും മാനേജ്‌മെന്റിനും മാത്രമേ സാധിക്കൂ.",
      },
    ],
  },
];
