import type { Language } from '../types';

export const copy: Record<
  Language,
  {
    brand: string;
    tagline: string;
    nav: {
      home: string;
      about: string;
      rights: string;
      contact: string;
      openPortal: string;
    };
    hero: {
      kicker: string;
      title: string;
      subtitle: string;
      primaryCta: string;
      secondaryCta: string;
      metrics: Array<{ value: string; label: string; context: string }>;
    };
    rightsSection: {
      title: string;
      subtitle: string;
      searchPlaceholder: string;
      allCategories: string;
      checklistTitle: string;
      empty: string;
      disclaimer: string;
    };
    workflowSection: {
      title: string;
      subtitle: string;
      steps: Array<{ num: string; title: string; body: string }>;
    };
    mediationSection: {
      title: string;
      subtitle: string;
      points: string[];
      cta: string;
    };
    auth: {
      signIn: string;
      register: string;
      adminAccess: string;
      resetPassword: string;
      email: string;
      password: string;
      fullName: string;
      phone: string;
      nid: string;
      role: string;
      tenant: string;
      landlord: string;
      mediator: string;
      admin: string;
      licenseNo: string;
      specialization: string;
      organization: string;
      submitSignIn: string;
      submitRegister: string;
      demoHeading: string;
      demoTenant: string;
      demoLandlord: string;
      demoMediator: string;
      adminPasscode: string;
      claimAdminTitle: string;
      claimAdminDesc: string;
      claimAdminBtn: string;
    };
    workspace: {
      overview: string;
      rights: string;
      properties: string;
      agreements: string;
      payments: string;
      disputes: string;
      mediation: string;
      messages: string;
      notifications: string;
      profile: string;
      adminPanel: string;
      signOut: string;
      welcome: string;
      profileSettings: string;
      saveProfile: string;
    };
    categories: Record<string, string>;
    statuses: Record<string, string>;
  }
