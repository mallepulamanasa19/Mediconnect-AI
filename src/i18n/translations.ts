import type { LanguageCode } from '../types.ts';

export const LANGUAGE_META: Record<
  LanguageCode,
  { label: string; nativeLabel: string; speechLang: string; welcomePrompt: string }
> = {
  en: {
    label: 'English',
    nativeLabel: 'English',
    speechLang: 'en-IN',
    welcomePrompt:
      'Welcome to MediConnect AI. Please select your preferred language, then tell us your health problem to find a suitable doctor near you.',
  },
  te: {
    label: 'Telugu',
    nativeLabel: 'తెలుగు',
    speechLang: 'te-IN',
    welcomePrompt:
      'మెడికనెక్ట్ ఏఐకు స్వాగతం. దయచేసి మీకు నచ్చిన భాషను ఎంచుకోండి. ఆ తర్వాత మీ ఆరోగ్య సమస్యను చెప్పి మీ దగ్గరలోని సరైన డాక్టర్‌ను కనుగొనండి.',
  },
  hi: {
    label: 'Hindi',
    nativeLabel: 'हिन्दी',
    speechLang: 'hi-IN',
    welcomePrompt:
      'मेडीकनेक्ट एआई में आपका स्वागत है। कृपया अपनी पसंदीदा भाषा चुनें, फिर अपने नज़दीकी सही डॉक्टर को खोजने के लिए अपनी स्वास्थ्य समस्या बताएं।',
  },
};

export interface PatientCopy {
  welcomeHeading: string;
  welcomeSub: string;
  tagline: string;
  nav: {
    home: string;
    findDoctor: string;
    voiceAssistant: string;
    myAppointments: string;
    hospitalLocations: string;
    profile: string;
    help: string;
  };
  steps: {
    language: string;
    symptoms: string;
    location: string;
    doctors: string;
    confirm: string;
  };
  symptomHeading: string;
  symptomSub: string;
  symptomPlaceholder: string;
  speakProblem: string;
  findSpecialistBtn: string;
  aiDisclaimer: string;
  emergencyHeading: string;
  locationHeading: string;
  locationSub: string;
  useCurrentLocation: string;
  stateLabel: string;
  districtLabel: string;
  townLabel: string;
  villageLabel: string;
  searchLocationPlaceholder: string;
  continueToDoctors: string;
  doctorsHeading: string;
  doctorsSub: string;
  noDoctorsFound: string;
  viewProfile: string;
  viewHospitalLocation: string;
  bookAppointment: string;
  verifiedExpLabel: string;
  demoNotice: string;
  bookingHeading: string;
  selectDate: string;
  selectSlot: string;
  patientNameLabel: string;
  patientPhoneLabel: string;
  patientAgeLabel: string;
  confirmBookingBtn: string;
  confirmedHeading: string;
  printSlip: string;
  downloadSlip: string;
  voiceControls: {
    title: string;
    speak: string;
    listening: string;
    repeat: string;
    readPage: string;
    stop: string;
    changeLang: string;
    typeFallbackPlaceholder: string;
    sendText: string;
    unsupportedNotice: string;
  };
  examples: Array<{ label: string; text: string }>;
  stepGuidance: Record<number, string>;
}

