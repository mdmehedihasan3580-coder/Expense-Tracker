import React, { createContext, useContext, useEffect, useState } from 'react';
import { IS_PERSONAL_EDITION } from '../config/edition';
import { ExpenseCategory, PaymentMethod } from '../types/expense';

export type Language = 'bn' | 'en';

const STORAGE_KEY = 'hishabkhata_lang';

export interface Translations {
  brand: string;
  tagline: string;
  currencyUnit: string;
  scope: {
    label: string;
    personal: string;
    business: string;
    both: string;
    bothShort: string;
    personalSubtitle: string;
    businessSubtitle: string;
    bothSubtitle: string;
    cycleTooltip: string;
  };
  nav: {
    home: string;
    stats: string;
    categories: string;
    debts: string;
    settings: string;
  };
  greeting: {
    morning: string;
    noon: string;
    afternoon: string;
    evening: string;
    night: string;
    subtitlePersonal: string;
    subtitleBusiness: string;
    subtitleBoth: string;
    motivationalLine1: string;
    motivationalLine2: string;
  };
  auth: {
    signIn: string;
    signingIn: string;
    wait: string;
    continueWithGoogle: string;
    heroTitle: string;
    heroSubtitle: string;
    featuresHeading: string;
    features: {
      quickEntryTitle: string;
      quickEntryDesc: string;
      analyticsTitle: string;
      analyticsDesc: string;
      budgetTitle: string;
      budgetDesc: string;
      cloudTitle: string;
      cloudDesc: string;
    };
    footerLeft: string;
    footerRight: string;
    popupClosed: string;
    popupBlocked: string;
    signInError: string;
    minimalSubtitle: string;
    loginWithGoogle: string;
    loginWithEmail: string;
    createAccountBtn: string;
    switchToSignUp: string;
    switchToSignIn: string;
    forgotPassword: string;
    sendResetBtn: string;
    backToSignIn: string;
    nameLabel: string;
    namePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    orDivider: string;
    startLocalDrive: string;
    localDriveHint: string;
    backToApp: string;
    resetSent: string;
    verifyTitle: string;
    verifyDesc: string;
    verifyCheckBtn: string;
    resendVerifyBtn: string;
    verifySent: string;
    emailNotVerifiedYet: string;
    errInvalidEmail: string;
    errWeakPassword: string;
    errWrongCredentials: string;
    errEmailInUse: string;
    errEmailNotEnabled: string;
    errOffline: string;
  };
  header: {
    selectMonth: string;
    addExpense: string;
    addIncome: string;
    searchPlaceholder: string;
    signOut: string;
    languageLabel: string;
  };
  balanceCard: {
    availableBalance: string;
    thisWeekSuffix: string;
    totalIncome: string;
    totalExpense: string;
  };
  charts: {
    expenseOverview: string;
    topCategories: string;
    seeAll: string;
    noData: string;
    range7D: string;
    range30D: string;
    range90D: string;
    budgetStatusTitle: string;
    budgetUsed: (pct: string) => string;
    budgetLimit: string;
    remaining: string;
    exceeded: string;
    notSet: string;
  };
  ledger: {
    recentTitle: string;
    fullTitle: string;
    summary: (count: string, total: string) => string;
    exportCsv: string;
    seeAll: string;
    searchPlaceholder: string;
    searchLabel: string;
    allTypes: string;
    typeExpense: string;
    typeIncome: string;
    typeTransfer: string;
    typeAllowance: string;
    allowanceRoute: string;
    allCategories: string;
    allMethods: string;
    emptyAllTitle: string;
    emptyFilteredTitle: string;
    emptyAllDesc: string;
    emptyFilteredDesc: string;
    addFirst: string;
    seedSamples: string;
    seeding: string;
    colDate: string;
    colTitle: string;
    colCategory: string;
    colMethod: string;
    colAmount: string;
    colActions: string;
    confirmDelete: string;
    deleting: string;
    cancel: string;
    deleteBtn: string;
    editBtn: string;
    today: string;
    yesterday: string;
  };
  modal: {
    addTitle: string;
    addExpenseTitle: string;
    addIncomeTitle: string;
    editExpenseTitle: string;
    editIncomeTitle: string;
    editTitle: string;
    close: string;
    scopeLabel: string;
    typeLabel: string;
    typeExpense: string;
    typeIncome: string;
    amountLabel: string;
    categoryLabel: string;
    dateLabel: string;
    timeLabel: string;
    methodLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    saveAdd: string;
    saveEdit: string;
    saving: string;
    nextBtn: string;
    backBtn: string;
    stepIndicator: (step: string, total: string) => string;
    step1Title: string;
    step2Title: string;
    step3Title: string;
    errAmount: string;
    errDate: string;
    errGeneric: string;
  };
  chooser: {
    title: string;
    subtitle: string;
    expenseTitle: string;
    expenseDesc: string;
    incomeTitle: string;
    incomeDesc: string;
    transferTitle: string;
    transferDesc: string;
  };
  transfer: {
    addTitle: string;
    editTitle: string;
    modeTransfer: string;
    modeAllowance: string;
    fromLabel: string;
    toLabel: string;
    allowanceTitle: string;
    allowanceDesc: string;
    allowanceSourceLabel: string;
    allowanceTargetLabel: string;
    allowanceSameWalletHint: string;
    allowanceSaveBtn: string;
    swapLabel: string;
    availablePrefix: string;
    saveBtn: string;
    saveEditBtn: string;
    errSameWallet: string;
  };
  debts: {
    sectionTitle: string;
    sectionSubtitle: string;
    manageBtn: string;
    backHome: string;
    pageTitle: string;
    pageSubtitle: string;
    addDebtBtn: string;
    addDealBtn: string;
    addPersonBtn: string;
    buyBtn: string;
    sellBtn: string;
    kpiTotalBalance: string;
    kpiReceivable: string;
    kpiPayable: string;
    kpiNet: string;
    kpiProfit: string;
    profitRealized: string;
    profitPending: string;
    viewEntries: string;
    viewPeople: string;
    filterAll: string;
    filterReceivable: string;
    filterPayable: string;
    filterSettled: string;
    searchPlaceholder: string;
    emptyTitle: string;
    emptyDesc: string;
    dirReceivable: string;
    dirPayable: string;
    statusOpen: string;
    statusPartial: string;
    statusSettled: string;
    totalLabel: string;
    paidLabel: string;
    dueLabel: string;
    costLabel: string;
    sellLabel: string;
    profitLabel: string;
    collectBtn: string;
    payBackBtn: string;
    historyBtn: string;
    noHistory: string;
    walletUpdatedTag: string;
    personReceivableDue: string;
    personPayableDue: string;
    personNetLabel: string;
    entriesCount: (n: string) => string;
    viewPersonEntries: string;
    modalAddTitle: string;
    tabReceivable: string;
    tabPayable: string;
    tabDeal: string;
    personLabelReceivable: string;
    personLabelPayable: string;
    personPlaceholder: string;
    itemLabel: string;
    itemPlaceholder: string;
    amountLabel: string;
    costOptionalLabel: string;
    costOptionalPlaceholder: string;
    linkPayableLabel: string;
    linkPayableNone: string;
    fundingLabel: string;
    fundingCreditReceivable: string;
    fundingWalletReceivable: string;
    fundingCreditPayable: string;
    fundingWalletPayable: string;
    dealSupplierSection: string;
    dealCustomerSection: string;
    supplierLabel: string;
    buyCostLabel: string;
    customerLabel: string;
    sellPriceLabel: string;
    dealSupplierCredit: string;
    dealSupplierWallet: string;
    dealCustomerCredit: string;
    dealCustomerWallet: string;
    dealProfitPreview: string;
    saveDebtBtn: string;
    saveDealBtn: string;
    settleCollectTitle: string;
    settlePayTitle: string;
    remainingDueLabel: string;
    settleAmountLabel: string;
    affectWalletLabel: string;
    confirmSettleBtn: string;
    confirmDeleteDebt: string;
    errPerson: string;
    errItem: string;
    errAmount: string;
    errSettleAmount: string;
  };
  businessTrade: {
    buyTitle: string;
    sellTitle: string;
    buyFabLabel: string;
    sellFabLabel: string;
    whatBoughtLabel: string;
    whatSoldLabel: string;
    unipinLabel: string;
    unipinDesc: string;
    diamondLabel: string;
    diamondDesc: string;
    subscriptionLabel: string;
    subscriptionDesc: string;
    otherLabel: string;
    otherDesc: string;
    customItemPlaceholder: string;
    paymentTypeLabel: string;
    modeCredit: string;
    modeWallet: string;
    personSelectLabel: string;
    personOptionalHint: string;
    personRequiredHint: string;
    buyCostOptionalLabel: string;
    buyCostPlaceholder: string;
    saveBuyBtn: string;
    saveSellBtn: string;
    errCustomItem: string;
    errCreditPerson: string;
  };
  personModal: {
    title: string;
    nameLabel: string;
    namePlaceholder: string;
    roleLabel: string;
    roleCustomer: string;
    roleSupplier: string;
    roleBoth: string;
    phoneLabel: string;
    phonePlaceholder: string;
    saveBtn: string;
    errName: string;
  };
  settings: {
    title: string;
    subtitle: string;
    nameLabel: string;
    personalBudgetLabel: string;
    businessBudgetLabel: string;
    languageSectionTitle: string;
    languageSectionDesc: string;
    modeSectionTitle: string;
    modeSectionDesc: string;
    modeBoth: string;
    modeBothDesc: string;
    modePersonal: string;
    modePersonalDesc: string;
    modeBusiness: string;
    modeBusinessDesc: string;
    subtitleSinglePersonal: string;
    subtitleSingleBusiness: string;
    savedNotice: string;
    saveBtn: string;
    saving: string;
    accountTitle: string;
    connectedEmail: string;
    errName: string;
    errBudget: string;
    errSave: string;
    storageSectionTitle: string;
    storageCloudDesc: string;
    storageLocalDesc: string;
    connectGoogleBtn: string;
    exportBackupBtn: string;
    backupSavedDocs: string;
    backupSavedDownload: string;
    migratingNotice: string;
    localUserLabel: string;
    switchAuthLabel: string;
  };
  errorBoundary: {
    title: string;
    message: string;
    retry: string;
  };
  common: {
    loading: string;
    loadError: string;
    defaultUser: string;
  };
  categories: Record<ExpenseCategory, string>;
  paymentMethods: Record<PaymentMethod, string>;
  wallets: {
    title: string;
    subtitle: string;
    totalLabel: string;
    inLabel: string;
    outLabel: string;
  };
}

