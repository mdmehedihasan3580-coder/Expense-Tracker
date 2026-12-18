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
    chooseMethodSubtitle: string;
    googleConnectBtn: string;
    googleConnectDesc: string;
    signUpWithEmailBtn: string;
    signUpWithEmailDesc: string;
    logInWithEmailBtn: string;
    logInWithEmailDesc: string;
    useAnotherAccount: string;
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
    remainingBudget: string;
    overBudget: string;
    budgetLimitPrefix: string;
    percentLeftSuffix: (pct: string) => string;
    budgetNotSetHint: string;
    thisWeekSuffix: string;
    totalIncome: string;
    totalExpense: string;
    hideAmounts: string;
    showAmounts: string;
  };
  charts: {
    expenseOverview: string;
    incomeVsExpenseTitle: string;
    netSavings: string;
    pdfReportBtn: string;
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
    exportPdf: string;
    pdfSavedDocs: string;
    pdfSavedDownload: string;
    dateFromLabel: string;
    dateToLabel: string;
    preset7D: string;
    presetMonth: string;
    clearRange: string;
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
    seeAllSubtitleMore: (count: string) => string;
    seeAllSubtitleDefault: string;
    selectModeBtn: string;
    selectAllBtn: string;
    deselectAllBtn: string;
    selectedCount: (count: string) => string;
    deleteSelectedBtn: (count: string) => string;
    confirmDeleteSelected: (count: string) => string;
    longPressHint: string;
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
    viewPayment: string;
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
    savingsRestoredTag: string;
    restoreSavingsLabel: (goalTitle: string) => string;
    sourceBudgetBadge: string;
    sourceSavingsBadge: (goalTitle?: string) => string;
    sourceOtherBadge: string;
    personReceivableDue: string;
    personPayableDue: string;
    personNetLabel: string;
    personBuySellTitle: string;
    personTotalBuy: string;
    personTotalSell: string;
    personDueTitle: string;
    personTotalProfit: string;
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
    personPaymentCollectBtn: string;
    personPaymentPayBtn: string;
    personAllSettledBadge: string;
    personPayCollectTitle: string;
    personPayPayTitle: string;
    personPayTotalDueLabel: string;
    personPayFifoHint: string;
    personPayFifoFullTag: string;
    personPayFifoPartialTag: (remaining: string) => string;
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
    activeStatus: string;
    signInBtn: string;
    logInBtn: string;
    appearanceSectionTitle: string;
    themeLabel: string;
    themeLight: string;
    themeDark: string;
    heroDisplayLabel: string;
    heroDisplayBalance: string;
    heroDisplayBudget: string;
    heroDisplayHint: string;
    preferencesSaved: string;
    preferencesSectionTitle: string;
    reminderLabel: string;
    reminderDesc: string;
    reminderTimeLabel: string;
    reminderNotifTitle: string;
    reminderNotifBody: string;
    reminderPermDenied: string;
    monthStartDayLabel: string;
    monthStartDayOption: (day: string) => string;
    activeCyclePreview: (range: string) => string;
    defaultWalletLabel: string;
    securitySectionTitle: string;
    appLockLabel: string;
    appLockDescOff: string;
    appLockDescOn: string;
    changePinBtn: string;
    biometricLabel: string;
    biometricDescFace: string;
    biometricDescFingerprint: string;
    biometricDescBoth: string;
    biometricUnavailable: string;
    biometricFailed: string;
    biometricPromptTitle: string;
    biometricPromptSubtitle: string;
    biometricPromptReason: string;
    autoLockLabel: string;
    autoLock15s: string;
    autoLock30s: string;
    autoLock1m: string;
    autoLock2m: string;
    autoLock5m: string;
    autoLockCloseOnly: string;
    pinSetupTitle: string;
    pinConfirmTitle: string;
    pinChangeTitle: string;
    pinDisableTitle: string;
    pinVerifyCurrentTitle: string;
    pinMismatchErr: string;
    pinWrongErr: string;
    lockTitle: string;
    lockSubtitle: string;
    lockBiometricBtn: string;
    lockForgotBtn: string;
    lockForgotDesc: string;
    lockForgotConfirmBtn: string;
    restoreBackupBtn: string;
    restorePreviewTitle: string;
    restorePreviewCounts: (tx: string, debts: string, people: string) => string;
    restoreConfirmBtn: string;
    restoringBtn: string;
    restoreSuccess: (count: string) => string;
    restoreNoneAdded: string;
    restoreInvalidErr: string;
    optionalFeaturesSectionTitle: string;
    optionalFeaturesHint: string;
    featureRecurringLabel: string;
    featureRecurringDesc: string;
    featurePersonalDebtsLabel: string;
    featurePersonalDebtsDesc: string;
    featureSavingsGoalsLabel: string;
    featureSavingsGoalsDesc: string;
    appsSectionRowLabel: string;
    appsSectionRowSubtitle: string;
    adminSectionTitle: string;
    adminRowLabel: string;
    adminRowSubtitle: string;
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
    editBalancesBtn: string;
    modalTitle: string;
    modalSubtitle: string;
    currentPrefix: string;
    newTotalLabel: string;
    saveBalancesBtn: string;
    savingBalancesBtn: string;
    openingBalanceTitle: (methodLabel: string) => string;
    adjustBalanceTitle: (methodLabel: string) => string;
    adjustNote: (fromText: string, toText: string) => string;
    scopeNotePersonal: string;
    scopeNoteBusiness: string;
    scopeNoteBoth: string;
    errInvalidBalance: string;
  };
  undo: {
    deletedOne: (title: string) => string;
    deletedMany: (count: string) => string;
    undoBtn: string;
    secondsLeft: (sec: string) => string;
  };
  customCategory: {
    addBtn: string;
    manageTitle: string;
    nameLabel: string;
    namePlaceholder: string;
    iconLabel: string;
    colorLabel: string;
    saveBtn: string;
    errName: string;
    emptyDesc: string;
    customBadge: string;
  };
  recurring: {
    sectionTitle: string;
    manageBtn: string;
    dueTitle: string;
    dueSubtitle: (count: string) => string;
    applyNowBtn: string;
    skipBtn: string;
    autoPostLabel: string;
    dayOfMonthLabel: string;
    dayOption: (d: string) => string;
    pauseBtn: string;
    resumeBtn: string;
    repeatMonthlyToggle: string;
    activeLabel: string;
    pausedLabel: string;
    emptyTitle: string;
    emptyDesc: string;
    addTitle: string;
    saveBtn: string;
  };
  personalDebts: {
    sectionTitle: string;
    sectionSubtitle: string;
    addBtn: string;
    manageBtn: string;
    lendTab: string;
    borrowTab: string;
    personLabel: string;
    personPlaceholder: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    fromWalletToggle: string;
    fundingSourceLabel: string;
    sourceBudgetTitle: string;
    sourceBudgetDesc: string;
    sourceSavingsTitle: string;
    sourceSavingsDesc: string;
    sourceOtherTitle: string;
    sourceOtherDesc: string;
    selectGoalLabel: string;
    noSavingsGoalsNotice: string;
    insufficientSavingsErr: string;
    otherNoDeductionHint: string;
    receivableLabel: string;
    payableLabel: string;
    netLabel: string;
    emptyTitle: string;
    emptyDesc: string;
  };
  savings: {
    sectionTitle: string;
    sectionSubtitle: string;
    addBtn: string;
    modalAddTitle: string;
    goalTitleLabel: string;
    goalTitlePlaceholder: string;
    targetAmountLabel: string;
    initialSavedLabel: string;
    targetDateOptional: string;
    colorLabel: string;
    depositBtn: string;
    withdrawBtn: string;
    adjustTitleDeposit: string;
    adjustTitleWithdraw: string;
    deltaAmountLabel: string;
    syncWalletLabel: string;
    remainingLabel: string;
    completedBadge: string;
    emptyTitle: string;
    emptyDesc: string;
    saveBtn: string;
  };
  about: {
    sectionTitle: string;
    rowLabel: string;
    modalTitle: string;
    taglinePersonal: string;
    taglineFull: string;
    appInfoHeading: string;
    versionLabel: string;
    developedByLabel: string;
    developerHeading: string;
    githubLabel: string;
    portfolioLabel: string;
    termsRowLabel: string;
    termsModalTitle: string;
    termsItems: Array<{ title: string; body: string }>;
    termsFooter: string;
    termsCloseBtn: string;
    updateRowLabel: string;
    updateModalTitle: string;
    updateChecking: string;
    updateUpToDateTitle: string;
    updateUpToDateDesc: string;
    updateAvailableTitle: string;
    updateAvailableDesc: string;
    updateOfflineTitle: string;
    updateOfflineDesc: string;
    updateVersionLabel: string;
    updateEditionLabel: string;
    updateStatusLabel: string;
    updateStatusLatest: string;
    updateStatusReady: string;
    updateStatusOffline: string;
    updateCheckAgainBtn: string;
    updateReloadBtn: string;
    updateNewBadge: string;
    updateAvailableRemoteDesc: (version: string) => string;
    updateDownloadNewBtn: string;
    updateLatestVersionLabel: string;
    updateReleaseNotesLabel: string;
    updateNoDownloadLink: string;
    updatePlatformLabel: string;
    updateToastDismiss: string;
  };
  appsDownload: {
    modalTitle: string;
    modalSubtitle: string;
    platformLabel: string;
    editionLabel: string;
    platformAndroid: string;
    platformWindows: string;
    platformIos: string;
    editionPersonal: string;
    editionPersonalDesc: string;
    editionFull: string;
    editionFullDesc: string;
    latestVersionLabel: string;
    fileLabel: string;
    notesLabel: string;
    downloadBtn: string;
    checkUpdateBtn: string;
    checkingBtn: string;
    linkReadyNote: string;
    linkMissingNote: string;
    lastUpdatedPrefix: string;
  };
  adminPanel: {
    modalTitle: string;
    totalUsersLabel: string;
    recentUsersTitle: string;
    noRecentUsers: string;
    platformAndroid: string;
    platformWindows: string;
    platformIos: string;
    editionPersonalHeading: string;
    editionFullHeading: string;
    versionLabel: string;
    versionPlaceholder: string;
    linkLabel: string;
    linkPlaceholder: string;
    fileNameLabel: string;
    fileNamePlaceholder: string;
    notesLabel: string;
    notesPlaceholder: string;
    uploadFileBtn: string;
    uploadingProgress: (pct: string) => string;
    uploadHint: string;
    uploadPermissionErr: string;
    saveLinksBtn: string;
    savingLinksBtn: string;
    linksSavedMsg: string;
    invalidUrlErr: string;
    notifySectionTitle: string;
    notifyTitleLabel: string;
    notifyTitlePlaceholder: string;
    notifyMessageLabel: string;
    notifyMessagePlaceholder: string;
    notifyVersionLabel: string;
    sendNotifyBtn: string;
    sendingNotifyBtn: string;
    notifySentMsg: string;
    notifyErrEmpty: string;
    lastSentPrefix: string;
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
    chooseMethodSubtitle: 'ক্লাউড সিঙ্ক ও ব্যাকআপের জন্য একটি মাধ্যম বেছে নিন।',
    googleConnectBtn: 'গুগল কানেক্ট (Google)',
    googleConnectDesc: 'গুগল অ্যাকাউন্ট বেছে নিয়ে দ্রুত লগইন করুন',
    signUpWithEmailBtn: 'ইমেইল দিয়ে সাইন আপ',
    signUpWithEmailDesc: 'ইমেইল ও পাসওয়ার্ড দিয়ে নতুন অ্যাকাউন্ট খুলুন',
    logInWithEmailBtn: 'ইমেইল দিয়ে লগইন',
    logInWithEmailDesc: 'আপনার ইমেইল ও পাসওয়ার্ড দিয়ে প্রবেশ করুন',
    useAnotherAccount: 'অন্য অ্যাকাউন্ট ব্যবহার করুন',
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
    remainingBudget: 'অবশিষ্ট মাসিক বাজেট',
    overBudget: 'বাজেট অতিক্রম',
    budgetLimitPrefix: 'মাসিক বাজেট',
    percentLeftSuffix: (pct) => `${pct}% বাকি`,
    budgetNotSetHint: 'সেটিংস থেকে মাসিক বাজেট নির্ধারণ করুন',
    thisWeekSuffix: 'এই সপ্তাহে',
    totalIncome: 'মোট আয়',
    totalExpense: 'মোট খরচ',
    hideAmounts: 'ব্যালেন্স লুকান',
    showAmounts: 'ব্যালেন্স দেখান',
  },
  charts: {
    expenseOverview: 'খরচের চিত্র',
    incomeVsExpenseTitle: 'আয় বনাম খরচ তুলনা',
    netSavings: 'নিট সঞ্চয়',
    pdfReportBtn: 'PDF রিপোর্ট',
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
    exportPdf: 'PDF রিপোর্ট',
    pdfSavedDocs: 'Documents/HishabKhata ফোল্ডারে PDF সেভ হয়েছে।',
    pdfSavedDownload: 'মাসিক PDF রিপোর্ট ডাউনলোড হয়েছে।',
    dateFromLabel: 'শুরু',
    dateToLabel: 'শেষ',
    preset7D: 'গত ৭ দিন',
    presetMonth: 'চলতি মাস',
    clearRange: 'রিসেট',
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
    seeAllSubtitleMore: (count) => `আরও ${count}টি লেনদেন দেখুন`,
    seeAllSubtitleDefault: 'সকল লেনদেন ও ফিল্টার দেখুন',
    selectModeBtn: 'সিলেক্ট',
    selectAllBtn: 'সব সিলেক্ট',
    deselectAllBtn: 'সব আনসিলেক্ট',
    selectedCount: (count) => `${count}টি সিলেক্টেড`,
    deleteSelectedBtn: (count) => `মুছুন (${count})`,
    confirmDeleteSelected: () => 'নিশ্চিত',
    longPressHint: 'একাধিক মুছতে যেকোনো লেনদেনে চেপে ধরে রাখুন',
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
    allowanceDesc: 'ব্যবসা থেকে ব্যক্তিগত খাতায় টাকা নিন।',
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
    viewPayment: 'Payment',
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
    savingsRestoredTag: 'সঞ্চয়ে ফেরত',
    restoreSavingsLabel: (goalTitle) => `"${goalTitle}" সঞ্চয় লক্ষ্যে ফেরত যোগ করুন`,
    sourceBudgetBadge: 'বাজেট থেকে',
    sourceSavingsBadge: (goalTitle) => (goalTitle ? `সঞ্চয় · ${goalTitle}` : 'সঞ্চয় থেকে'),
    sourceOtherBadge: 'অন্যান্য',
    personReceivableDue: 'পাবো (Receivable)',
    personPayableDue: 'দেবো (Payable)',
    personNetLabel: 'নিট হিসাব',
    personBuySellTitle: 'মোট কেনা ও বিক্রি (Total Buy & Sell)',
    personTotalBuy: 'মোট কেনা (Buy)',
    personTotalSell: 'মোট বিক্রি (Sell)',
    personDueTitle: 'পাওনা ও দেনা',
    personTotalProfit: 'মোট লাভ (Total Profit)',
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
    personPaymentCollectBtn: 'টাকা পেলাম',
    personPaymentPayBtn: 'টাকা দিলাম',
    personAllSettledBadge: 'সব পরিশোধিত',
    personPayCollectTitle: 'টাকা পেলাম (আদায়)',
    personPayPayTitle: 'টাকা দিলাম (পরিশোধ)',
    personPayTotalDueLabel: 'মোট বাকি আছে',
    personPayFifoHint: 'সবচেয়ে পুরোনো তারিখ থেকে অটোমেটিক সমন্বয় হবে:',
    personPayFifoFullTag: 'পূর্ণ পরিশোধ',
    personPayFifoPartialTag: (remaining) => `বাকি ${remaining}`,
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
    activeStatus: 'চালু',
    signInBtn: 'সাইন ইন',
    logInBtn: 'লগ ইন',
    appearanceSectionTitle: 'অ্যাপিয়ারেন্স ও হোম',
    themeLabel: 'থিম',
    themeLight: 'লাইট',
    themeDark: 'ডার্ক',
    heroDisplayLabel: 'হোম কার্ডে দেখান',
    heroDisplayBalance: 'ব্যালেন্স',
    heroDisplayBudget: 'অবশিষ্ট বাজেট',
    heroDisplayHint: 'হোমের প্রধান কার্ডে মোট ব্যালেন্স নাকি অবশিষ্ট বাজেট দেখাবে তা বেছে নিন।',
    preferencesSaved: 'সেভ হয়েছে',
    preferencesSectionTitle: 'পছন্দসমূহ',
    reminderLabel: 'দৈনিক রিমাইন্ডার',
    reminderDesc: 'প্রতিদিন নির্দিষ্ট সময়ে হিসাব লেখার কথা মনে করিয়ে দেবে',
    reminderTimeLabel: 'রিমাইন্ডারের সময়',
    reminderNotifTitle: 'আজকের হিসাব লিখেছেন?',
    reminderNotifBody: 'দিনের আয় ও খরচ হিসাবখাতায় যোগ করতে ভুলবেন না।',
    reminderPermDenied: 'নোটিফিকেশন অনুমতি বন্ধ আছে — ডিভাইস সেটিংস থেকে চালু করুন।',
    monthStartDayLabel: 'মাস শুরুর তারিখ',
    monthStartDayOption: (day) => `প্রতি মাসের ${day} তারিখ`,
    activeCyclePreview: (range) => `চলতি হিসাবকাল: ${range}`,
    defaultWalletLabel: 'ডিফল্ট ওয়ালেট',
    securitySectionTitle: 'নিরাপত্তা ও লক',
    appLockLabel: 'অ্যাপ লক (PIN)',
    appLockDescOff: 'ডিফল্টভাবে বন্ধ থাকে — চালু করলে পিন দিয়ে সুরক্ষিত থাকবে',
    appLockDescOn: '৪ ডিজিটের পিন সক্রিয় আছে',
    changePinBtn: 'পিন পরিবর্তন করুন',
    biometricLabel: 'ফিঙ্গারপ্রিন্ট / ফেস আনলক',
    biometricDescFace: 'ডিভাইসের Face ID / ফেস লক দিয়ে খুলুন',
    biometricDescFingerprint: 'ডিভাইসের ফিঙ্গারপ্রিন্ট দিয়ে খুলুন',
    biometricDescBoth: 'ফোনের ফিঙ্গারপ্রিন্ট বা ফেস লক দিয়ে খুলুন',
    biometricUnavailable: 'এই ডিভাইসে ফিঙ্গারপ্রিন্ট বা ফেস লক সেট করা নেই।',
    biometricFailed: 'বায়োমেট্রিক যাচাই সম্পন্ন হয়নি।',
    biometricPromptTitle: 'হিসাবখাতা আনলক করুন',
    biometricPromptSubtitle: 'আপনার ফিঙ্গারপ্রিন্ট বা ফেস দিয়ে নিশ্চিত করুন',
    biometricPromptReason: 'অ্যাপে প্রবেশের জন্য পরিচয় নিশ্চিত করুন',
    autoLockLabel: 'অটো-লক টাইমার',
    autoLock15s: '১৫ সেকেন্ড পর',
    autoLock30s: '৩০ সেকেন্ড পর',
    autoLock1m: '১ মিনিট পর',
    autoLock2m: '২ মিনিট পর',
    autoLock5m: '৫ মিনিট পর',
    autoLockCloseOnly: 'শুধু অ্যাপ বন্ধ করলে',
    pinSetupTitle: '৪ ডিজিটের পিন সেট করুন',
    pinConfirmTitle: 'পিন আবার লিখুন',
    pinChangeTitle: 'নতুন ৪ ডিজিটের পিন দিন',
    pinDisableTitle: 'লক বন্ধ করতে বর্তমান পিন দিন',
    pinVerifyCurrentTitle: 'বর্তমান পিন লিখুন',
    pinMismatchErr: 'পিন দুটি মেলেনি। আবার দিন।',
    pinWrongErr: 'ভুল পিন হয়েছে। আবার চেষ্টা করুন।',
    lockTitle: 'হিসাবখাতা লক করা আছে',
    lockSubtitle: 'প্রবেশ করতে আপনার ৪ ডিজিটের পিন দিন',
    lockBiometricBtn: 'ফিঙ্গারপ্রিন্ট / ফেস',
    lockForgotBtn: 'পিন ভুলে গেছেন?',
    lockForgotDesc: 'পিন রিসেট করলে অ্যাপ লক বন্ধ হয়ে যাবে এবং নিরাপত্তার জন্য Google অ্যাকাউন্ট থেকে সাইন-আউট করা হবে।',
    lockForgotConfirmBtn: 'পিন রিসেট করুন',
    restoreBackupBtn: 'ব্যাকআপ ফাইল থেকে রিস্টোর করুন',
    restorePreviewTitle: 'ব্যাকআপ ফাইল পাওয়া গেছে',
    restorePreviewCounts: (tx, debts, people) => `${tx}টি লেনদেন · ${debts}টি ধার/বাকি হিসাব · ${people}জন পারসন`,
    restoreConfirmBtn: 'রিস্টোর করুন',
    restoringBtn: 'রিস্টোর হচ্ছে...',
    restoreSuccess: (count) => `${count}টি নতুন রেকর্ড রিস্টোর হয়েছে।`,
    restoreNoneAdded: 'ব্যাকআপের সব রেকর্ড আগেই যোগ করা আছে।',
    restoreInvalidErr: 'সঠিক ব্যাকআপ JSON ফাইল নির্বাচন করুন।',
    optionalFeaturesSectionTitle: 'অতিরিক্ত ফিচার (ঐচ্ছিক)',
    optionalFeaturesHint: 'অ্যাপটি সহজ রাখতে এগুলো ডিফল্টভাবে বন্ধ থাকে — প্রয়োজন হলে চালু করুন।',
    featureRecurringLabel: 'পুনরাবৃত্তি লেনদেন (Recurring)',
    featureRecurringDesc: 'মাসিক বাসা ভাড়া, বিল বা বেতন স্বয়ংক্রিয়ভাবে মনে করিয়ে দেবে বা যোগ করবে',
    featurePersonalDebtsLabel: 'ব্যক্তিগত ধার-দেনা ট্র্যাকার',
    featurePersonalDebtsDesc: 'বন্ধু বা আত্মীয়কে ধার দেওয়া ও নেওয়ার ব্যক্তিগত হিসাব রাখুন',
    featureSavingsGoalsLabel: 'সঞ্চয় লক্ষ্য (Savings Goals)',
    featureSavingsGoalsDesc: 'নির্দিষ্ট লক্ষ্যের বিপরীতে সঞ্চয়ের অগ্রগতি ও ওয়ালেট সমন্বয় দেখুন',
    appsSectionRowLabel: 'অ্যাপ্লিকেশন ও সফটওয়্যার',
    appsSectionRowSubtitle: 'Android (APK), Windows (EXE) ও iOS অ্যাপ ডাউনলোড করুন',
    adminSectionTitle: 'অ্যাডমিন কন্ট্রোল',
    adminRowLabel: 'অ্যাডমিন প্যানেল',
    adminRowSubtitle: 'মোট ইউজার, ইনস্টলার লিংক ও আপডেট নোটিফিকেশন',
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
    editBalancesBtn: 'ব্যালেন্স সেট করুন',
    modalTitle: 'ব্যালেন্স সেট ও পরিবর্তন করুন',
    modalSubtitle: 'প্রতিটি মাধ্যমের বর্তমান ব্যালেন্স লিখুন।',
    currentPrefix: 'বর্তমান',
    newTotalLabel: 'নতুন মোট ব্যালেন্স',
    saveBalancesBtn: 'ব্যালেন্স সেভ করুন',
    savingBalancesBtn: 'সেভ হচ্ছে...',
    openingBalanceTitle: (methodLabel) => `প্রারম্ভিক ব্যালেন্স · ${methodLabel}`,
    adjustBalanceTitle: (methodLabel) => `ব্যালেন্স সমন্বয় · ${methodLabel}`,
    adjustNote: (fromText, toText) => `ম্যানুয়াল সমন্বয়: ${fromText} → ${toText}`,
    scopeNotePersonal: 'ব্যক্তিগত খাতায় ব্যালেন্স সমন্বয় যুক্ত হবে',
    scopeNoteBusiness: 'ব্যবসা খাতায় ব্যালেন্স সমন্বয় যুক্ত হবে',
    scopeNoteBoth: 'সম্মিলিত ব্যালেন্স ঠিক রাখতে ব্যক্তিগত খাতায় সমন্বয় যুক্ত হবে',
    errInvalidBalance: 'সঠিক টাকার পরিমাণ (০ বা তার বেশি) লিখুন।',
  },
  undo: {
    deletedOne: (title) => `"${title}" মুছে ফেলা হয়েছে`,
    deletedMany: (count) => `${count}টি লেনদেন মুছে ফেলা হয়েছে`,
    undoBtn: 'ফিরিয়ে আনুন',
    secondsLeft: (sec) => `${sec}সে`,
  },
  customCategory: {
    addBtn: 'নতুন ক্যাটাগরি',
    manageTitle: 'কাস্টম ক্যাটাগরি',
    nameLabel: 'ক্যাটাগরির নাম',
    namePlaceholder: 'যেমন: চা-নাস্তা বা ফ্রিল্যান্স প্রজেক্ট',
    iconLabel: 'আইকন বেছে নিন',
    colorLabel: 'রং বেছে নিন',
    saveBtn: 'ক্যাটাগরি যোগ করুন',
    errName: 'ক্যাটাগরির নাম লিখুন।',
    emptyDesc: 'প্রয়োজন অনুযায়ী নিজের পছন্দের ক্যাটাগরি তৈরি করুন।',
    customBadge: 'কাস্টম',
  },
  recurring: {
    sectionTitle: 'মাসিক পুনরাবৃত্তি লেনদেন',
    manageBtn: 'নিয়ম পরিচালনা',
    dueTitle: 'আজকের বাকি পুনরাবৃত্তি এন্ট্রি',
    dueSubtitle: (count) => `${count}টি প্রস্তুত`,
    applyNowBtn: 'এখনই যোগ করুন',
    skipBtn: 'এড়িয়ে যান',
    autoPostLabel: 'নির্ধারিত দিনে অটো যোগ হবে',
    dayOfMonthLabel: 'প্রতি মাসের তারিখ',
    dayOption: (d) => `প্রতি মাসের ${d} তারিখ`,
    pauseBtn: 'বিরতি দিন',
    resumeBtn: 'চালু করুন',
    repeatMonthlyToggle: 'প্রতি মাসে পুনরাবৃত্তি হিসেবে সেট করুন',
    activeLabel: 'সক্রিয়',
    pausedLabel: 'বিরতিতে',
    emptyTitle: 'কোনো পুনরাবৃত্তি নিয়ম নেই',
    emptyDesc: 'বাসা ভাড়া, ইন্টারনেট বিল বা মাসিক বেতন যোগ করে রাখুন যেন প্রতি মাসে সহজে এন্ট্রি হয়।',
    addTitle: 'নতুন মাসিক নিয়ম',
    saveBtn: 'নিয়ম সেভ করুন',
  },
  personalDebts: {
    sectionTitle: 'ব্যক্তিগত ধার-দেনা',
    sectionSubtitle: 'ব্যক্তিগত পাওনা ও দেনার সহজ হিসাব',
    addBtn: 'নতুন ধার/দেনা',
    manageBtn: 'সব দেখুন',
    lendTab: 'ধার দিয়েছি (পাবো)',
    borrowTab: 'ধার নিয়েছি (দেবো)',
    personLabel: 'ব্যক্তির নাম',
    personPlaceholder: 'যেমন: সাকিব / মামা',
    reasonLabel: 'কারণ বা বিবরণ',
    reasonPlaceholder: 'যেমন: জরুরি ধার / টিকিটের টাকা',
    fromWalletToggle: 'ওয়ালেট / ব্যাংক ব্যালেন্সে সরাসরি যুক্ত করুন',
    fundingSourceLabel: 'কোন উৎস থেকে ধার দিচ্ছেন?',
    sourceBudgetTitle: 'বাজেট',
    sourceBudgetDesc: 'বাজেট ও ওয়ালেট থেকে বাদ যাবে',
    sourceSavingsTitle: 'সঞ্চয়',
    sourceSavingsDesc: 'সঞ্চয় লক্ষ্য থেকে বাদ যাবে',
    sourceOtherTitle: 'অন্যান্য',
    sourceOtherDesc: 'বাজেট বা সঞ্চয় থেকে বাদ যাবে না',
    selectGoalLabel: 'সঞ্চয় লক্ষ্য নির্বাচন',
    noSavingsGoalsNotice: 'পর্যাপ্ত ব্যালেন্সসহ কোনো সঞ্চয় লক্ষ্য নেই।',
    insufficientSavingsErr: 'নির্বাচিত সঞ্চয় লক্ষ্যে পর্যাপ্ত টাকা নেই।',
    otherNoDeductionHint: 'বাজেট, ওয়ালেট বা সঞ্চয় থেকে কোনো টাকা কাটা হবে না।',
    receivableLabel: 'মোট পাবো',
    payableLabel: 'মোট দেবো',
    netLabel: 'নিট অবস্থান',
    emptyTitle: 'কোনো ব্যক্তিগত ধার-দেনা নেই',
    emptyDesc: 'কাউকে ধার দিলে বা কারও কাছ থেকে ধার নিলে এখানে সুন্দরভাবে হিসাব রাখতে পারবেন।',
  },
  savings: {
    sectionTitle: 'সঞ্চয় লক্ষ্য (Savings Goals)',
    sectionSubtitle: 'প্রতিটি লক্ষ্যের বিপরীতে আপনার সঞ্চয়ের অগ্রগতি',
    addBtn: 'নতুন লক্ষ্য',
    modalAddTitle: 'নতুন সঞ্চয় লক্ষ্য',
    goalTitleLabel: 'লক্ষ্যের নাম',
    goalTitlePlaceholder: 'যেমন: জরুরি তহবিল বা ল্যাপটপ',
    targetAmountLabel: 'টার্গেট পরিমাণ (৳)',
    initialSavedLabel: 'শুরুতে জমা আছে (৳, ঐচ্ছিক)',
    targetDateOptional: 'সম্ভাব্য তারিখ (ঐচ্ছিক)',
    colorLabel: 'কার্ডের রং',
    depositBtn: '+ জমা',
    withdrawBtn: '− উত্তোলন',
    adjustTitleDeposit: 'সঞ্চয়ে টাকা জমা করুন',
    adjustTitleWithdraw: 'সঞ্চয় থেকে উত্তোলন করুন',
    deltaAmountLabel: 'টাকার পরিমাণ (৳)',
    syncWalletLabel: 'ওয়ালেট ব্যালেন্স আপডেট করুন',
    remainingLabel: 'আরও প্রয়োজন',
    completedBadge: 'লক্ষ্য পূরণ হয়েছে!',
    emptyTitle: 'কোনো সঞ্চয় লক্ষ্য সেট করা নেই',
    emptyDesc: 'জরুরি তহবিল, ভ্রমণ বা বড় কোনো কেনাকাটার জন্য সঞ্চয়ের লক্ষ্য তৈরি করুন।',
    saveBtn: 'লক্ষ্য তৈরি করুন',
  },
  about: {
    sectionTitle: 'অ্যাপ ও অন্যান্য',
    rowLabel: 'অ্যাপ সম্পর্কে',
    modalTitle: 'অ্যাবাউট',
    taglinePersonal: 'ব্যক্তিগত আয় · বাজেট · ওয়ালেট',
    taglineFull: 'আয়-ব্যয় · বাজেট · ব্যবসা ও বাকি',
    appInfoHeading: 'অ্যাপ তথ্য',
    versionLabel: 'অ্যাপ ভার্সন',
    developedByLabel: 'ডেভেলপড বাই',
    developerHeading: 'ডেভেলপার প্রোফাইল',
    githubLabel: 'GitHub',
    portfolioLabel: 'পোর্টফোলিও ওয়েবসাইট',
    termsRowLabel: 'টার্মস অ্যান্ড কন্ডিশনস',
    termsModalTitle: 'টার্মস অ্যান্ড কন্ডিশনস',
    termsItems: [
      {
        title: '১. ব্যবহার ও উদ্দেশ্য',
        body: 'এই অ্যাপটি ব্যক্তিগত ও ব্যবসায়িক আয়-ব্যয়, বাজেট, ওয়ালেট এবং ধার-বাকি হিসাব গুছিয়ে রাখার জন্য তৈরি। হিসাবের সঠিক তথ্য এন্ট্রির দায়িত্ব ব্যবহারকারীর নিজের।',
      },
      {
        title: '২. ডেটা ও গোপনীয়তা',
        body: 'আপনার হিসাবের তথ্য আপনার নিজের Google/ক্লাউড অ্যাকাউন্ট অথবা ডিভাইসের লোকাল ড্রাইভে সংরক্ষিত থাকে। তৃতীয় পক্ষের সাথে কোনো ব্যক্তিগত আর্থিক তথ্য শেয়ার বা বিক্রি করা হয় না।',
      },
      {
        title: '৩. ব্যাকআপ ও নিরাপত্তা',
        body: 'নিরাপত্তার জন্য নিয়মিত JSON ব্যাকআপ সংরক্ষণ করার পরামর্শ দেওয়া হচ্ছে। ডিভাইসে অননুমোদিত প্রবেশ ঠেকাতে PIN ও বায়োমেট্রিক লক ব্যবহার করতে পারেন।',
      },
      {
        title: '৪. পরিবর্তনের অধিকার',
        body: 'অ্যাপের মানোন্নয়নের সাথে সাথে সময়মতো ফিচার ও শর্তাবলি আপডেট করা হতে পারে। অ্যাপ ব্যবহার অব্যাহত রাখার মাধ্যমে আপনি এসব শর্তাবলি মেনে নিচ্ছেন।',
      },
    ],
    termsFooter: 'সর্বশেষ আপডেট: ভার্সন ১.০.০ · ডেভেলপড বাই MD Mehadi Hassan',
    termsCloseBtn: 'বুঝেছি',
    updateRowLabel: 'আপডেট চেক করুন',
    updateModalTitle: 'অ্যাপ আপডেট',
    updateChecking: 'নতুন আপডেট খোঁজা হচ্ছে...',
    updateUpToDateTitle: 'সর্বশেষ ভার্সন চলছে',
    updateUpToDateDesc: 'আপনার অ্যাপটি সম্পূর্ণ আপ-টু-ডেট আছে। কোনো নতুন আপডেট পেন্ডিং নেই।',
    updateAvailableTitle: 'নতুন আপডেট পাওয়া গেছে',
    updateAvailableDesc: 'নতুন ভার্সন ইনস্টল করতে নিচের বাটনে চাপ দিয়ে অ্যাপ রিলোড করুন।',
    updateOfflineTitle: 'ইন্টারনেট সংযোগ নেই',
    updateOfflineDesc: 'আপডেট চেক করতে অনুগ্রহ করে ইন্টারনেট সংযোগ চালু করে আবার চেষ্টা করুন।',
    updateVersionLabel: 'বর্তমান ভার্সন',
    updateEditionLabel: 'সংস্করণ',
    updateStatusLabel: 'অবস্থা',
    updateStatusLatest: 'আপ-টু-ডেট',
    updateStatusReady: 'আপডেট প্রস্তুত',
    updateStatusOffline: 'অফলাইন',
    updateCheckAgainBtn: 'আবার চেক করুন',
    updateReloadBtn: 'আপডেট ও রিলোড করুন',
    updateNewBadge: 'নতুন',
    updateAvailableRemoteDesc: (version) => `আপনার ডিভাইসের জন্য নতুন ${version} ভার্সন প্রকাশিত হয়েছে। নিচের বাটনে চাপ দিয়ে সরাসরি ডাউনলোড করুন।`,
    updateDownloadNewBtn: 'নতুন আপডেট ডাউনলোড করুন',
    updateLatestVersionLabel: 'সর্বশেষ ভার্সন',
    updateReleaseNotesLabel: 'নতুন কী থাকছে',
    updateNoDownloadLink: 'এই ভার্সনের জন্য এখনো কোনো সরাসরি ডাউনলোড লিংক যুক্ত করা হয়নি।',
    updatePlatformLabel: 'প্ল্যাটফর্ম',
    updateToastDismiss: 'পরে',
  },
  appsDownload: {
    modalTitle: 'অ্যাপ্লিকেশন ও সফটওয়্যার',
    modalSubtitle: 'আপনার ডিভাইস অনুযায়ী পার্সোনাল অথবা সম্পূর্ণ (বোথ) ভার্সন ডাউনলোড করুন',
    platformLabel: 'প্ল্যাটফর্ম নির্বাচন করুন',
    editionLabel: 'ভার্সন নির্বাচন করুন',
    platformAndroid: 'Android (APK)',
    platformWindows: 'Windows (EXE)',
    platformIos: 'iOS (IPA)',
    editionPersonal: 'পার্সোনাল ভার্সন',
    editionPersonalDesc: 'শুধুমাত্র ব্যক্তিগত আয়-ব্যয়, বাজেট ও ওয়ালেট হিসাব',
    editionFull: 'সম্পূর্ণ / বোথ ভার্সন',
    editionFullDesc: 'ব্যক্তিগত + ব্যবসা ও বাকি হিসাব একসাথে',
    latestVersionLabel: 'প্রকাশিত ভার্সন',
    fileLabel: 'ইনস্টলার ফাইল',
    notesLabel: 'রিলিজ বিবরণ',
    downloadBtn: 'সরাসরি ডাউনলোড করুন',
    checkUpdateBtn: 'আপডেট চেক করুন',
    checkingBtn: 'চেক হচ্ছে...',
    linkReadyNote: 'ইনস্টলার ডাউনলোডের জন্য প্রস্তুত',
    linkMissingNote: 'অ্যাডমিন প্যানেল থেকে এখনো এই ভার্সনের ডাউনলোড লিংক যুক্ত করা হয়নি।',
    lastUpdatedPrefix: 'সর্বশেষ আপডেট:',
  },
  adminPanel: {
    modalTitle: 'অ্যাডমিন প্যানেল',
    totalUsersLabel: 'মোট রেজিস্টার্ড ইউজার',
    recentUsersTitle: 'সাম্প্রতিক ইউজারসমূহ',
    noRecentUsers: 'এখনো কোনো ইউজার তথ্য পাওয়া যায়নি।',
    platformAndroid: 'Android (APK)',
    platformWindows: 'Windows (EXE)',
    platformIos: 'iOS (IPA)',
    editionPersonalHeading: 'পার্সোনাল ভার্সন',
    editionFullHeading: 'সম্পূর্ণ / বোথ ভার্সন',
    versionLabel: 'ভার্সন (যেমন: v1.0.1)',
    versionPlaceholder: 'v1.0.1',
    linkLabel: 'Update Download Link',
    linkPlaceholder: 'https://... সরাসরি ডাউনলোড লিংক দিন',
    fileNameLabel: 'ফাইলের নাম',
    fileNamePlaceholder: 'HishabKhata.apk',
    notesLabel: 'আপডেট নোট (ঐচ্ছিক)',
    notesPlaceholder: 'কী কী পরিবর্তন হয়েছে লিখুন...',
    uploadFileBtn: 'ইনস্টলার ফাইল আপলোড',
    uploadingProgress: (pct) => `আপলোড হচ্ছে ${pct}%`,
    uploadHint: 'Firebase Storage-এ ফাইল আপলোড করলে লিংক অটো বসবে, অথবা নিচে সরাসরি HTTPS ডাউনলোড লিংক দিন।',
    uploadPermissionErr: 'Storage আপলোড অনুমতি না থাকায় সরাসরি ডাউনলোড লিংক (Google Drive / GitHub / CDN) পেস্ট করে সেভ করুন।',
    saveLinksBtn: 'ডাউনলোড লিংক সেভ করুন',
    savingLinksBtn: 'সেভ হচ্ছে...',
    linksSavedMsg: 'সব ডাউনলোড লিংক ও ভার্সন সফলভাবে সেভ হয়েছে।',
    invalidUrlErr: 'লিংক অবশ্যই বৈধ https:// দিয়ে শুরু হতে হবে।',
    notifySectionTitle: 'সব ইউজারকে আপডেট নোটিফিকেশন পাঠান',
    notifyTitleLabel: 'নোটিফিকেশন শিরোনাম',
    notifyTitlePlaceholder: 'যেমন: হিসাবখাতা নতুন আপডেট এসেছে!',
    notifyMessageLabel: 'নোটিফিকেশন বার্তা',
    notifyMessagePlaceholder: 'নতুন ফিচার ও বাগ ফিক্স পেতে এখনই আপডেট ডাউনলোড করুন।',
    notifyVersionLabel: 'টার্গেট ভার্সন',
    sendNotifyBtn: 'Send Update Notification',
    sendingNotifyBtn: 'পাঠানো হচ্ছে...',
    notifySentMsg: 'সব ইউজারের কাছে আপডেট নোটিফিকেশন পাঠানো হয়েছে!',
    notifyErrEmpty: 'নোটিফিকেশনের শিরোনাম, বার্তা ও ভার্সন লিখুন।',
    lastSentPrefix: 'সর্বশেষ পাঠানো:',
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
    chooseMethodSubtitle: 'Choose a method to connect and sync your data.',
    googleConnectBtn: 'Google Connect',
    googleConnectDesc: 'Pick your Google account to continue',
    signUpWithEmailBtn: 'Sign up with Email',
    signUpWithEmailDesc: 'Create an account with email and password',
    logInWithEmailBtn: 'Log in with Email',
    logInWithEmailDesc: 'Sign in with your existing email and password',
    useAnotherAccount: 'Use another account',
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
    remainingBudget: 'Remaining Budget',
    overBudget: 'Over Budget',
    budgetLimitPrefix: 'Budget',
    percentLeftSuffix: (pct) => `${pct}% left`,
    budgetNotSetHint: 'Set a monthly budget in Settings',
    thisWeekSuffix: 'this week',
    totalIncome: 'Total Income',
    totalExpense: 'Total Expense',
    hideAmounts: 'Hide balances',
    showAmounts: 'Show balances',
  },
  charts: {
    expenseOverview: 'Expense Overview',
    incomeVsExpenseTitle: 'Income vs Expense',
    netSavings: 'Net Savings',
    pdfReportBtn: 'PDF Report',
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
    exportPdf: 'PDF Report',
    pdfSavedDocs: 'PDF report saved in Documents/HishabKhata.',
    pdfSavedDownload: 'Monthly PDF statement downloaded.',
    dateFromLabel: 'From',
    dateToLabel: 'To',
    preset7D: 'Last 7D',
    presetMonth: 'This Month',
    clearRange: 'Reset',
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
    confirmDelete: 'Confirm',
    deleting: 'Deleting...',
    cancel: 'Cancel',
    deleteBtn: 'Delete',
    editBtn: 'Edit',
    today: 'Today',
    yesterday: 'Yesterday',
    seeAllSubtitleMore: (count) => `View ${count} more transactions`,
    seeAllSubtitleDefault: 'View all transactions & filters',
    selectModeBtn: 'Select',
    selectAllBtn: 'Select All',
    deselectAllBtn: 'Deselect All',
    selectedCount: (count) => `${count} selected`,
    deleteSelectedBtn: (count) => `Delete (${count})`,
    confirmDeleteSelected: () => 'Confirm',
    longPressHint: 'Long-press any row to select & bulk delete',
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
    allowanceDesc: 'Move funds from Business to Personal ledger.',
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
    viewPayment: 'Payment',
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
    savingsRestoredTag: 'Returned to savings',
    restoreSavingsLabel: (goalTitle) => `Return collected amount to "${goalTitle}"`,
    sourceBudgetBadge: 'From Budget',
    sourceSavingsBadge: (goalTitle) => (goalTitle ? `Savings · ${goalTitle}` : 'From Savings'),
    sourceOtherBadge: 'Others (No Deduction)',
    personReceivableDue: 'Receivable',
    personPayableDue: 'Payable',
    personNetLabel: 'Net Balance',
    personBuySellTitle: 'Total Buy & Sell',
    personTotalBuy: 'Total Buy',
    personTotalSell: 'Total Sell',
    personDueTitle: 'Receivable & Payable',
    personTotalProfit: 'Total Profit',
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
    personPaymentCollectBtn: 'Collect Payment',
    personPaymentPayBtn: 'Pay Back',
    personAllSettledBadge: 'All Settled',
    personPayCollectTitle: 'Collect Payment',
    personPayPayTitle: 'Pay Back',
    personPayTotalDueLabel: 'Total Due',
    personPayFifoHint: 'Applied oldest due date first (FIFO):',
    personPayFifoFullTag: 'Settled',
    personPayFifoPartialTag: (remaining) => `${remaining} left`,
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
    activeStatus: 'Active',
    signInBtn: 'Sign In',
    logInBtn: 'Log In',
    appearanceSectionTitle: 'Appearance & Home',
    themeLabel: 'Theme',
    themeLight: 'Light',
    themeDark: 'Dark',
    heroDisplayLabel: 'Home Hero Card',
    heroDisplayBalance: 'Available Balance',
    heroDisplayBudget: 'Remaining Budget',
    heroDisplayHint: 'Choose whether the large Home card shows your available balance or remaining monthly budget.',
    preferencesSaved: 'Saved',
    preferencesSectionTitle: 'Preferences',
    reminderLabel: 'Daily Reminder',
    reminderDesc: 'Remind me daily to log today’s spending',
    reminderTimeLabel: 'Reminder Time',
    reminderNotifTitle: 'Log today’s expenses',
    reminderNotifBody: 'Take a moment to record your income and spending in Expense Track.',
    reminderPermDenied: 'Notifications are blocked — allow permission in device settings.',
    monthStartDayLabel: 'Month Start Date',
    monthStartDayOption: (day) => `Day ${day} of month`,
    activeCyclePreview: (range) => `Active cycle: ${range}`,
    defaultWalletLabel: 'Default Wallet',
    securitySectionTitle: 'Security & App Lock',
    appLockLabel: 'App Lock (PIN)',
    appLockDescOff: 'Off by default — protect your ledger with a 4-digit PIN',
    appLockDescOn: '4-digit PIN lock is active',
    changePinBtn: 'Change PIN',
    biometricLabel: 'Fingerprint / Face Unlock',
    biometricDescFace: 'Unlock with Face ID / Face Unlock',
    biometricDescFingerprint: 'Unlock with Fingerprint / Touch ID',
    biometricDescBoth: 'Unlock with your device fingerprint or face',
    biometricUnavailable: 'No fingerprint or face unlock is enrolled on this device.',
    biometricFailed: 'Biometric verification did not complete.',
    biometricPromptTitle: 'Unlock Expense Track',
    biometricPromptSubtitle: 'Verify using your fingerprint or face',
    biometricPromptReason: 'Authenticate to unlock your ledger',
    autoLockLabel: 'Auto-Lock After',
    autoLock15s: '15 seconds',
    autoLock30s: '30 seconds',
    autoLock1m: '1 minute',
    autoLock2m: '2 minutes',
    autoLock5m: '5 minutes',
    autoLockCloseOnly: 'Only when closed',
    pinSetupTitle: 'Set 4-Digit PIN',
    pinConfirmTitle: 'Confirm Your PIN',
    pinChangeTitle: 'Enter New 4-Digit PIN',
    pinDisableTitle: 'Enter Current PIN to Turn Off',
    pinVerifyCurrentTitle: 'Enter Current PIN',
    pinMismatchErr: 'PINs did not match. Try again.',
    pinWrongErr: 'Incorrect PIN. Please try again.',
    lockTitle: 'App Locked',
    lockSubtitle: 'Enter your 4-digit PIN to continue',
    lockBiometricBtn: 'Fingerprint / Face',
    lockForgotBtn: 'Forgot PIN?',
    lockForgotDesc: 'Resetting PIN turns off App Lock and signs out of your cloud account for safety.',
    lockForgotConfirmBtn: 'Reset PIN',
    restoreBackupBtn: 'Restore from Backup File',
    restorePreviewTitle: 'Backup File Ready',
    restorePreviewCounts: (tx, debts, people) => `${tx} transactions · ${debts} debt records · ${people} contacts`,
    restoreConfirmBtn: 'Restore Data',
    restoringBtn: 'Restoring...',
    restoreSuccess: (count) => `Restored ${count} new records.`,
    restoreNoneAdded: 'All records from this backup are already present.',
    restoreInvalidErr: 'Please choose a valid HishabKhata JSON backup file.',
    optionalFeaturesSectionTitle: 'Optional Features',
    optionalFeaturesHint: 'Off by default to keep your workspace clean — enable only what you use.',
    featureRecurringLabel: 'Recurring Transactions',
    featureRecurringDesc: 'Schedule monthly rent, bills, or salary for auto-add or 1-tap confirmation',
    featurePersonalDebtsLabel: 'Personal Lending & Borrowing',
    featurePersonalDebtsDesc: 'Track personal loans you gave to or borrowed from friends & family',
    featureSavingsGoalsLabel: 'Savings Goals',
    featureSavingsGoalsDesc: 'Track target savings milestones with optional wallet balance sync',
    appsSectionRowLabel: 'Applications & Softwares',
    appsSectionRowSubtitle: 'Download Android APK, Windows EXE & iOS editions',
    adminSectionTitle: 'Admin Controls',
    adminRowLabel: 'Admin Panel',
    adminRowSubtitle: 'Total users, installer download links & update alerts',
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
    editBalancesBtn: 'Set Balances',
    modalTitle: 'Set Wallet Balances',
    modalSubtitle: 'Enter how much money you currently have in each wallet to update balances at once.',
    currentPrefix: 'Current',
    newTotalLabel: 'New Total Balance',
    saveBalancesBtn: 'Save Balances',
    savingBalancesBtn: 'Saving...',
    openingBalanceTitle: (methodLabel) => `Opening Balance · ${methodLabel}`,
    adjustBalanceTitle: (methodLabel) => `Balance Adjustment · ${methodLabel}`,
    adjustNote: (fromText, toText) => `Manual balance: ${fromText} → ${toText}`,
    scopeNotePersonal: 'Adjustments will be saved to your Personal ledger',
    scopeNoteBusiness: 'Adjustments will be saved to your Business ledger',
    scopeNoteBoth: 'Adjustments will save to Personal ledger to match combined totals',
    errInvalidBalance: 'Please enter a valid amount (0 or higher).',
  },
  undo: {
    deletedOne: (title) => `Deleted "${title}"`,
    deletedMany: (count) => `Deleted ${count} transactions`,
    undoBtn: 'Undo',
    secondsLeft: (sec) => `${sec}s`,
  },
  customCategory: {
    addBtn: 'New Category',
    manageTitle: 'Custom Categories',
    nameLabel: 'Category Name',
    namePlaceholder: 'e.g. Tea & Snacks or Side Project',
    iconLabel: 'Choose Icon',
    colorLabel: 'Choose Color',
    saveBtn: 'Create Category',
    errName: 'Please enter a category name.',
    emptyDesc: 'Create your own categories tailored to your spending and income.',
    customBadge: 'Custom',
  },
  recurring: {
    sectionTitle: 'Monthly Recurring',
    manageBtn: 'Manage Rules',
    dueTitle: 'Due Recurring Entries',
    dueSubtitle: (count) => `${count} ready`,
    applyNowBtn: 'Log Now',
    skipBtn: 'Skip',
    autoPostLabel: 'Auto-post on due day',
    dayOfMonthLabel: 'Day of Month',
    dayOption: (d) => `Day ${d} of month`,
    pauseBtn: 'Pause',
    resumeBtn: 'Resume',
    repeatMonthlyToggle: 'Repeat monthly as recurring rule',
    activeLabel: 'Active',
    pausedLabel: 'Paused',
    emptyTitle: 'No recurring rules yet',
    emptyDesc: 'Save monthly rent, internet bills, or salary for automatic or 1-tap logging.',
    addTitle: 'New Monthly Rule',
    saveBtn: 'Save Rule',
  },
  personalDebts: {
    sectionTitle: 'Personal Lending & Borrowing',
    sectionSubtitle: 'Track money you lent or borrowed personally',
    addBtn: 'Add Loan / Debt',
    manageBtn: 'Manage',
    lendTab: 'Lent (Receivable)',
    borrowTab: 'Borrowed (Payable)',
    personLabel: 'Person Name',
    personPlaceholder: 'e.g. Sakib / Cousin',
    reasonLabel: 'Reason / Item',
    reasonPlaceholder: 'e.g. Emergency loan / Ticket share',
    fromWalletToggle: 'Update my wallet / bank balance immediately',
    fundingSourceLabel: 'Where are you lending this from?',
    sourceBudgetTitle: 'Budget',
    sourceBudgetDesc: 'Deducts from budget & wallet',
    sourceSavingsTitle: 'Savings',
    sourceSavingsDesc: 'Deducts from Savings Goal',
    sourceOtherTitle: 'Others',
    sourceOtherDesc: 'No budget or savings deduction',
    selectGoalLabel: 'Select Savings Goal',
    noSavingsGoalsNotice: 'No savings goal with balance found.',
    insufficientSavingsErr: 'Not enough balance in selected goal.',
    otherNoDeductionHint: 'No money will be deducted from budget, wallets, or savings.',
    receivableLabel: 'Receivable',
    payableLabel: 'Payable',
    netLabel: 'Net Position',
    emptyTitle: 'No personal lending or borrowing records',
    emptyDesc: 'Enable clean tracking whenever you lend money to friends or borrow temporarily.',
  },
  savings: {
    sectionTitle: 'Savings Goals',
    sectionSubtitle: 'Track your milestones & deposits',
    addBtn: 'New Goal',
    modalAddTitle: 'Create Savings Goal',
    goalTitleLabel: 'Goal Name',
    goalTitlePlaceholder: 'e.g. Emergency Fund or New Laptop',
    targetAmountLabel: 'Target Amount (৳)',
    initialSavedLabel: 'Initial Saved (৳, Optional)',
    targetDateOptional: 'Target Date (Optional)',
    colorLabel: 'Accent Color',
    depositBtn: '+ Deposit',
    withdrawBtn: '− Withdraw',
    adjustTitleDeposit: 'Deposit to Goal',
    adjustTitleWithdraw: 'Withdraw from Goal',
    deltaAmountLabel: 'Amount (৳)',
    syncWalletLabel: 'Sync with wallet balance',
    remainingLabel: 'Remaining',
    completedBadge: 'Goal Reached!',
    emptyTitle: 'No savings goals yet',
    emptyDesc: 'Create a goal for emergencies, travel, or major purchases.',
    saveBtn: 'Create Goal',
  },
  about: {
    sectionTitle: 'App & More',
    rowLabel: 'About App',
    modalTitle: 'About',
    taglinePersonal: 'Personal · Budget · Wallets',
    taglineFull: 'Expenses · Budget · Business & Debts',
    appInfoHeading: 'App Information',
    versionLabel: 'App Version',
    developedByLabel: 'Developed By',
    developerHeading: 'Developer Profile',
    githubLabel: 'GitHub',
    portfolioLabel: 'Portfolio Website',
    termsRowLabel: 'Terms & Conditions',
    termsModalTitle: 'Terms & Conditions',
    termsItems: [
      {
        title: '1. Usage & Purpose',
        body: 'This app is built to help you organize personal and business expenses, budgets, wallets, and lending/credit ledgers. You remain responsible for verifying the accuracy of entered figures.',
      },
      {
        title: '2. Data & Privacy',
        body: 'Your records are stored strictly in your own Google/cloud account or locally on your device in Local Drive mode. Your financial data is never sold or shared with third parties.',
      },
      {
        title: '3. Backups & Security',
        body: 'Exporting regular JSON backups is recommended to prevent accidental data loss. You can also enable PIN or biometric App Lock for local device protection.',
      },
      {
        title: '4. Updates to Terms',
        body: 'Features and these terms may be refined as the app improves over time. Continued use of the application constitutes acceptance of the current terms.',
      },
    ],
    termsFooter: 'Last updated: v1.0.0 · Maintained by MD Mehadi Hassan',
    termsCloseBtn: 'Got It',
    updateRowLabel: 'Check for Updates',
    updateModalTitle: 'App Updates',
    updateChecking: 'Checking for updates...',
    updateUpToDateTitle: "You're Up to Date",
    updateUpToDateDesc: 'You are running the latest available version. No pending updates were found.',
    updateAvailableTitle: 'Update Available',
    updateAvailableDesc: 'A newer version is ready to apply. Reload the app below to switch to it.',
    updateOfflineTitle: 'You Are Offline',
    updateOfflineDesc: 'Please connect to the internet and try again to check for updates.',
    updateVersionLabel: 'Current Version',
    updateEditionLabel: 'Edition',
    updateStatusLabel: 'Status',
    updateStatusLatest: 'Up to date',
    updateStatusReady: 'Update ready',
    updateStatusOffline: 'Offline',
    updateCheckAgainBtn: 'Check Again',
    updateReloadBtn: 'Update & Reload',
    updateNewBadge: 'New',
    updateAvailableRemoteDesc: (version) => `Version ${version} is now available for your device. Tap below to download directly in your browser.`,
    updateDownloadNewBtn: 'Download New Update',
    updateLatestVersionLabel: 'Latest Version',
    updateReleaseNotesLabel: 'What’s New',
    updateNoDownloadLink: 'No direct download link has been published for this build yet.',
    updatePlatformLabel: 'Platform',
    updateToastDismiss: 'Later',
  },
  appsDownload: {
    modalTitle: 'Applications & Softwares',
    modalSubtitle: 'Choose your platform and edition to download the native app directly',
    platformLabel: 'Select Platform',
    editionLabel: 'Select Edition',
    platformAndroid: 'Android (APK)',
    platformWindows: 'Windows (EXE)',
    platformIos: 'iOS (IPA)',
    editionPersonal: 'Personal Edition',
    editionPersonalDesc: 'Dedicated to personal income, expenses, budgets & wallets',
    editionFull: 'Full / Both Edition',
    editionFullDesc: 'Personal + Business ledger & credit tracking combined',
    latestVersionLabel: 'Latest Release',
    fileLabel: 'Installer File',
    notesLabel: 'Release Notes',
    downloadBtn: 'Download App',
    checkUpdateBtn: 'Check for Update',
    checkingBtn: 'Checking...',
    linkReadyNote: 'Ready for direct download',
    linkMissingNote: 'No download link has been published for this edition yet.',
    lastUpdatedPrefix: 'Updated:',
  },
  adminPanel: {
    modalTitle: 'Admin Panel',
    totalUsersLabel: 'Total Registered Users',
    recentUsersTitle: 'Recent User Profiles',
    noRecentUsers: 'No user records found yet.',
    platformAndroid: 'Android (APK)',
    platformWindows: 'Windows (EXE)',
    platformIos: 'iOS (IPA)',
    editionPersonalHeading: 'Personal Edition',
    editionFullHeading: 'Full / Both Edition',
    versionLabel: 'Version (e.g. v1.0.1)',
    versionPlaceholder: 'v1.0.1',
    linkLabel: 'Update Download Link',
    linkPlaceholder: 'https://... direct installer download link',
    fileNameLabel: 'Installer File Name',
    fileNamePlaceholder: 'HishabKhata.apk',
    notesLabel: 'Release Notes (Optional)',
    notesPlaceholder: 'What changed in this release...',
    uploadFileBtn: 'Upload Installer File',
    uploadingProgress: (pct) => `Uploading ${pct}%`,
    uploadHint: 'Upload to Firebase Storage to auto-fill the link, or paste any direct HTTPS download link below.',
    uploadPermissionErr: 'Storage upload permission unavailable — paste a direct HTTPS link (GitHub Releases, Drive, CDN) and save.',
    saveLinksBtn: 'Save Download Links',
    savingLinksBtn: 'Saving...',
    linksSavedMsg: 'All release links and versions saved.',
    invalidUrlErr: 'Every download link must start with https://',
    notifySectionTitle: 'Broadcast Update Notification',
    notifyTitleLabel: 'Notification Title',
    notifyTitlePlaceholder: 'e.g. New HishabKhata Update Available!',
    notifyMessageLabel: 'Notification Message',
    notifyMessagePlaceholder: 'Tap Download New Update to install the latest version.',
    notifyVersionLabel: 'Target Version',
    sendNotifyBtn: 'Send Update Notification',
    sendingNotifyBtn: 'Sending...',
    notifySentMsg: 'Update notification sent to all users!',
    notifyErrEmpty: 'Please fill in title, message, and target version.',
    lastSentPrefix: 'Last sent:',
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