export const PATIENT_COPY: Record<LanguageCode, PatientCopy> = {
  en: {
    welcomeHeading: 'Welcome to MediConnect AI. Please select your preferred language.',
    welcomeSub:
      'Follow 5 simple steps with large buttons and voice guidance to find an approved doctor near you.',
    tagline: 'Right Doctor. Right Location. Right Time.',
    nav: {
      home: 'Guided Home',
      findDoctor: 'Find a Doctor',
      voiceAssistant: 'Voice Assistant',
      myAppointments: 'My Appointments',
      hospitalLocations: 'Hospital Locations',
      profile: 'Profile',
      help: 'Help & Guidance',
    },
    steps: {
      language: '1. Language',
      symptoms: '2. Health Problem',
      location: '3. Location',
      doctors: '4. Choose Doctor',
      confirm: '5. Confirm Slot',
    },
    symptomHeading: 'Tell Us What Health Problem You Are Experiencing',
    symptomSub:
      'Type your concern or tap the microphone button to speak. Our AI will suggest which type of specialist may help.',
    symptomPlaceholder:
      'Describe any health problem, symptom, pain, duration, or concern in your own words...',
    speakProblem: 'Speak Your Problem',
    findSpecialistBtn: 'Find Suitable Specialist',
    aiDisclaimer:
      'This AI feature provides general healthcare navigation assistance only. It does not diagnose medical conditions or replace a qualified healthcare professional.',
    emergencyHeading: 'Urgent Medical Attention Recommended',
    locationHeading: 'Where would you like to consult a doctor?',
    locationSub: 'Select your state, district, town, or village—or use your current location.',
    useCurrentLocation: 'Use My Current Location',
    stateLabel: 'State',
    districtLabel: 'District',
    townLabel: 'Town or City',
    villageLabel: 'Village / Locality',
    searchLocationPlaceholder: 'Search town, district, or hospital...',
    continueToDoctors: 'Show Matching Doctors',
    doctorsHeading: 'Approved Doctors Matching Your Need',
    doctorsSub: 'Showing verified & approved demo profiles with real-time slot availability.',
    noDoctorsFound: 'No approved doctors matched all filters. Try clearing town/village or switching specialty.',
    viewProfile: 'View Profile',
    viewHospitalLocation: 'View Hospital Location',
    bookAppointment: 'Book Appointment',
    verifiedExpLabel: 'Verified Experience',
    demoNotice:
      'Prototype Demonstration Data: Doctors, hospitals, and predictions shown here are fictional educational records.',
    bookingHeading: 'Choose Date, Time Slot & Confirm Appointment',
    selectDate: '1. Select Date',
    selectSlot: '2. Select Available Time Slot',
    patientNameLabel: 'Patient Full Name',
    patientPhoneLabel: 'Mobile Number',
    patientAgeLabel: 'Age (Optional)',
    confirmBookingBtn: 'Confirm Appointment',
    confirmedHeading: 'Appointment Confirmed',
    printSlip: 'Print Confirmation',
    downloadSlip: 'Download Receipt',
    voiceControls: {
      title: 'MediVoice Assistant',
      speak: 'Speak',
      listening: 'Listening...',
      repeat: 'Repeat Instructions',
      readPage: 'Read This Page',
      stop: 'Stop Voice',
      changeLang: 'Change Language',
      typeFallbackPlaceholder: 'Type any health problem or ask for a doctor...',
      sendText: 'Ask',
      unsupportedNotice:
        'Browser speech recognition is unavailable here. You can still type below and listen to spoken guidance.',
    },
    examples: [
      { label: 'Tooth pain', text: 'I have tooth pain and sensitivity when chewing.' },
      { label: 'Skin irritation', text: 'I have a red itchy rash on my arm.' },
      { label: 'Eye discomfort', text: 'My eyes feel dry and slightly blurry.' },
      { label: 'Ear pain', text: 'I have ear pain and mild ringing since morning.' },
      { label: 'Joint discomfort', text: 'My knee joints ache when climbing stairs.' },
      { label: 'Heart-related concern', text: 'I had mild chest discomfort while walking fast.' },
    ],
    stepGuidance: {
      1: 'Step 1: Choose English, Telugu, or Hindi. Tap Continue when ready.',
      2: 'Step 2: Tell us your health problem by typing or tapping Speak Your Problem, then tap Find Suitable Specialist.',
      3: 'Step 3: Choose your State, District, and Town or tap Use My Current Location, then tap Show Matching Doctors.',
      4: 'Step 4: Review verified doctors and tap Book Appointment or View Hospital Location.',
      5: 'Step 5: Pick a date, choose an open time slot, enter your name and phone, and tap Confirm Appointment.',
    },
  },
  te: {
    welcomeHeading: 'మెడికనెక్ట్ ఏఐకు స్వాగతం. దయచేసి మీకు నచ్చిన భాషను ఎంచుకోండి.',
    welcomeSub:
      'పెద్ద బటన్లు మరియు వాయిస్ సహాయంతో 5 సులభమైన దశల్లో మీ దగ్గరలోని ఆమోదించబడిన డాక్టర్‌ను బుక్ చేసుకోండి.',
    tagline: 'సరైన డాక్టర్. సరైన ప్రదేశం. సరైన సమయం.',
    nav: {
      home: 'గైడెడ్ హోమ్',
      findDoctor: 'డాక్టర్‌ను వెతకండి',
      voiceAssistant: 'వాయిస్ సహాయకుడు',
      myAppointments: 'నా అపాయింట్‌మెంట్లు',
      hospitalLocations: 'ఆసుపత్రి స్థలాలు',
      profile: 'ప్రొఫైల్',
      help: 'సహాయం & మార్గదర్శనం',
    },
    steps: {
      language: '1. భాష',
      symptoms: '2. ఆరోగ్య సమస్య',
      location: '3. ప్రదేశం',
      doctors: '4. డాక్టర్ ఎంపిక',
      confirm: '5. నిర్ధారణ',
    },
    symptomHeading: 'మీరు ఎదుర్కొంటున్న ఆరోగ్య సమస్యను మాకు చెప్పండి',
    symptomSub:
      'మీ సమస్యను టైప్ చేయండి లేదా మైక్రోఫోన్ నొక్కి మాట్లాడండి. ఏ డాక్టర్ సరిపోతారో ఏఐ సూచిస్తుంది.',
    symptomPlaceholder:
      'మీ ఏ ఆరోగ్య సమస్య, లక్షణం లేదా బాధనైనా మీ మాటల్లో వివరంగా రాయండి...',
    speakProblem: 'మీ సమస్యను మాట్లాడండి',
    findSpecialistBtn: 'సరైన డాక్టర్‌ను సూచించండి',
    aiDisclaimer:
      'ఈ ఏఐ ఫీచర్ సాధారణ ఆరోగ్య మార్గదర్శనం మాత్రమే అందిస్తుంది. ఇది వ్యాధి నిర్ధారణ చేయదు లేదా అర్హత గల డాక్టర్‌కు ప్రత్యామ్నాయం కాదు.',
    emergencyHeading: 'తక్షణ వైద్య సహాయం అవసరం కావచ్చు',
    locationHeading: 'మీరు ఎక్కడ డాక్టర్‌ను కలవాలనుకుంటున్నారు?',
    locationSub: 'మీ రాష్ట్రం, జిల్లా, పట్టణం లేదా గ్రామాన్ని ఎంచుకోండి.',
    useCurrentLocation: 'నా ప్రస్తుత స్థలాన్ని ఉపయోగించండి',
    stateLabel: 'రాష్ట్రం',
    districtLabel: 'జిల్లా',
    townLabel: 'పట్టణం లేదా నగరం',
    villageLabel: 'గ్రామం / ప్రాంతం',
    searchLocationPlaceholder: 'పట్టణం, జిల్లా లేదా ఆసుపత్రి పేరు వెతకండి...',
    continueToDoctors: 'డాక్టర్లను చూపించు',
    doctorsHeading: 'మీ సమస్యకు సరిపోయే ఆమోదించబడిన డాక్టర్లు',
    doctorsSub: 'ధృవీకరించబడిన డెమో డాక్టర్ వివరాలు మరియు ఖాళీ సమయ స్లాట్లు.',
    noDoctorsFound: 'మీ ఫిల్టర్లకు సరిపోయే డాక్టర్లు కనబడలేదు. దయచేసి ప్రాంతం లేదా స్పెషాలిటీ మార్చండి.',
    viewProfile: 'ప్రొఫైల్ చూడండి',
    viewHospitalLocation: 'ఆసుపత్రి లొకేషన్ చూడండి',
    bookAppointment: 'అపాయింట్‌మెంట్ బుక్ చేయండి',
    verifiedExpLabel: 'ధృవీకరించిన అనుభవం',
    demoNotice: 'డెమో సమాచారం: ఇక్కడ చూపిన డాక్టర్లు, ఆసుపత్రులు విద్యా ప్రదర్శన కోసం మాత్రమే.',
    bookingHeading: 'తేదీ, సమయం ఎంచుకుని అపాయింట్‌మెంట్ నిర్ధారించండి',
    selectDate: '1. తేదీని ఎంచుకోండి',
    selectSlot: '2. అందుబాటులో ఉన్న సమయం ఎంచుకోండి',
    patientNameLabel: 'రోగి పూర్తి పేరు',
    patientPhoneLabel: 'మొబైల్ నంబర్',
    patientAgeLabel: 'వయస్సు (ఐచ్ఛికం)',
    confirmBookingBtn: 'అపాయింట్‌మెంట్ నిర్ధారించండి',
    confirmedHeading: 'అపాయింట్‌మెంట్ నిర్ధారించబడింది',
    printSlip: 'ప్రింట్ చేయండి',
    downloadSlip: 'రసీదు డౌన్‌లోడ్',
    voiceControls: {
      title: 'మెడివాయిస్ సహాయకుడు',
      speak: 'మాట్లాడండి',
      listening: 'వింటోంది...',
      repeat: 'సూచనలు మళ్ళీ చెప్పండి',
      readPage: 'ఈ పేజీని చదవండి',
      stop: 'వాయిస్ ఆపండి',
      changeLang: 'భాష మార్చండి',
      typeFallbackPlaceholder: 'ఏ ఆరోగ్య సమస్యనైనా ఇక్కడ టైప్ చేయండి లేదా డాక్టర్‌ను వెతకండి...',
      sendText: 'అడగండి',
      unsupportedNotice:
        'ఈ బ్రౌజర్‌లో వాయిస్ గుర్తింపు అందుబాటులో లేదు. మీరు క్రింద టైప్ చేయవచ్చు.',
    },
    examples: [
      { label: 'పంటి నొప్పి', text: 'నాకు పంటి నొప్పి మరియు నమిలేటప్పుడు బాధగా ఉంది.' },
      { label: 'చర్మ సమస్య', text: 'నా చేతిపై ఎర్రటి దద్దుర్లు మరియు దురద ఉంది.' },
      { label: 'కంటి సమస్య', text: 'నా కళ్ళు మంటగా మరియు కొంచెం మసకగా కనిపిస్తున్నాయి.' },
      { label: 'చెవి నొప్పి', text: 'ఉదయం నుండి చెవిలో నొప్పిగా ఉంది.' },
      { label: 'కీళ్ల నొప్పి', text: 'మెట్లు ఎక్కేటప్పుడు మోకాళ్ల నొప్పి వస్తోంది.' },
      { label: 'గుండె సంబంధిత సమస్య', text: 'వేగంగా నడిచినప్పుడు ఛాతీలో కొద్దిగా అసౌకర్యం వచ్చింది.' },
    ],
    stepGuidance: {
      1: 'దశ 1: ఇంగ్లీష్, తెలుగు లేదా హిందీ ఎంచుకోండి.',
      2: 'దశ 2: మీ ఆరోగ్య సమస్యను టైప్ చేయండి లేదా మైక్రోఫోన్ నొక్కి చెప్పండి.',
      3: 'దశ 3: మీ జిల్లా మరియు పట్టణాన్ని ఎంచుకుని డాక్టర్లను చూడండి.',
      4: 'దశ 4: ఆమోదించబడిన డాక్టర్‌ను ఎంచుకుని అపాయింట్‌మెంట్ బుక్ చేయండి.',
      5: 'దశ 5: తేదీ, సమయం ఎంచుకుని మీ పేరు మరియు ఫోన్ నంబర్ నమోదు చేసి నిర్ధారించండి.',
    },
  },
  hi: {
    welcomeHeading: 'मेडीकनेक्ट एआई में आपका स्वागत है। कृपया अपनी पसंदीदा भाषा चुनें।',
    welcomeSub:
      'बड़े बटन और आवाज़ मार्गदर्शन के साथ 5 आसान चरणों में अपने नज़दीकी स्वीकृत डॉक्टर से अपॉइंटमेंट बुक करें।',
    tagline: 'सही डॉक्टर। सही स्थान। सही समय।',
    nav: {
      home: 'गाइडेड होम',
      findDoctor: 'डॉक्टर खोजें',
      voiceAssistant: 'वॉइस सहायक',
      myAppointments: 'मेरे अपॉइंटमेंट',
      hospitalLocations: 'अस्पताल स्थान',
      profile: 'प्रोफ़ाइल',
      help: 'सहायता और मार्गदर्शन',
    },
    steps: {
      language: '1. भाषा',
      symptoms: '2. स्वास्थ्य समस्या',
      location: '3. स्थान',
      doctors: '4. डॉक्टर चुनें',
      confirm: '5. पुष्टि करें',
    },
    symptomHeading: 'हमें बताएं कि आप किस स्वास्थ्य समस्या का अनुभव कर रहे हैं',
    symptomSub:
      'अपनी समस्या लिखें या माइक बटन दबाकर बोलें। हमारा एआई सही विशेषज्ञ का सुझाव देगा।',
    symptomPlaceholder:
      'अपनी किसी भी स्वास्थ्य समस्या, लक्षण, दर्द या चिंता को अपने शब्दों में लिखें...',
    speakProblem: 'अपनी समस्या बोलें',
    findSpecialistBtn: 'सही विशेषज्ञ खोजें',
    aiDisclaimer:
      'यह एआई सुविधा केवल सामान्य स्वास्थ्य मार्गदर्शन के लिए है। यह कोई चिकित्सीय निदान नहीं करती है और न ही योग्य डॉक्टर का विकल्प है।',
    emergencyHeading: 'तत्काल चिकित्सा सहायता की सलाह',
    locationHeading: 'आप कहाँ डॉक्टर से परामर्श करना चाहते हैं?',
    locationSub: 'अपना राज्य, जिला, शहर या गाँव चुनें, या वर्तमान स्थान का उपयोग करें।',
    useCurrentLocation: 'मेरा वर्तमान स्थान उपयोग करें',
    stateLabel: 'राज्य',
    districtLabel: 'जिला',
    townLabel: 'शहर या कस्बा',
    villageLabel: 'गाँव / क्षेत्र',
    searchLocationPlaceholder: 'शहर, जिला या अस्पताल खोजें...',
    continueToDoctors: 'डॉक्टर दिखाएं',
    doctorsHeading: 'आपकी समस्या के लिए स्वीकृत डॉक्टर',
    doctorsSub: 'सत्यापित डेमो डॉक्टर प्रोफ़ाइल और उपलब्ध समय स्लॉट।',
    noDoctorsFound: 'आपके फ़िल्टर से कोई डॉक्टर नहीं मिला। कृपया क्षेत्र या विशेषज्ञता बदलें।',
    viewProfile: 'प्रोफ़ाइल देखें',
    viewHospitalLocation: 'अस्पताल स्थान देखें',
    bookAppointment: 'अपॉइंटमेंट बुक करें',
    verifiedExpLabel: 'सत्यापित अनुभव',
    demoNotice: 'प्रोटोटाइप डेमो डेटा: यहाँ दिखाए गए डॉक्टर, अस्पताल और अनुमान केवल प्रदर्शन के लिए हैं।',
    bookingHeading: 'तारीख, समय स्लॉट चुनें और अपॉइंटमेंट पक्का करें',
    selectDate: '1. तारीख चुनें',
    selectSlot: '2. उपलब्ध समय चुनें',
    patientNameLabel: 'रोगी का पूरा नाम',
    patientPhoneLabel: 'मोबाइल नंबर',
    patientAgeLabel: 'आयु (वैकल्पिक)',
    confirmBookingBtn: 'अपॉइंटमेंट की पुष्टि करें',
    confirmedHeading: 'अपॉइंटमेंट पक्का हो गया',
    printSlip: 'प्रिंट करें',
    downloadSlip: 'रसीद डाउनलोड करें',
    voiceControls: {
      title: 'मेडीवॉइस सहायक',
      speak: 'बोलें',
      listening: 'सुन रहा है...',
      repeat: 'निर्देश दोहराएं',
      readPage: 'यह पृष्ठ पढ़ें',
      stop: 'आवाज़ रोकें',
      changeLang: 'भाषा बदलें',
      typeFallbackPlaceholder: 'अपनी कोई भी स्वास्थ्य समस्या या डॉक्टर के लिए पूछें...',
      sendText: 'पूछें',
      unsupportedNotice:
        'इस ब्राउज़र में वॉइस पहचान उपलब्ध नहीं है। आप नीचे टाइप कर सकते हैं।',
    },
    examples: [
      { label: 'दांत दर्द', text: 'मुझे चबाते समय दांत में दर्द और झनझनाहट हो रही है।' },
      { label: 'त्वचा में जलन', text: 'मेरे हाथ पर लाल दाने और खुजली हो रही है।' },
      { label: 'आँखों में तकलीफ', text: 'मेरी आँखों में सूखापन और हल्का धुंधलापन है।' },
      { label: 'कान दर्द', text: 'सुबह से कान में दर्द और हल्की आवाज़ आ रही है।' },
      { label: 'जोड़ों का दर्द', text: 'सीढ़ियाँ चढ़ते समय मेरे घुटनों में दर्द होता है।' },
      { label: 'हृदय संबंधी चिंता', text: 'तेज़ चलने पर सीने में हल्का दबाव महसूस हुआ।' },
    ],
    stepGuidance: {
      1: 'चरण 1: अंग्रेजी, तेलुगु या हिंदी चुनें।',
      2: 'चरण 2: अपनी स्वास्थ्य समस्या लिखें या माइक बटन दबाकर बोलें।',
      3: 'चरण 3: अपना जिला और शहर चुनें और डॉक्टर दिखाएं दबाएं।',
      4: 'चरण 4: सत्यापित डॉक्टर चुनें और अपॉइंटमेंट बुक करें।',
      5: 'चरण 5: तारीख, समय स्लॉट चुनें और अपना नाम व फोन नंबर डालकर पुष्टि करें।',
    },
  },
};