const bn: Translations = {
  brand: 'হিসাবখাতা',
  tagline: 'হিসাব রাখুন। নিয়ন্ত্রণ করুন। সঞ্চয় করুন।',
  currencyUnit: '৳',
  scope: {
    label: 'খাতার ধরন পরিবর্তন করুন',
    personal: 'ব্যক্তিগত',
    business: 'ব্যবসা',
    both: 'উভয় (বোথ)',
    bothShort: 'বোথ',
    personalSubtitle: 'ব্যক্তিগত হিসাব',
    businessSubtitle: 'ব্যবসায়িক হিসাব',
    bothSubtitle: 'ব্যক্তিগত ও ব্যবসা একসাথে',
    cycleTooltip: 'ক্লিক করে পরিবর্তন করুন: ব্যক্তিগত → ব্যবসা → বোথ',
  },
  nav: {
    home: 'হোম',
    stats: 'পরিসংখ্যান',
    categories: 'ক্যাটাগরি',
    debts: 'বিজনেস',
    settings: 'সেটিংস',
  },
  greeting: {
    morning: 'শুভ সকাল!',
    noon: 'শুভ দুপুর!',
    afternoon: 'শুভ বিকাল!',
    evening: 'শুভ সন্ধ্যা!',
    night: 'শুভ রাত্রি!',
    subtitlePersonal: 'আজকের ব্যক্তিগত আয়-ব্যয়ের সংক্ষিপ্ত চিত্র দেখুন।',
    subtitleBusiness: 'আজকের ব্যবসার আয়-ব্যয়ের সংক্ষিপ্ত চিত্র দেখুন।',
    subtitleBoth: 'ব্যক্তিগত ও ব্যবসার সম্মিলিত হিসাব এবং ব্যাংক ব্যালেন্স দেখুন।',
    motivationalLine1: 'ছোট ছোট পদক্ষেপ।',
    motivationalLine2: 'বড় সঞ্চয়।',
  },
  auth: {
    signIn: 'সাইন ইন',
    signingIn: 'প্রবেশ করছে...',
    wait: 'অপেক্ষা করুন...',
    continueWithGoogle: 'Google দিয়ে শুরু করুন',
    heroTitle: 'ব্যক্তিগত ও ব্যবসার হিসাব রাখুন আলাদাভাবে',
    heroSubtitle:
      'নিজের দৈনন্দিন খরচ এবং ব্যবসার আয়-ব্যয়—দুটোই রাখুন এক অ্যাপে। চাইলে আলাদাভাবে কিংবা বোথ মোডে একসাথে দেখুন।',
    featuresHeading: 'মূল সুবিধাসমূহ',
    features: {
      quickEntryTitle: 'ব্যক্তিগত, ব্যবসা ও বোথ সুইচ',
      quickEntryDesc: 'উপরের এক বাটনেই ব্যক্তিগত, ব্যবসা অথবা উভয় হিসাব একসাথে দেখুন।',
      analyticsTitle: 'বাকি ও লাভের হিসাব',
      analyticsDesc: 'কাকে কত বাকি দিলেন, কার কাছে কত দেনা এবং ডিল প্রতি লাভ হিসাব রাখুন।',
      budgetTitle: 'সঠিক ওয়ালেট ও ব্যালেন্স ট্র্যাকিং',
      budgetDesc: 'বিকাশ, নগদ, ক্যাশ ও ব্যাংকের আসল ব্যালেন্স জানুন তাৎক্ষণিক।',
      cloudTitle: 'নিরাপদ ক্লাউড সিঙ্ক',
      cloudDesc: 'মোবাইল ও কম্পিউটার—সব ডিভাইস থেকেই আপনার হিসাব নিরাপদে সংরক্ষিত থাকে।',
    },
    footerLeft: 'হিসাবখাতা — ব্যক্তিগত ও ব্যবসা ট্র্যাকার',
    footerRight: 'বাংলাদেশি টাকা (৳)',
    popupClosed: 'সাইন-ইন পপআপ বন্ধ করা হয়েছে। আবার চেষ্টা করুন।',
    popupBlocked:
      'ব্রাউজার পপআপ ব্লক করেছে। Safari বা ব্রাউজার সেটিংস থেকে পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।',
    signInError: 'Google অ্যাকাউন্ট দিয়ে সাইন-ইন করতে সমস্যা হয়েছে।',
    minimalSubtitle: 'সব ডিভাইসে সিঙ্ক ও ব্যাকআপ রাখতে লগইন করুন অথবা সরাসরি লোকাল ড্রাইভে শুরু করুন।',
    loginWithGoogle: 'Google দিয়ে লগইন',
    loginWithEmail: 'ইমেইল ও পাসওয়ার্ড দিয়ে লগইন',
    createAccountBtn: 'নতুন অ্যাকাউন্ট তৈরি করুন',
    switchToSignUp: 'নতুন অ্যাকাউন্ট খুলতে চান? সাইন আপ করুন',
    switchToSignIn: 'আগেই অ্যাকাউন্ট আছে? লগইন করুন',
    forgotPassword: 'পাসওয়ার্ড ভুলে গেছেন?',
    sendResetBtn: 'রিসেট লিংক পাঠান',
    backToSignIn: 'লগইনে ফিরুন',
    nameLabel: 'আপনার নাম',
    namePlaceholder: 'যেমন: আরিফ রহমান',
    emailLabel: 'ইমেইল ঠিকানা',
    emailPlaceholder: 'name@example.com',
    passwordLabel: 'পাসওয়ার্ড',
    passwordPlaceholder: 'কমপক্ষে ৬ অক্ষর',
    orDivider: 'অথবা',
    startLocalDrive: 'লোকাল ড্রাইভ দিয়ে শুরু করুন',
    localDriveHint: 'ইন্টারনেট বা লগইন ছাড়াই মোবাইলেই সব হিসাব সেভ থাকবে। পরে Google ব্যাকআপ নিতে পারবেন।',
    backToApp: 'লোকাল ড্রাইভে ফিরে যান',
    resetSent: 'আপনার ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।',
    verifyTitle: 'ইমেইল ভেরিফাই করুন',
    verifyDesc: 'নিরাপত্তার জন্য আপনার ইমেইলে একটি ভেরিফিকেশন লিংক পাঠানো হয়েছে। ইনবক্সের লিংকে ক্লিক করে নিচের বাটনে চাপুন।',
    verifyCheckBtn: 'ভেরিফাই করেছি — প্রবেশ করুন',
    resendVerifyBtn: 'আবার ভেরিফিকেশন ইমেইল পাঠান',
    verifySent: 'ভেরিফিকেশন ইমেইল পাঠানো হয়েছে। ইনবক্স বা স্প্যাম ফোল্ডার চেক করুন।',
    emailNotVerifiedYet: 'ইমেইল এখনো ভেরিফাই হয়নি। ইনবক্সের লিংকে ক্লিক করে আবার চেষ্টা করুন।',
    errInvalidEmail: 'সঠিক ইমেইল ঠিকানা লিখুন।',
    errWeakPassword: 'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
    errWrongCredentials: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।',
    errEmailInUse: 'এই ইমেইল দিয়ে আগেই একটি অ্যাকাউন্ট খোলা আছে।',
    errEmailNotEnabled: 'Firebase Console থেকে Email/Password সাইন-ইন চালু করতে হবে।',
    errOffline: 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না। অফলাইনে ব্যবহার করতে লোকাল ড্রাইভ বেছে নিন।',
  },
  header: {
    selectMonth: 'মাস নির্বাচন করুন',
    addExpense: 'খরচ যোগ',
    addIncome: 'আয় যোগ',
    searchPlaceholder: 'লেনদেন খুঁজুন...',
    signOut: 'সাইন আউট',
    languageLabel: 'ভাষা',
  },
  balanceCard: {
    availableBalance: 'বর্তমান ব্যালেন্স',
    thisWeekSuffix: 'এই সপ্তাহে',
    totalIncome: 'মোট আয়',
    totalExpense: 'মোট খরচ',
  },
  charts: {
    expenseOverview: 'খরচের চিত্র',
    topCategories: 'শীর্ষ ক্যাটাগরি',
    seeAll: 'সব দেখুন',
    noData: 'এই সময়ে কোনো খরচের তথ্য নেই।',
    range7D: '৭ দিন',
    range30D: '৩০ দিন',
    range90D: '৯০ দিন',
    budgetStatusTitle: 'মাসিক বাজেট অবস্থা',
    budgetUsed: (pct) => `বাজেটের ${pct}% ব্যবহৃত`,
    budgetLimit: 'মাসিক বাজেট',
    remaining: 'অবশিষ্ট',
    exceeded: 'অতিক্রম',
    notSet: 'নির্ধারিত নয়',
  },
  ledger: {
    recentTitle: 'সাম্প্রতিক লেনদেন',
    fullTitle: 'সকল লেনদেন',
    summary: (count, total) => `${count}টি লেনদেন · মোট ${total}`,
    exportCsv: 'CSV ডাউনলোড',
    seeAll: 'সব দেখুন',
    searchPlaceholder: 'বিবরণ বা নোট দিয়ে খুঁজুন...',
    searchLabel: 'লেনদেন খুঁজুন',
    allTypes: 'সব ধরন',
    typeExpense: 'খরচ',
    typeIncome: 'আয়',
    typeTransfer: 'ট্রান্সফার',
    typeAllowance: 'এলাউন্স',
    allowanceRoute: 'ব্যবসা → ব্যক্তিগত',
    allCategories: 'সব ক্যাটাগরি',
    allMethods: 'সব মাধ্যম',
    emptyAllTitle: 'এখনো কোনো লেনদেন যুক্ত হয়নি',
    emptyFilteredTitle: 'কোনো লেনদেন পাওয়া যায়নি',
    emptyAllDesc:
      'আপনার প্রথম আয় বা খরচ যোগ করুন অথবা নমুনা ডেটা যোগ করে ড্যাশবোর্ডটি দেখুন।',
    emptyFilteredDesc: 'অন্য মাস নির্বাচন করুন অথবা ফিল্টার পরিবর্তন করে দেখুন।',
    addFirst: 'প্রথম লেনদেন যোগ করুন',
    seedSamples: 'নমুনা ডেটা যোগ করুন',
    seeding: 'যোগ হচ্ছে...',
    colDate: 'তারিখ ও সময়',
    colTitle: 'বিবরণ',
    colCategory: 'ক্যাটাগরি',
    colMethod: 'মাধ্যম',
    colAmount: 'পরিমাণ',
    colActions: 'কার্যক্রম',
    confirmDelete: 'নিশ্চিত',
    deleting: 'মুছছে...',
    cancel: 'বাতিল',
    deleteBtn: 'মুছুন',
    editBtn: 'সম্পাদনা',
    today: 'আজ',
    yesterday: 'গতকাল',
  },
  modal: {
    addTitle: 'নতুন লেনদেন',
    addExpenseTitle: 'নতুন খরচ যোগ করুন',
    addIncomeTitle: 'নতুন আয় যোগ করুন',
    editExpenseTitle: 'খরচ সম্পাদনা',
    editIncomeTitle: 'আয় সম্পাদনা',
    editTitle: 'লেনদেন সম্পাদনা',
    close: 'বন্ধ করুন',
    scopeLabel: 'হিসাবের খাতা',
    typeLabel: 'লেনদেনের ধরন',
    typeExpense: 'খরচ',
    typeIncome: 'আয়',
    amountLabel: 'টাকার পরিমাণ (৳)',
    categoryLabel: 'ক্যাটাগরি',
    dateLabel: 'তারিখ',
    timeLabel: 'সময়',
    methodLabel: 'পেমেন্ট মাধ্যম',
    noteLabel: 'বিবরণ / নোট (ঐচ্ছিক)',
    notePlaceholder: 'অতিরিক্ত তথ্য বা বিবরণ লিখুন...',
    saveAdd: 'সংরক্ষণ করুন',
    saveEdit: 'আপডেট করুন',
    saving: 'সংরক্ষণ হচ্ছে...',
    nextBtn: 'পরবর্তী',
    backBtn: 'পেছনে',
    stepIndicator: (step, total) => `ধাপ ${step}/${total}`,
    step1Title: 'অ্যাকাউন্ট ও পরিমাণ',
    step2Title: 'ক্যাটাগরি নির্বাচন',
    step3Title: 'তারিখ, মাধ্যম ও বিবরণ',
    errAmount: '০ এর বেশি সঠিক টাকার পরিমাণ লিখুন।',
    errDate: 'সঠিক তারিখ নির্বাচন করুন।',
    errGeneric: 'সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।',
  },
  chooser: {
    title: 'কী যোগ করতে চান?',
    subtitle: 'খরচ, আয় অথবা এক মাধ্যম থেকে অন্য মাধ্যমে ট্রান্সফার বেছে নিন',
    expenseTitle: 'এক্সপেন্সেস (খরচ)',
    expenseDesc: 'ব্যক্তিগত বা ব্যবসার কোনো খরচ লিখুন',
    incomeTitle: 'ইনকাম (আয়)',
    incomeDesc: 'বেতন, বিক্রি বা যেকোনো জমা লিখুন',
    transferTitle: 'ট্রান্সফার',
    transferDesc: 'ব্যাংক, বিকাশ, নগদ বা নিজের এলাউন্স পাঠান',
  },
  transfer: {
    addTitle: 'টাকা ট্রান্সফার ও এলাউন্স',
    editTitle: 'ট্রান্সফার সম্পাদনা',
    modeTransfer: 'ওয়ালেট ট্রান্সফার',
    modeAllowance: 'নিজেকে এলাউন্স',
    fromLabel: 'ফ্রম (যে মাধ্যম থেকে যাবে)',
    toLabel: 'টু (যে মাধ্যমে জমা হবে)',
    allowanceTitle: 'ব্যবসা থেকে ব্যক্তিগত এলাউন্স',
    allowanceDesc:
      'ব্যবসার টাকা থেকে নিজের খরচের জন্য ব্যক্তিগত খাতায় এলাউন্স নিন। একই ব্যাংক বা ওয়ালেট ব্যবহার করলে সম্মিলিত ব্যাংক ব্যালেন্স একদম ঠিক থাকবে।',
    allowanceSourceLabel: 'ব্যবসার কোন মাধ্যম থেকে',
    allowanceTargetLabel: 'ব্যক্তিগত কোন মাধ্যমে নেবেন',
    allowanceSameWalletHint: 'একই ব্যাংক/বিকাশ হলে দুটিতেই একই মাধ্যম রাখুন',
    allowanceSaveBtn: 'এলাউন্স যোগ করুন',
    swapLabel: 'মাধ্যম অদলবদল করুন',
    availablePrefix: 'ব্যালেন্স',
    saveBtn: 'ট্রান্সফার করুন',
    saveEditBtn: 'আপডেট করুন',
    errSameWallet: 'ফ্রম এবং টু মাধ্যম আলাদা হতে হবে।',
  },
  debts: {
    sectionTitle: 'বিজনেস',
    sectionSubtitle: 'ব্যবসার ব্যালেন্স, বাকি পাওনা ও লাভের সারসংক্ষেপ',
    manageBtn: 'ম্যানেজমেন্ট',
    backHome: 'ড্যাশবোর্ডে ফিরুন',
    pageTitle: 'বিজনেস ম্যানেজমেন্ট',
    pageSubtitle: 'বাই ও সেল, ব্যক্তি অনুযায়ী বাকি এবং লাভের হিসাব রাখুন',
    addDebtBtn: 'নতুন বাকি',
    addDealBtn: 'কেনা-বেচা ডিল',
    addPersonBtn: 'পারসন যোগ',
    buyBtn: 'বাই',
    sellBtn: 'সেল',
    kpiTotalBalance: 'টোটাল ব্যালেন্স',
    kpiReceivable: 'মোট পাবো',
    kpiPayable: 'মোট দেবো',
    kpiNet: 'নিট বাকি অবস্থান',
    kpiProfit: 'প্রফিট',
    profitRealized: 'আদায়কৃত লাভ',
    profitPending: 'অপেক্ষমাণ লাভ',
    viewEntries: 'বাই ও সেল',
    viewPeople: 'ব্যক্তি অনুযায়ী',
    filterAll: 'সব',
    filterReceivable: 'সেল (পাবো)',
    filterPayable: 'বাই (দেবো)',
    filterSettled: 'পরিশোধিত',
    searchPlaceholder: 'পারসন বা পণ্যের নাম লিখুন...',
    emptyTitle: 'এখনো কোনো বাই বা সেল হিসাব নেই',
    emptyDesc:
      'নিচের + বাটন থেকে বাই (লাল) অথবা সেল (সবুজ) যোগ করুন, কিংবা পারসন যোগ করে হিসাব শুরু করুন।',
    dirReceivable: 'সেল (বিক্রি)',
    dirPayable: 'বাই (কেনা)',
    statusOpen: 'বাকি আছে',
    statusPartial: 'আংশিক পরিশোধ',
    statusSettled: 'পরিশোধিত',
    totalLabel: 'মোট',
    paidLabel: 'আদায়/শোধ',
    dueLabel: 'বাকি আছে',
    costLabel: 'কেনা',
    sellLabel: 'বিক্রি',
    profitLabel: 'লাভ',
    collectBtn: 'টাকা পেলাম',
    payBackBtn: 'টাকা দিলাম',
    historyBtn: 'কিস্তি ইতিহাস',
    noHistory: 'এখনো কোনো কিস্তি বা পরিশোধ রেকর্ড নেই।',
    walletUpdatedTag: 'ওয়ালেটে যুক্ত',
    personReceivableDue: 'পাবো বাকি',
    personPayableDue: 'দেবো বাকি',
    personNetLabel: 'নিট হিসাব',
    entriesCount: (n) => `${n}টি হিসাব`,
    viewPersonEntries: 'হিসাব দেখুন',
    modalAddTitle: 'বাকি বা ডিল যোগ করুন',
    tabReceivable: 'বাকি দিলাম (পাবো)',
    tabPayable: 'বাকি নিলাম (দেবো)',
    tabDeal: 'কেনা-বেচা ডিল',
    personLabelReceivable: 'কার কাছে পাবো (ক্রেতা / পারসন)',
    personLabelPayable: 'কার কাছ থেকে নিলাম (সাপ্লায়ার)',
    personPlaceholder: 'নাম লিখুন, যেমন: করিম',
    itemLabel: 'পণ্য বা কাজের বিবরণ',
    itemPlaceholder: 'যেমন: ইউনিপিন',
    amountLabel: 'মোট টাকার পরিমাণ (৳)',
    costOptionalLabel: 'কেনা/খরচের মূল্য (লাভ হিসাবের জন্য, ঐচ্ছিক)',
    costOptionalPlaceholder: 'যেমন: ১০ (না লিখলে খালি রাখুন)',
    linkPayableLabel: 'কার বাকি নেওয়া থেকে বিক্রি হলো? (ঐচ্ছিক)',
    linkPayableNone: 'আলাদা বাকি হিসেবে রাখুন',
    fundingLabel: 'টাকা ও ওয়ালেট কীভাবে চলবে?',
    fundingCreditReceivable: 'বাকিতে বিক্রি / সেবা (টাকা পরে পাবো)',
    fundingWalletReceivable: 'নিজের অ্যাকাউন্ট থেকে টাকা দিয়েছি (ধার)',
    fundingCreditPayable: 'বাকিতে পণ্য/খরচ নিয়েছি (টাকা পরে দেবো)',
    fundingWalletPayable: 'অ্যাকাউন্টে নগদ/ব্যাংক ধার নিয়েছি',
    dealSupplierSection: '১. কার কাছ থেকে কিনলেন (খরচ)',
    dealCustomerSection: '২. কার কাছে বিক্রি করলেন (আয়)',
    supplierLabel: 'সাপ্লায়ারের নাম',
    buyCostLabel: 'কেনা দাম (৳)',
    customerLabel: 'ক্রেতার নাম',
    sellPriceLabel: 'বিক্রির দাম (৳)',
    dealSupplierCredit: 'বাকিতে কিনেছি (দেবো)',
    dealSupplierWallet: 'নিজের অ্যাকাউন্ট থেকে নগদ কিনেছি',
    dealCustomerCredit: 'বাকিতে বিক্রি (পাবো)',
    dealCustomerWallet: 'ক্রেতা নগদ/অ্যাকাউন্টে দিয়েছে',
    dealProfitPreview: 'এই ডিলে নিট লাভ',
    saveDebtBtn: 'বাকি সংরক্ষণ করুন',
    saveDealBtn: 'ডিল ও লাভ সেভ করুন',
    settleCollectTitle: 'বাকি টাকা আদায় (টাকা পেলাম)',
    settlePayTitle: 'বাকি টাকা পরিশোধ (টাকা দিলাম)',
    remainingDueLabel: 'বর্তমানে বাকি আছে',
    settleAmountLabel: 'কত টাকা আদায়/শোধ হলো (৳)',
    affectWalletLabel: 'ওয়ালেট ও ব্যাংক ব্যালেন্স স্বয়ংক্রিয়ভাবে আপডেট করুন',
    confirmSettleBtn: 'নিশ্চিত করুন',
    confirmDeleteDebt: 'এই হিসাব ও এর লেনদেন মুছে ফেলবেন?',
    errPerson: 'পারসন বা ক্লায়েন্টের নাম লিখুন।',
    errItem: 'পণ্য বা বিবরণ লিখুন।',
    errAmount: '০ এর বেশি সঠিক পরিমাণ লিখুন।',
    errSettleAmount: 'বাকি টাকার চেয়ে বেশি পরিমাণ দেওয়া যাবে না।',
  },
  businessTrade: {
    buyTitle: 'নতুন বাই (কেনা)',
    sellTitle: 'নতুন সেল (বিক্রি)',
    buyFabLabel: 'বাই (কেনা)',
    sellFabLabel: 'সেল (বিক্রি)',
    whatBoughtLabel: 'কী কিনলেন?',
    whatSoldLabel: 'কী বিক্রি করলেন?',
    unipinLabel: 'ইউনিপিন (UniPin)',
    unipinDesc: 'ডিজিটাল গেম ভাউচার ও পিন',
    diamondLabel: 'ডায়মন্ড (Diamond)',
    diamondDesc: 'গেম টপ-আপ ও ডায়মন্ড',
    subscriptionLabel: 'সাবস্ক্রিপশন',
    subscriptionDesc: 'অ্যাপ, ওটিটি ও মেম্বারশিপ',
    otherLabel: 'অন্যান্য',
    otherDesc: 'অন্য কোনো পণ্য বা খরচ',
    customItemPlaceholder: 'কী কিনছেন বা বিক্রি করছেন তা লিখুন...',
    paymentTypeLabel: 'লেনদেনের ধরন',
    modeCredit: 'বাকিতে',
    modeWallet: 'নগদ / অ্যাকাউন্ট',
    personSelectLabel: 'পারসন / ক্লায়েন্টের নাম',
    personOptionalHint: 'নগদে হলে নাম দেওয়া ঐচ্ছিক, বা নিচ থেকে বেছে নিন',
    personRequiredHint: 'বাকিতে হলে পারসনের নাম লিখুন বা বেছে নিন',
    buyCostOptionalLabel: 'কেনা খরচ (লাভ হিসাবের জন্য, ঐচ্ছিক)',
    buyCostPlaceholder: 'যেমন: ৪০০',
    saveBuyBtn: 'বাই সংরক্ষণ করুন',
    saveSellBtn: 'সেল সংরক্ষণ করুন',
    errCustomItem: 'অন্যান্য পণ্যের নাম লিখুন।',
    errCreditPerson: 'বাকির জন্য পারসনের নাম দিন।',
  },
  personModal: {
    title: 'নতুন পারসন যোগ করুন',
    nameLabel: 'পারসনের নাম',
    namePlaceholder: 'যেমন: করিম আহমেদ',
    roleLabel: 'ধরন',
    roleCustomer: 'ক্রেতা / ক্লায়েন্ট',
    roleSupplier: 'সাপ্লায়ার',
    roleBoth: 'উভয়',
    phoneLabel: 'মোবাইল নম্বর (ঐচ্ছিক)',
    phonePlaceholder: 'যেমন: 017...',
    saveBtn: 'পারসন সেভ করুন',
    errName: 'পারসনের নাম লিখুন।',
  },
  settings: {
    title: 'মাসিক বাজেট ও প্রোফাইল',
    subtitle:
      'ব্যক্তিগত ও ব্যবসা—উভয় খাতার জন্য আলাদা মাসিক খরচের সীমা নির্ধারণ করুন।',
    nameLabel: 'আপনার নাম',
    personalBudgetLabel: 'ব্যক্তিগত মাসিক বাজেট (৳)',
    businessBudgetLabel: 'ব্যবসায়িক মাসিক বাজেট (৳)',
    languageSectionTitle: 'অ্যাপের ভাষা',
    languageSectionDesc: 'যেকোনো সময় বাংলা বা English ভাষায় পরিবর্তন করুন।',
    modeSectionTitle: 'মোড',
    modeSectionDesc: 'ব্যক্তিগত, ব্যবসা অথবা উভয় হিসাব একসাথে ব্যবহার করুন।',
    modeBoth: 'বোথ (উভয়)',
    modeBothDesc: 'উপরে এক বাটনে ব্যক্তিগত, ব্যবসা ও বোথ—তিনটাই পরিবর্তন করা যাবে',
    modePersonal: 'পার্সোনাল (ব্যক্তিগত)',
    modePersonalDesc: 'শুধুমাত্র নিজের ব্যক্তিগত আয়-ব্যয়ের হিসাব চলবে',
    modeBusiness: 'বিজনেস (ব্যবসা)',
    modeBusinessDesc: 'শুধুমাত্র ব্যবসার আয়-ব্যয়ের হিসাব চলবে',
    subtitleSinglePersonal: 'ব্যক্তিগত হিসাবের জন্য মাসিক বাজেটের সীমা নির্ধারণ করুন।',
    subtitleSingleBusiness: 'ব্যবসায়িক হিসাবের জন্য মাসিক বাজেটের সীমা নির্ধারণ করুন।',
    savedNotice: 'সংরক্ষিত হয়েছে',
    saveBtn: 'সংরক্ষণ করুন',
    saving: 'সংরক্ষণ হচ্ছে...',
    accountTitle: 'অ্যাকাউন্ট',
    connectedEmail: 'সংযুক্ত ইমেইল',
    errName: 'আপনার নাম লিখুন।',
    errBudget: 'সঠিক মাসিক বাজেটের পরিমাণ লিখুন।',
    errSave: 'সেটিংস সংরক্ষণ করা যায়নি।',
    storageSectionTitle: 'ডেটা স্টোরেজ ও ব্যাকআপ',
    storageCloudDesc: 'অ্যাকাউন্টে ক্লাউড সিঙ্ক চালু আছে এবং ফোনেও অফলাইন ব্যাকআপ জমা থাকছে। নেট না থাকলেও এন্ট্রি সেভ হবে ও নেট এলে সিঙ্ক হয়ে যাবে।',
    storageLocalDesc: 'লোকাল ড্রাইভ মোড — সব হিসাব শুধু এই ফোনের ভেতরের ফাইলে সংরক্ষিত আছে।',
    connectGoogleBtn: 'Google / ইমেইল দিয়ে ব্যাকআপ ও সিঙ্ক চালু করুন',
    exportBackupBtn: 'ডিভাইসে ব্যাকআপ ফাইল সেভ করুন',
    backupSavedDocs: 'Documents/HishabKhata ফোল্ডারে ব্যাকআপ ফাইল সেভ হয়েছে।',
    backupSavedDownload: 'ব্যাকআপ ফাইল সেভ হয়েছে।',
    migratingNotice: 'লোকাল ড্রাইভের হিসাব আপনার অ্যাকাউন্টে সিঙ্ক হচ্ছে...',
    localUserLabel: 'লোকাল ড্রাইভ (অফলাইন)',
    switchAuthLabel: 'অ্যাকাউন্ট যুক্ত করুন',
  },
  errorBoundary: {
    title: 'সমস্যা হয়েছে',
    message: 'তথ্য লোড বা সংরক্ষণ করার সময় একটি ত্রুটি ঘটেছে। অনুগ্রহ করে পৃষ্ঠাটি রিলোড করুন।',
    retry: 'আবার চেষ্টা করুন',
  },
  common: {
    loading: 'লোড হচ্ছে...',
    loadError: 'তথ্য লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে পৃষ্ঠাটি রিলোড করুন।',
    defaultUser: 'ব্যবহারকারী',
  },
  categories: {
    food: 'খাবার ও ডাইনিং',
    shopping: 'কেনাকাটা / মালামাল',
    internet_bill: 'ইন্টারনেট বিল',
    electricity_bill: 'বিদ্যুৎ বিল',
    rent: 'বাসা ভাড়া',
    commute: 'দৈনিক যাতায়াত ও ভাড়া',
    travel: 'ভ্রমণ ও ট্যুর',
    event: 'ইভেন্ট ও অনুষ্ঠান',
    housing: 'ভাড়া ও ইউটিলিটি',
    transport: 'যাতায়াত ও ডেলিভারি',
    health: 'স্বাস্থ্য',
    education: 'শিক্ষা / প্রশিক্ষণ',
    entertainment: 'বিনোদন / প্রচারণা',
    other: 'অন্যান্য',
    salary: 'বেতন',
    freelance: 'ফ্রিল্যান্সিং',
    business: 'ব্যবসায়িক বিক্রি',
    unipin: 'ইউনিপিন',
    diamond: 'ডায়মন্ড',
    subscription: 'সাবস্ক্রিপশন',
    investment: 'বিনিয়োগ',
    gift: 'বোনাস / কমিশন',
    other_income: 'অন্যান্য আয়',
    transfer: 'ট্রান্সফার',
  },
  paymentMethods: {
    cash: 'ক্যাশ (Cash)',
    bkash: 'বিকাশ (bKash)',
    nagad: 'নগদ (Nagad)',
    card: 'কার্ড (Card)',
    bank: 'ব্যাংক (Bank)',
  },
  wallets: {
    title: 'কোথায় কত টাকা আছে',
    subtitle: 'প্রতিটি মাধ্যমের বর্তমান ব্যালেন্স (জমা থেকে খরচ বাদ দিয়ে)',
    totalLabel: 'মোট ব্যালেন্স',
    inLabel: 'জমা',
    outLabel: 'খরচ',
  },
};