> = {
  en: {
    brand: 'NitiSheba',
    tagline: 'Ethical Tenant-Landlord Rights & Dispute Resolution Portal for Bangladesh',
    nav: {
      home: 'Home',
      about: 'About',
      rights: 'Legal Awareness',
      contact: 'Contact',
      openPortal: 'Open Portal',
    },
    hero: {
      kicker: 'Bangladesh Residential & Commercial Tenancy Governance',
      title: 'Transparent rental agreements, verified payment records, and structured mediation.',
      subtitle:
        'NitiSheba replaces informal verbal promises with bilingual legal guidance, dual-confirmed rental contracts, downloadable BDT rent receipts, and neutral online dispute resolution.',
      primaryCta: 'Enter Portal Workspace',
      secondaryCta: 'Explore Legal Rights',
      metrics: [
        { value: '2 Languages', label: 'Bangla & English', context: 'Full parity across rights & dashboards' },
        { value: '4 Roles', label: 'Tenant, Landlord, Mediator, Admin', context: 'Server-enforced access control' },
        { value: '4 PDF Exports', label: 'Agreements, Receipts & Settlements', context: 'Recordkeeping documents' },
        { value: 'Private Vault', label: 'Role-Gated Evidence Storage', context: 'Authorized case-only downloads' },
      ],
    },
    rightsSection: {
      title: 'Know Your Rights in Bangladesh Tenancies',
      subtitle:
        'Educational guidance grounded in the Premises Rent Control Act, 1991, Transfer of Property Act, 1882, and Registration Act, 1908.',
      searchPlaceholder: 'Search deposits, rent increase, eviction notice, FAQ...',
      allCategories: 'All Topics',
      checklistTitle: 'Practical Protection Checklist',
      empty: 'No legal articles match your current filter.',
      disclaimer:
        'Educational Notice: Published articles and templates provide general informational guidance for Bangladesh tenancies and do not constitute formal legal advice or replace a licensed advocate.',
    },
    workflowSection: {
      title: 'One accountable record from lease signing to settlement',
      subtitle: 'Designed for residential apartments and commercial shops across Dhaka, Chattogram, and nationwide.',
      steps: [
        {
          num: '01.',
          title: 'Draft & Dual-Confirm Rental Terms',
          body: 'Landlords specify BDT rent, security deposit, utility rules, and notice window. Tenants review and confirm before activation.',
        },
        {
          num: '02.',
          title: 'Maintain Verifiable Rent Records',
          body: 'Log monthly payments via bKash, Nagad, Bank Transfer, or Cash with numbered receipts and landlord verification (ledger only).',
        },
        {
          num: '03.',
          title: 'Upload Private Evidence & Message',
          body: 'Open categorized disputes with timestamped messages and private document uploads accessible only to authorized participants.',
        },
        {
          num: '04.',
          title: 'Settle with Verified Neutral Mediators',
          body: 'Admin-verified mediators schedule online mediation sessions and issue dual-accepted settlement certificates.',
        },
      ],
    },
    mediationSection: {
      title: 'Impartial online mediation built on documented facts',
      subtitle:
        'NitiSheba connects disputing parties with verified mediators who review rent history, agreements, and uploaded evidence in one structured dossier.',
      points: [
        'Strict neutrality: neither tenant nor landlord controls mediator assignment.',
        'Dedicated mediation sessions, mediator notes, and tamper-evident message logs.',
        'Downloadable PDF Dispute Summaries and Settlement Certificates.',
      ],
      cta: 'Sign In to File or Review a Case',
    },
    auth: {
      signIn: 'Sign In',
      register: 'Create Account',
      adminAccess: 'Admin Console',
      resetPassword: 'Reset Password',
      email: 'Email Address',
      password: 'Password',
      fullName: 'Full Legal Name',
      phone: 'Bangladesh Mobile (+880...)',
      nid: 'NID Number (Optional)',
      role: 'Account Role',
      tenant: 'Tenant',
      landlord: 'Landlord',
      mediator: 'Mediator',
      admin: 'Administrator',
      licenseNo: 'Bar / Mediation License No.',
      specialization: 'Specialization',
      organization: 'Organization / Panel',
      submitSignIn: 'Sign In to Workspace',
      submitRegister: 'Register Account',
      demoHeading: 'Instant Exploration (Sample Profiles)',
      demoTenant: 'Try as Tenant (Tanvir)',
      demoLandlord: 'Try as Landlord (Farhana)',
      demoMediator: 'Try as Mediator (Adv. Mahmud)',
      adminPasscode: 'Administrator Passcode',
      claimAdminTitle: 'First-Run Administrator Setup',
      claimAdminDesc: 'No Administrator password is configured yet. Create the initial Admin password now.',
      claimAdminBtn: 'Claim Administrator Access',
    },
    workspace: {
      overview: 'Overview',
      rights: 'Legal Awareness',
      properties: 'Properties',
      agreements: 'Rental Agreements',
      payments: 'Rent Management',
      disputes: 'Disputes',
      mediation: 'Online Mediation',
      messages: 'Messages',
      notifications: 'Notifications',
      profile: 'User Profile',
      adminPanel: 'Admin Governance',
      signOut: 'Sign Out',
      welcome: 'Workspace Overview',
      profileSettings: 'Profile, Verification & Avatar',
      saveProfile: 'Save Profile',
    },
    categories: {
      security_deposit: 'Security Deposit',
      rent_increase: 'Rent Increase',
      unpaid_rent: 'Unpaid Rent',
      eviction: 'Eviction & Notice',
      eviction_notice: 'Eviction Notice',
      repairs: 'Repairs & Maintenance',
      maintenance: 'Property Maintenance',
      property_damage: 'Property Damage',
      utilities: 'Utilities & Billing',
      utility_billing: 'Utility Billing',
      commercial: 'Commercial Lease',
      notice_template: 'Commercial & Notice Templates',
      contract_breach: 'Agreement Violation',
      other: 'Other Rental Issues',
    },
    statuses: {
      available: 'Available',
      occupied: 'Occupied',
      maintenance: 'Maintenance',
      draft: 'Draft',
      pending_tenant: 'Awaiting Tenant Confirmation',
      active: 'Active',
      expired: 'Expired',
      terminated: 'Terminated',
      recorded: 'Recorded (Pending Verification)',
      verified: 'Verified',
      overdue: 'Overdue',
      submitted: 'Submitted',
      under_review: 'Under Review',
      direct_negotiation: 'Direct Negotiation',
      mediation_assigned: 'Mediator Assigned',
      in_mediation: 'In Mediation',
      resolved: 'Resolved',
      closed: 'Closed',
      pending: 'Pending Verification',
      suspended: 'Suspended',
      scheduled: 'Scheduled',
      completed: 'Completed',
      cancelled: 'Cancelled',
    },
  },
  bn: {
    brand: 'নীতিসেবা',
    tagline: 'বাংলাদেশের আবাসিক ও বাণিজ্যিক ভাড়াটিয়া-বাড়িওয়ালা অধিকার ও বিরোধ নিষ্পত্তি পোর্টাল',
    nav: {
      home: 'হোম',
      about: 'আমাদের সম্পর্কে',
      rights: 'আইনি সচেতনতা',
      contact: 'যোগাযোগ',
      openPortal: 'পোর্টালে প্রবেশ',
    },
    hero: {
      kicker: 'বাংলাদেশ আবাসিক ও বাণিজ্যিক ভাড়া ব্যবস্থাপনা প্ল্যাটফর্ম',
      title: 'স্বচ্ছ ভাড়া চুক্তি, যাচাইকৃত রসিদ এবং নিরপেক্ষ অনলাইন বিরোধ নিষ্পত্তি।',
      subtitle:
        'নীতিসেবা মৌখিক প্রতিশ্রুতির পরিবর্তে বাংলা ও ইংরেজিতে আইনি সচেতনতা, উভয় পক্ষের সম্মতিভিত্তিক চুক্তিপত্র, ডাউনলোডযোগ্য ভাড়ার রসিদ এবং যাচাইকৃত মধ্যস্থতাকারীর মাধ্যমে সমাধান নিশ্চিত করে।',
      primaryCta: 'ওয়ার্কস্পেসে প্রবেশ করুন',
      secondaryCta: 'আইনি অধিকার জানুন',
      metrics: [
        { value: '২টি ভাষা', label: 'বাংলা ও ইংরেজি', context: 'সকল তথ্য ও ড্যাশবোর্ডে পূর্ণ সমর্থন' },
        { value: '৪টি ভূমিকা', label: 'ভাড়াটিয়া, মালিক, মধ্যস্থতাকারী, প্রশাসক', context: 'সার্ভার-নিয়ন্ত্রিত প্রবেশাধিকার' },
        { value: '৪ ধরনের PDF', label: 'চুক্তি, রসিদ, মামলা ও নিষ্পত্তি', context: 'নথি সংরক্ষণের জন্য প্রস্তুত' },
        { value: 'গোপন ভল্ট', label: 'নিরাপদ প্রমাণ সংরক্ষণ', context: 'কেবল অনুমোদিত পক্ষের জন্য উন্মুক্ত' },
      ],
    },
    rightsSection: {
      title: 'আপনার ভাড়া সংক্রান্ত আইনি অধিকার জানুন',
      subtitle:
        'বাড়ি ভাড়া নিয়ন্ত্রণ আইন, ১৯৯১, সম্পত্তি হস্তান্তর আইন, ১৮৮২ এবং নিবন্ধন আইন, ১৯০৮-এর আলোকে শিক্ষামূলক দিকনির্দেশনা।',
      searchPlaceholder: 'জামানত, ভাড়া বৃদ্ধি, উচ্ছেদ নোটিশ, প্রশ্নোত্তর খুঁজুন...',
      allCategories: 'সকল বিষয়',
      checklistTitle: 'সুরক্ষার করণীয় তালিকা',
      empty: 'আপনার অনুসন্ধানের সাথে কোনো নিবন্ধ মেলেনি।',
      disclaimer:
        'শিক্ষামূলক বিজ্ঞপ্তি: প্রকাশিত নিবন্ধ ও নমুনা কেবল সাধারণ তথ্য ও নথি সংরক্ষণের জন্য; এটি কোনো আনুষ্ঠানিক আইনি পরামর্শ বা আইনজীবীর বিকল্প নয়।',
    },
    workflowSection: {
      title: 'চুক্তি স্বাক্ষর থেকে বিরোধ নিষ্পত্তি পর্যন্ত একটি নির্ভরযোগ্য নথি',
      subtitle: 'ঢাকা, চট্টগ্রাম ও সারাদেশের আবাসিক ফ্ল্যাট এবং বাণিজ্যিক দোকান/অফিসের জন্য উপযোগী।',
      steps: [
        {
          num: '০১.',
          title: 'ডিজিটাল চুক্তি তৈরি ও উভয় পক্ষের সম্মতি',
          body: 'বাড়িওয়ালা মাসিক ভাড়া, অগ্রিম জামানত, ইউটিলিটি ও নোটিশ সময়কাল নির্ধারণ করবেন এবং ভাড়াটিয়া যাচাই করে সম্মতি দেবেন।',
        },
        {
          num: '০২.',
          title: 'মাসিক ভাড়ার হিসাব ও যাচাইকৃত রসিদ',
          body: 'বিকাশ, নগদ, ব্যাংক বা নগদ পরিশোধের তথ্য সংরক্ষণ করুন এবং ক্রমিক নম্বরযুক্ত PDF রসিদ ডাউনলোড করুন।',
        },
        {
          num: '০৩.',
          title: 'গোপন প্রমাণ আপলোড ও বার্তা বিনিময়',
          body: 'যেকোনো বিরোধের ক্ষেত্রে প্রমাণপত্র সংযুক্ত করে মামলা দায়ের করুন এবং সময়চিহ্নিত বার্তার মাধ্যমে আলোচনা করুন।',
        },
        {
          num: '০৪.',
          title: 'যাচাইকৃত মধ্যস্থতাকারীর মাধ্যমে নিষ্পত্তি',
          body: 'প্রশাসক-নিয়োজিত নিরপেক্ষ মধ্যস্থতাকারী অনলাইন সেশন পরিচালনা করে উভয় পক্ষের সম্মতিতে নিষ্পত্তি সনদ তৈরি করবেন।',
        },
      ],
    },
    mediationSection: {
      title: 'প্রমাণভিত্তিক ও নিরপেক্ষ অনলাইন মধ্যস্থতা সেবা',
      subtitle:
        'নীতিসেবা উভয় পক্ষকে যাচাইকৃত মধ্যস্থতাকারীর সাথে যুক্ত করে, যিনি চুক্তি, ভাড়ার ইতিহাস ও প্রমাণাদি পর্যালোচনা করেন।',
      points: [
        'পূর্ণ নিরপেক্ষতা: ভাড়াটিয়া বা বাড়িওয়ালা কেউই মধ্যস্থতাকারী নিয়োগ নিয়ন্ত্রণ করতে পারেন না।',
        'নির্ধারিত মধ্যস্থতা সেশন, নিরপেক্ষ নোট ও সুরক্ষিত বার্তা ইতিহাস।',
        'তাৎক্ষণিক PDF মামলার সারসংক্ষেপ ও নিষ্পত্তি সনদ ডাউনলোড সুবিধা।',
      ],
      cta: 'মামলা দায়ের বা পর্যালোচনার জন্য সাইন ইন করুন',
    },
    auth: {
      signIn: 'সাইন ইন',
      register: 'নতুন অ্যাকাউন্ট',
      adminAccess: 'অ্যাডমিন কনসোল',
      resetPassword: 'পাসওয়ার্ড পুনরুদ্ধার',
      email: 'ইমেইল ঠিকানা',
      password: 'পাসওয়ার্ড',
      fullName: 'পূর্ণ নাম',
      phone: 'মোবাইল নম্বর (+880...)',
      nid: 'জাতীয় পরিচয়পত্র নম্বর (ঐচ্ছিক)',
      role: 'ব্যবহারকারীর ধরন',
      tenant: 'ভাড়াটিয়া',
      landlord: 'বাড়িওয়ালা / মালিক',
      mediator: 'মধ্যস্থতাকারী',
      admin: 'প্রশাসক',
      licenseNo: 'বার / মধ্যস্থতা সনদ নম্বর',
      specialization: 'বিশেষজ্ঞতার ক্ষেত্র',
      organization: 'প্রতিষ্ঠান / প্যানেল',
      submitSignIn: 'ওয়ার্কস্পেসে প্রবেশ করুন',
      submitRegister: 'নিবন্ধন সম্পন্ন করুন',
      demoHeading: 'দ্রুত পরীক্ষা করুন (নমুনা প্রোফাইল)',
      demoTenant: 'ভাড়াটিয়া হিসেবে দেখুন (তানভীর)',
      demoLandlord: 'বাড়িওয়ালা হিসেবে দেখুন (ফারহানা)',
      demoMediator: 'মধ্যস্থতাকারী হিসেবে দেখুন (অ্যাড. মাহমুদ)',
      adminPasscode: 'প্রশাসক পাসকোড',
      claimAdminTitle: 'প্রাথমিক অ্যাডমিন সেটআপ',
      claimAdminDesc: 'এখনো কোনো অ্যাডমিন পাসওয়ার্ড সেট করা হয়নি। প্রাথমিক পাসওয়ার্ড তৈরি করুন।',
      claimAdminBtn: 'অ্যাডমিন অ্যাক্সেস সেট করুন',
    },
    workspace: {
      overview: 'সারসংক্ষেপ',
      rights: 'আইনি সচেতনতা',
      properties: 'সম্পত্তি তালিকা',
      agreements: 'ভাড়া চুক্তি',
      payments: 'ভাড়া ব্যবস্থাপনা',
      disputes: 'বিরোধ',
      mediation: 'অনলাইন মধ্যস্থতা',
      messages: 'বার্তা',
      notifications: 'বিজ্ঞপ্তি',
      profile: 'প্রোফাইল',
      adminPanel: 'প্রশাসনিক প্যানেল',
      signOut: 'সাইন আউট',
      welcome: 'ওয়ার্কস্পেস সারসংক্ষেপ',
      profileSettings: 'প্রোফাইল, যাচাই ও ছবি',
      saveProfile: 'তথ্য সংরক্ষণ করুন',
    },
    categories: {
      security_deposit: 'অগ্রিম জামানত',
      rent_increase: 'ভাড়া বৃদ্ধি',
      unpaid_rent: 'বকেয়া ভাড়া',
      eviction: 'উচ্ছেদ ও নোটিশ',
      eviction_notice: 'উচ্ছেদ নোটিশ',
      repairs: 'মেরামত ও রক্ষণাবেক্ষণ',
      maintenance: 'সম্পত্তি রক্ষণাবেক্ষণ',
      property_damage: 'সম্পত্তির ক্ষতি',
      utilities: 'ইউটিলিটি ও বিল',
      utility_billing: 'ইউটিলিটি বিলিং',
      commercial: 'বাণিজ্যিক চুক্তি',
      notice_template: 'বাণিজ্যিক ও নোটিশ নমুনা',
      contract_breach: 'চুক্তি লঙ্ঘন',
      other: 'অন্যান্য ভাড়া সংক্রান্ত বিষয়',
    },
    statuses: {
      available: 'ভাড়ার জন্য প্রস্তুত',
      occupied: 'ভাড়া দেওয়া হয়েছে',
      maintenance: 'মেরামতাধীন',
      draft: 'খসড়া',
      pending_tenant: 'ভাড়াটিয়ার সম্মতির অপেক্ষায়',
      active: 'সক্রিয়',
      expired: 'মেয়াদোত্তীর্ণ',
      terminated: 'সমাপ্ত',
      recorded: 'নথিভুক্ত (যাচাই অপেক্ষমাণ)',
      verified: 'যাচাইকৃত',
      overdue: 'বকেয়া',
      submitted: 'দাখিলকৃত',
      under_review: 'পর্যালোচনাধীন',
      direct_negotiation: 'সরাসরি আলোচনা',
      mediation_assigned: 'মধ্যস্থতাকারী নিয়োজিত',
      in_mediation: 'মধ্যস্থতা চলমান',
      resolved: 'নিষ্পত্তিকৃত',
      closed: 'বন্ধ',
      pending: 'যাচাইয়ের অপেক্ষায়',
      suspended: 'স্থগিত',
      scheduled: 'নির্ধারিত',
      completed: 'সম্পন্ন',
      cancelled: 'বাতিল',
    },
  },
};