const en: Translations = {
  brand: 'Expense Track',
  tagline: 'Track. Manage. Save.',
  currencyUnit: '৳',
  scope: {
    label: 'Cycle view scope',
    personal: 'Personal',
    business: 'Business',
    both: 'Both',
    bothShort: 'Both',
    personalSubtitle: 'Personal Ledger',
    businessSubtitle: 'Business Ledger',
    bothSubtitle: 'Personal & Business Combined',
    cycleTooltip: 'Click to cycle: Personal → Business → Both',
  },
  nav: {
    home: 'Home',
    stats: 'Stats',
    categories: 'Categories',
    debts: 'Business',
    settings: 'Settings',
  },
  greeting: {
    morning: 'Good Morning!',
    noon: 'Good Afternoon!',
    afternoon: 'Good Afternoon!',
    evening: 'Good Evening!',
    night: 'Good Night!',
    subtitlePersonal: "Here's your personal expense overview for today.",
    subtitleBusiness: "Here's your business cashflow overview for today.",
    subtitleBoth: 'Combined Personal & Business cashflow with your real shared wallet balances.',
    motivationalLine1: 'Small steps.',
    motivationalLine2: 'Big savings.',
  },
  auth: {
    signIn: 'Sign In',
    signingIn: 'Signing in...',
    wait: 'Please wait...',
    continueWithGoogle: 'Continue with Google',
    heroTitle: 'Personal & Business finances, neatly connected.',
    heroSubtitle:
      'Cycle between Personal, Business, and combined Both views with one tap. Track shared wallets, owner allowance, credit due, and deal profit.',
    featuresHeading: 'Built for both sides of your life',
    features: {
      quickEntryTitle: '3-Way Scope Switch',
      quickEntryDesc: 'One tap cycles Personal, Business, and combined Both views.',
      analyticsTitle: 'Debts & Profit Tracker',
      analyticsDesc: 'Track credit sales, supplier payables, collections, and net profit.',
      budgetTitle: 'Shared Wallet Accuracy',
      budgetDesc: 'Use one bank across Business & Personal and send owner allowances cleanly.',
      cloudTitle: 'Synced Across Devices',
      cloudDesc: 'Your financial records stay securely synced to your Google account.',
    },
    footerLeft: 'Expense Track — Personal & Business Finance',
    footerRight: 'Currency in BDT (৳)',
    popupClosed: 'Sign-in window was closed. Please try again.',
    popupBlocked:
      'Popup was blocked by your browser. Please allow popups in browser/Safari settings and try again.',
    signInError: 'Unable to sign in with Google. Please try again.',
    minimalSubtitle: 'Sign in to sync and back up across devices, or start offline on Local Drive.',
    loginWithGoogle: 'Login with Google',
    loginWithEmail: 'Login with Email & Password',
    createAccountBtn: 'Create Account',
    switchToSignUp: 'New here? Create an account',
    switchToSignIn: 'Already have an account? Sign in',
    forgotPassword: 'Forgot password?',
    sendResetBtn: 'Send Reset Link',
    backToSignIn: 'Back to sign in',
    nameLabel: 'Your Name',
    namePlaceholder: 'e.g. Arif Rahman',
    emailLabel: 'Email',
    emailPlaceholder: 'name@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 6 characters',
    orDivider: 'or',
    startLocalDrive: 'Start with Local Drive',
    localDriveHint: 'Saves directly on your device without login or internet. Connect Google anytime later.',
    backToApp: 'Back to Local Drive',
    resetSent: 'Password reset link sent to your email.',
    verifyTitle: 'Verify your email',
    verifyDesc: 'We sent a verification link to your inbox. Open the link, then tap Continue below.',
    verifyCheckBtn: "I've Verified — Continue",
    resendVerifyBtn: 'Resend Verification Email',
    verifySent: 'Verification email sent. Please check your inbox or spam folder.',
    emailNotVerifiedYet: 'Email is not verified yet. Please click the verification link in your inbox first.',
    errInvalidEmail: 'Please enter a valid email address.',
    errWeakPassword: 'Password must be at least 6 characters.',
    errWrongCredentials: 'Incorrect email or password.',
    errEmailInUse: 'An account with this email already exists.',
    errEmailNotEnabled: 'Please enable Email/Password sign-in in Firebase Console.',
    errOffline: 'No internet connection. Choose Local Drive to continue offline.',
  },
  header: {
    selectMonth: 'Select month',
    addExpense: 'Add Expense',
    addIncome: 'Add Income',
    searchPlaceholder: 'Search transactions...',
    signOut: 'Sign Out',
    languageLabel: 'Language',
  },
  balanceCard: {
    availableBalance: 'Available Balance',
    thisWeekSuffix: 'this week',
    totalIncome: 'Total Income',
    totalExpense: 'Total Expense',
  },
  charts: {
    expenseOverview: 'Expense Overview',
    topCategories: 'Top Categories',
    seeAll: 'See All',
    noData: 'No expenses recorded in this period.',
    range7D: '7D',
    range30D: '30D',
    range90D: '90D',
    budgetStatusTitle: 'Monthly Budget Status',
    budgetUsed: (pct) => `${pct}% of budget used`,
    budgetLimit: 'Monthly Limit',
    remaining: 'Remaining',
    exceeded: 'Exceeded',
    notSet: 'Not set',
  },
  ledger: {
    recentTitle: 'Recent Transactions',
    fullTitle: 'All Transactions',
    summary: (count, total) => `${count} items · Net ${total}`,
    exportCsv: 'Export CSV',
    seeAll: 'See All',
    searchPlaceholder: 'Search transactions...',
    searchLabel: 'Search transactions',
    allTypes: 'All types',
    typeExpense: 'Expense',
    typeIncome: 'Income',
    typeTransfer: 'Transfer',
    typeAllowance: 'Allowance',
    allowanceRoute: 'Business → Personal',
    allCategories: 'All categories',
    allMethods: 'All methods',
    emptyAllTitle: 'No transactions yet',
    emptyFilteredTitle: 'No matching transactions found',
    emptyAllDesc:
      'Add your first income or expense entry for this ledger, or load sample transactions to preview.',
    emptyFilteredDesc: 'Try selecting another month or clearing your filters.',
    addFirst: 'Add First Transaction',
    seedSamples: 'Load Sample Data',
    seeding: 'Adding...',
    colDate: 'Date & Time',
    colTitle: 'Description',
    colCategory: 'Category',
    colMethod: 'Method',
    colAmount: 'Amount',
    colActions: 'Actions',
    confirmDelete: 'Delete',
    deleting: 'Deleting...',
    cancel: 'Cancel',
    deleteBtn: 'Delete',
    editBtn: 'Edit',
    today: 'Today',
    yesterday: 'Yesterday',
  },
  modal: {
    addTitle: 'New Transaction',
    addExpenseTitle: 'Add Expense',
    addIncomeTitle: 'Add Income',
    editExpenseTitle: 'Edit Expense',
    editIncomeTitle: 'Edit Income',
    editTitle: 'Edit Transaction',
    close: 'Close',
    scopeLabel: 'Account',
    typeLabel: 'Type',
    typeExpense: 'Expense',
    typeIncome: 'Income',
    amountLabel: 'Amount (৳)',
    categoryLabel: 'Category',
    dateLabel: 'Date',
    timeLabel: 'Time',
    methodLabel: 'Payment Method',
    noteLabel: 'Description / Note (Optional)',
    notePlaceholder: 'Optional details or description...',
    saveAdd: 'Save',
    saveEdit: 'Save Changes',
    saving: 'Saving...',
    nextBtn: 'Next',
    backBtn: 'Back',
    stepIndicator: (step, total) => `Step ${step} of ${total}`,
    step1Title: 'Account & Amount',
    step2Title: 'Select Category',
    step3Title: 'Date, Method & Description',
    errAmount: 'Enter a valid amount greater than 0.',
    errDate: 'Please select a valid date.',
    errGeneric: 'Could not save transaction. Please try again.',
  },
  chooser: {
    title: 'What would you like to add?',
    subtitle: 'Record an expense, income, or transfer between wallets',
    expenseTitle: 'Expenses',
    expenseDesc: 'Log a personal or business expense',
    incomeTitle: 'Income',
    incomeDesc: 'Record salary, sales, or incoming funds',
    transferTitle: 'Transfer',
    transferDesc: 'Move money between wallets or send self-allowance',
  },
  transfer: {
    addTitle: 'Transfer & Allowance',
    editTitle: 'Edit Transfer',
    modeTransfer: 'Wallet Transfer',
    modeAllowance: 'Self Allowance',
    fromLabel: 'Transfer From',
    toLabel: 'Transfer To',
    allowanceTitle: 'Business to Personal Allowance',
    allowanceDesc:
      'Draw an allowance from Business funds into your Personal balance. Using the same wallet keeps your combined Bank/bKash balance exact.',
    allowanceSourceLabel: 'From Business Wallet',
    allowanceTargetLabel: 'To Personal Wallet',
    allowanceSameWalletHint: 'Keep both identical if sharing the same Bank/bKash',
    allowanceSaveBtn: 'Send Allowance',
    swapLabel: 'Swap wallets',
    availablePrefix: 'Balance',
    saveBtn: 'Transfer Now',
    saveEditBtn: 'Save Changes',
    errSameWallet: 'From and To wallets must be different.',
  },
  debts: {
    sectionTitle: 'Business',
    sectionSubtitle: 'Business total balance, customer receivables & profit',
    manageBtn: 'Manage',
    backHome: 'Back to Dashboard',
    pageTitle: 'Business Management',
    pageSubtitle: 'Track Buy & Sell, customer credit by person, and business profit',
    addDebtBtn: 'New Debt',
    addDealBtn: 'Buy-Sell Deal',
    addPersonBtn: 'Add Person',
    buyBtn: 'Buy',
    sellBtn: 'Sell',
    kpiTotalBalance: 'Total Balance',
    kpiReceivable: 'Total Receivable',
    kpiPayable: 'Total Payable',
    kpiNet: 'Net Debt Position',
    kpiProfit: 'Profit',
    profitRealized: 'Realized Profit',
    profitPending: 'Pending Profit',
    viewEntries: 'Buy & Sell',
    viewPeople: 'By Person',
    filterAll: 'All',
    filterReceivable: 'Sell (Receivable)',
    filterPayable: 'Buy (Payable)',
    filterSettled: 'Settled',
    searchPlaceholder: 'Search person or item...',
    emptyTitle: 'No business buy/sell records yet',
    emptyDesc:
      'Tap + below to record a Buy (Red) or Sell (Green), or add a Person to start tracking credit.',
    dirReceivable: 'Sell',
    dirPayable: 'Buy',
    statusOpen: 'Credit Due',
    statusPartial: 'Partial',
    statusSettled: 'Settled',
    totalLabel: 'Total',
    paidLabel: 'Settled',
    dueLabel: 'Remaining',
    costLabel: 'Buy',
    sellLabel: 'Sell',
    profitLabel: 'Profit',
    collectBtn: 'Collect Payment',
    payBackBtn: 'Pay Back',
    historyBtn: 'Installments',
    noHistory: 'No repayments recorded yet.',
    walletUpdatedTag: 'Synced to wallet',
    personReceivableDue: 'Receivable',
    personPayableDue: 'Payable',
    personNetLabel: 'Net Balance',
    entriesCount: (n) => `${n} records`,
    viewPersonEntries: 'View entries',
    modalAddTitle: 'Record Debt or Deal',
    tabReceivable: 'Receivable (Given)',
    tabPayable: 'Payable (Taken)',
    tabDeal: 'Buy-Sell Deal',
    personLabelReceivable: 'Customer / Person Name',
    personLabelPayable: 'Supplier / Person Name',
    personPlaceholder: 'e.g. Rahim',
    itemLabel: 'Item or Description',
    itemPlaceholder: 'e.g. UniPin',
    amountLabel: 'Total Amount (৳)',
    costOptionalLabel: 'Purchase Cost (Optional, for Profit)',
    costOptionalPlaceholder: 'e.g. 10 (leave blank if N/A)',
    linkPayableLabel: 'Link to a Supplier Payable? (Optional)',
    linkPayableNone: 'Standalone credit entry',
    fundingLabel: 'Wallet Impact',
    fundingCreditReceivable: 'Sold on credit (no wallet cash moved yet)',
    fundingWalletReceivable: 'Paid out from my wallet/bank now',
    fundingCreditPayable: 'Bought on credit (will pay later)',
    fundingWalletPayable: 'Borrowed cash/bank into my wallet now',
    dealSupplierSection: '1. Supplier / Purchase (Cost)',
    dealCustomerSection: '2. Customer / Sale (Revenue)',
    supplierLabel: 'Supplier Name',
    buyCostLabel: 'Buy Cost (৳)',
    customerLabel: 'Customer Name',
    sellPriceLabel: 'Sell Price (৳)',
    dealSupplierCredit: 'Bought on credit (Payable)',
    dealSupplierWallet: 'Paid from my wallet/bank',
    dealCustomerCredit: 'Sold on credit (Receivable)',
    dealCustomerWallet: 'Customer paid upfront',
    dealProfitPreview: 'Net Deal Profit',
    saveDebtBtn: 'Save Debt Record',
    saveDealBtn: 'Save Deal & Profit',
    settleCollectTitle: 'Collect Debt Payment',
    settlePayTitle: 'Pay Back Debt',
    remainingDueLabel: 'Remaining Due',
    settleAmountLabel: 'Payment Amount (৳)',
    affectWalletLabel: 'Automatically update wallet & bank balance',
    confirmSettleBtn: 'Confirm Payment',
    confirmDeleteDebt: 'Delete this record and its linked transactions?',
    errPerson: 'Please enter a person name.',
    errItem: 'Please enter an item or description.',
    errAmount: 'Enter a valid amount greater than 0.',
    errSettleAmount: 'Payment cannot exceed remaining due.',
  },
  businessTrade: {
    buyTitle: 'Buy (Purchase)',
    sellTitle: 'Sell (Revenue)',
    buyFabLabel: 'Buy',
    sellFabLabel: 'Sell',
    whatBoughtLabel: 'What did you buy?',
    whatSoldLabel: 'What did you sell?',
    unipinLabel: 'UniPin',
    unipinDesc: 'Digital game voucher & PIN',
    diamondLabel: 'Diamond',
    diamondDesc: 'Game top-up & diamonds',
    subscriptionLabel: 'Subscription',
    subscriptionDesc: 'Apps, OTT & memberships',
    otherLabel: 'Other',
    otherDesc: 'Custom item or expense',
    customItemPlaceholder: 'Enter item name...',
    paymentTypeLabel: 'Payment Type',
    modeCredit: 'On Credit',
    modeWallet: 'Cash / Wallet',
    personSelectLabel: 'Person / Client Name',
    personOptionalHint: 'Optional for cash, or tap a saved person below',
    personRequiredHint: 'Required for credit — type or pick a person',
    buyCostOptionalLabel: 'Buy Cost (Optional, for Profit)',
    buyCostPlaceholder: 'e.g. 400',
    saveBuyBtn: 'Save Buy',
    saveSellBtn: 'Save Sell',
    errCustomItem: 'Please enter an item name.',
    errCreditPerson: 'Please select or enter a person for credit.',
  },
  personModal: {
    title: 'Add New Person',
    nameLabel: 'Person Name',
    namePlaceholder: 'e.g. Karim Ahmed',
    roleLabel: 'Role',
    roleCustomer: 'Customer / Client',
    roleSupplier: 'Supplier',
    roleBoth: 'Both',
    phoneLabel: 'Phone (Optional)',
    phonePlaceholder: 'e.g. 017...',
    saveBtn: 'Save Person',
    errName: 'Please enter the person name.',
  },
  settings: {
    title: 'Monthly Budgets & Profile',
    subtitle:
      'Set independent monthly expense limits for your Personal and Business ledgers.',
    nameLabel: 'Display Name',
    personalBudgetLabel: 'Personal Monthly Budget (৳)',
    businessBudgetLabel: 'Business Monthly Budget (৳)',
    languageSectionTitle: 'Language',
    languageSectionDesc: 'Switch between Bangla and English anytime.',
    modeSectionTitle: 'Mode',
    modeSectionDesc: 'Choose whether to run Personal, Business, or Both ledgers.',
    modeBoth: 'Both',
    modeBothDesc: 'Cycle Personal, Business, and Combined Both views from the header button',
    modePersonal: 'Personal',
    modePersonalDesc: 'Track Personal income and expenses only',
    modeBusiness: 'Business',
    modeBusinessDesc: 'Track Business income and expenses only',
    subtitleSinglePersonal: 'Set the monthly expense limit for your Personal ledger.',
    subtitleSingleBusiness: 'Set the monthly expense limit for your Business ledger.',
    savedNotice: 'Saved',
    saveBtn: 'Save Changes',
    saving: 'Saving...',
    accountTitle: 'Account',
    connectedEmail: 'Signed in as',
    errName: 'Display name cannot be empty.',
    errBudget: 'Please enter a valid budget amount.',
    errSave: 'Could not save settings.',
    storageSectionTitle: 'Data Storage & Backup',
    storageCloudDesc: 'Cloud sync is active with offline device cache. Offline entries save locally and auto-sync when reconnected.',
    storageLocalDesc: 'Local Drive mode — records are saved strictly to a local file on this device.',
    connectGoogleBtn: 'Connect Google / Email for Sync & Backup',
    exportBackupBtn: 'Save Backup File to Device',
    backupSavedDocs: 'Backup file saved in Documents/HishabKhata.',
    backupSavedDownload: 'Backup file saved.',
    migratingNotice: 'Syncing your Local Drive records to your cloud account...',
    localUserLabel: 'Local Drive (Offline)',
    switchAuthLabel: 'Connect Account',
  },
  errorBoundary: {
    title: 'Something went wrong',
    message: 'An unexpected error occurred while loading or saving your data. Please reload the page.',
    retry: 'Reload Page',
  },
  common: {
    loading: 'Loading...',
    loadError: 'Unable to load your data. Please refresh and try again.',
    defaultUser: 'User',
  },
  categories: {
    food: 'Food & Dining',
    shopping: 'Shopping / Supplies',
    internet_bill: 'Internet Bill',
    electricity_bill: 'Electricity Bill',
    rent: 'House Rent',
    commute: 'Commute & Fare',
    travel: 'Travel & Trips',
    event: 'Event',
    housing: 'Bills & Rent',
    transport: 'Travel & Delivery',
    health: 'Health',
    education: 'Education / Training',
    entertainment: 'Entertainment / Ads',
    other: 'Others',
    salary: 'Salary',
    freelance: 'Freelance',
    business: 'Sales & Revenue',
    unipin: 'UniPin',
    diamond: 'Diamond',
    subscription: 'Subscription',
    investment: 'Investment',
    gift: 'Bonus / Commission',
    other_income: 'Other Income',
    transfer: 'Transfer',
  },
  paymentMethods: {
    cash: 'Cash',
    bkash: 'bKash',
    nagad: 'Nagad',
    card: 'Card',
    bank: 'Bank',
  },
  wallets: {
    title: 'Balance by Payment Method',
    subtitle: 'Live balance across each wallet & bank (income minus expenses)',
    totalLabel: 'Total Balance',
    inLabel: 'In',
    outLabel: 'Out',
  },
};

const DICTIONARIES: Record<Language, Translations> = {
  bn: IS_PERSONAL_EDITION
    ? {
        ...bn,
        brand: 'হিসাবখাতা ব্যক্তিগত',
        auth: {
          ...bn.auth,
          heroTitle: 'ব্যক্তিগত আয়-ব্যয় ও সঞ্চয়ের সহজ ডিজিটাল খাতা।',
          heroSubtitle:
            'একটি গুগল অ্যাকাউন্ট দিয়ে মোবাইল, ট্যাবলেট এবং পিসিতে রিয়েল-টাইম সিঙ্কসহ নিজের ব্যক্তিগত আয়, খরচ ও বাজেট নিয়ন্ত্রণ করুন।',
          featuresHeading: 'ব্যক্তিগত হিসাবের জন্য তৈরি',
          features: {
            quickEntryTitle: 'দ্রুত আয়-ব্যয় এন্ট্রি',
            quickEntryDesc: 'ক্যাশ, বিকাশ, নগদ, কার্ড ও ব্যাংকের প্রতিটি হিসাব রাখুন ৩ ধাপে।',
            analyticsTitle: 'ভিজ্যুয়াল খরচ বিশ্লেষণ',
            analyticsDesc: '৭, ৩০ ও ৯০ দিনের খরচের ধারা এবং শীর্ষ ক্যাটাগরি দেখুন চার্টে।',
            budgetTitle: 'ওয়ালেট ও মাসিক বাজেট',
            budgetDesc: 'প্রতিটি ওয়ালেটের আসল ব্যালেন্স ও মাসিক খরচের সীমা নিয়ন্ত্রণ করুন।',
            cloudTitle: 'সব ডিভাইসে লাইভ সিঙ্ক',
            cloudDesc: 'কম্পিউটার, ট্যাব ও ফোনের সব হিসাব সাথে সাথে সিঙ্ক থাকবে।',
          },
          footerLeft: 'হিসাবখাতা ব্যক্তিগত — আপনার নিজস্ব আয়-ব্যয় ট্র্যাকার',
        },
      }
    : bn,
  en: IS_PERSONAL_EDITION
    ? {
        ...en,
        brand: 'Expense Track Personal',
        auth: {
          ...en.auth,
          heroTitle: 'Personal finances, neatly tracked across all devices.',
          heroSubtitle:
            'Sign in with Google to track your daily spending, wallet balances, and monthly budget with instant live sync across mobile, tablet, and desktop.',
          featuresHeading: 'Focused on your personal finances',
          features: {
            quickEntryTitle: 'Fast 3-Step Entry',
            quickEntryDesc: 'Log expenses, income, and wallet transfers cleanly in seconds.',
            analyticsTitle: 'Clear Spending Insights',
            analyticsDesc: 'Track 7D, 30D, and 90D trends alongside top spending categories.',
            budgetTitle: 'Accurate Wallet Balances',
            budgetDesc: 'Monitor Cash, bKash, Nagad, Card, and Bank balances plus budgets.',
            cloudTitle: 'Live Multi-Device Sync',
            cloudDesc: 'Enter on desktop or mobile and see updates sync instantaneously.',
          },
          footerLeft: 'Expense Track Personal — Personal Finance Ledger',
        },
      }
    : en,
};

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: Translations;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: en,
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'bn') return saved;
    } catch {
      // ignore
    }
    return 'bn';
  });

  const setLang = (next: Language) => {
    setLangState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
    if (IS_PERSONAL_EDITION) {
      document.title =
        lang === 'bn'
          ? 'হিসাবখাতা ব্যক্তিগত — ব্যক্তিগত আয়-ব্যয় ট্র্যাকার'
          : 'Expense Track Personal — Personal Finance';
    } else {
      document.title =
        lang === 'bn'
          ? 'হিসাবখাতা — ব্যক্তিগত ও ব্যবসা ট্র্যাকার'
          : 'Expense Track — Personal & Business';
    }
  }, [lang]);

  return React.createElement(
    I18nContext.Provider,
    { value: { lang, setLang, t: DICTIONARIES[lang] } },
    children
  );
}

export function useI18n() {
  return useContext(I18nContext);
}
