export * from './techPack';
import { StandardFactoryTechPack } from './techPack';

export type EntityCode = 'ARIEL_BD' | 'ARIEL_UK' | 'ARIEL_US' | 'ARIEL_EU' | 'ARIEL_AU' | (string & {});

export type CurrencyCode = 'BDT' | 'GBP' | 'USD' | 'EUR' | 'AUD' | (string & {});

export interface StationBankAccount {
  id?: string;
  bankName: string;
  accountNumberMask: string;
  currency: CurrencyCode;
  type: string;
  branch?: string;
  swiftBic?: string;
  routingOrSortCode?: string;
  purpose?: string;
  isPrimary?: boolean;
  isErq?: boolean;
}

export interface StatutoryOfficer {
  id: string;
  name: string;
  designation: string;
  nationalIdOrTin?: string;
  signingAuthority: 'SOLO_A_SIGNATORY' | 'JOINT_SIGNATORY' | 'AUTHORIZED_REPRESENTATIVE';
  email?: string;
  phone?: string;
  status: 'ACTIVE' | 'EMERITUS';
  notes?: string;
}

export interface InterEntityRoute {
  sourceStation: EntityCode;
  destinationStation: EntityCode;
  incoterm: 'FOB' | 'CIF' | 'DDP' | 'CFR';
  customsRegime: string;
  freightCorridor: string;
  destination3PL: string;
  currencyRepatriation: string;
  regulatoryCircular?: string;
}

export interface CompanyEntity {
  id: string;
  code: EntityCode;
  legalName: string;
  country: string;
  countryCode: string;
  flag: string;
  city: string;
  address: string;
  baseCurrency: CurrencyCode;
  taxIdentifier: {
    type: string;
    number: string;
  };
  legalStatus: string;
  role: string;
  domains: string[];
  activeFacilities: string[];
  bankAccounts: StationBankAccount[];
  statutoryOfficers?: StatutoryOfficer[];
  interEntityRoute?: InterEntityRoute;
}

export interface CorporateCommunication {
  mobileBd: string;
  whatsappIntl: string;
  emails: string[];
  emailSystems: {
    zoho?: {
      provider: string;
      webmailUrl: string;
      accounts: {
        general: string;
        compliance: string;
        executive: string;
      };
      serverSettings: {
        imap: string;
        smtp: string;
        pop: string;
      };
    };
    hostinger?: {
      provider: string;
      webmailUrl: string;
      accounts: {
        general: string;
        executive: string;
      };
      serverSettings: {
        imap: string;
        smtp: string;
        pop: string;
      };
    };
    gmail: {
      provider: string;
      webmailUrl: string;
      accounts: {
        primary: string;
        backup: string;
      };
    };
  };
  meetings: {
    zoom: {
      platform: 'Zoom';
      account: string;
      launchUrl: string;
      directMeetingUrl: string;
    };
    googleMeet: {
      platform: 'Google Meet';
      account: string;
      launchUrl: string;
    };
    microsoftTeams: {
      platform: 'Microsoft Teams';
      account: string;
      chatUrl: string;
      launchUrl: string;
    };
    whatsapp: {
      platform: 'WhatsApp';
      phone: string;
      chatUrl: string;
      webUrl: string;
    };
  };
  socialLinks: {
    linkedin: {
      corporate: string;
      shop: string;
    };
    youtube: {
      corporate: string;
      shop: string;
    };
    facebook: {
      corporate: string;
      shop: string;
    };
  };
}

export type ProductSector = 'LEATHER' | 'JUTE' | 'TEXTILE' | 'CERAMICS' | 'POTTERY';

export interface SolarEnergyAttributes {
  systemCapacityKwp: number;
  customerCategory: 'FACTORY' | 'COMMERCIAL' | 'HOUSEHOLD';
  gridInterconnection: string;
  pvModuleType: string;
  inverterTopology: string;
  mountingStructure: string;
  netMeteringCompliance: string;
  greenRefinancingEligible: boolean;
  guaranteedPerformanceRatio: string;
  expectedMonthlyYieldKwh: string;
  amortizedLcoeBdt: number;
  [key: string]: any;
}

export interface LeatherAttributes {
  leatherType: string;
  tanningMethod: string;
  hideOrigin: string;
  thicknessMm?: string;
  hardwareFinish?: string;
  edgeFinish?: string;
  reachCompliant?: boolean;
  lwgCertification?: string;
  threadSpec?: string;
  [key: string]: any;
}

export interface JuteAttributes {
  fiberGrade?: string;
  construction: string;
  yarnCount?: string;
  weightGsm: number;
  lamination: string;
  bleachStatus?: string;
  dyeType?: string;
  biodegradabilityRate?: string;
  fumigationStandard?: string;
  ecoCertifications?: string[];
}

export interface TextileAttributes {
  composition: string;
  threadCount?: number;
  gsm?: number;
  weaveType?: string;
  dyeStandard?: string;
  shrinkageLimit?: string;
  finishType?: string;
}

export interface CeramicAttributes {
  clayBody: string;
  glazeType: string;
  firingTempCelsius: number;
  waterAbsorption?: string;
  foodContactSafety: string;
  thermalShockResistance?: string;
  dishwasherSafe?: boolean;
  microwaveSafe?: boolean;
}

export interface PotteryAttributes {
  clayType: string;
  firingTempCelsius: number;
  evaporativeCoolingRating?: string;
  finishStyle: string;
  frostResistance?: string;
  foodSafeUse?: string;
  ecoCertifications?: string[];
}

export type SectorAttributes = 
  | { sector: 'LEATHER'; data: LeatherAttributes }
  | { sector: 'JUTE'; data: JuteAttributes }
  | { sector: 'TEXTILE'; data: TextileAttributes }
  | { sector: 'CERAMICS'; data: CeramicAttributes }
  | { sector: 'POTTERY'; data: PotteryAttributes }
  | { sector: 'ENERGY'; data: SolarEnergyAttributes };

export interface ProductItem {
  id: string;
  sku: string;
  eanBarcode?: string; // GS1 GTIN-13 (053 Country Prefix for Bangladesh)
  styleCode?: string; // JCT, BLM, LT2, LT3, etc.
  prodtId?: number; // 1 to 74 from Product Road Map
  roadmapCode?: string; // e.g. LD-EDC-1, CT-DNT-49, PT-BNG-62
  subCategory?: string; // e.g. Wallets & Small Leather Goods, Tableware Suites
  packagingMode?: string; // Flat poly-sleeve, 1pc | Dustbag + E-com box | Stuffed, Dustbag + Box
  name: string;
  sector: ProductSector;
  category: string;
  hsCode: string;
  description: string;
  unit: string;
  dimensions: string;
  weightKg: number;
  tags: string[];
  targetMarkets: ('UK' | 'EU' | 'US' | 'AU')[];
  costing: {
    factoryCostBdt: number;
    factoryCostUsd: number;
    initialFactoryAskingCostBdt?: number;
    initialFactoryAskingCostUsd?: number;
    negotiatedSavingsUsd?: number;
    negotiatedSavingsBdt?: number;
    exportPackagingUsd?: number;
    inlandFreightPortUsd?: number;
    qualityInspectionReserveUsd?: number;
    complianceOverheadReserveUsd?: number;
    totalLandedCostUsd?: number;
    arielSourcingMarginPct: number;
    b2bFobPriceUsd: number;
    b2bCifPriceGbp?: number;
    b2bCifPriceEur?: number;
    b2bDdpPriceUsd?: number;
    d2cRetailPriceUsd: number;
    incentiveCategory?: string;
    incentiveRatePct?: number;
    sourceTaxRatePct?: number;
    netIncentivePct?: number;
    netIncentiveUsd?: number;
    totalEnterpriseMarginPct?: number;
  };
  volumePricingSlabs?: {
    slabName: string;
    moqRange: string;
    fobPriceUsd: number;
    marginPct: number;
  }[];
  sourcingVault?: {
    signedMouUrl?: string;
    signedMouName?: string;
    signedMouDate?: string;
    hasIncentiveWaiverClause?: boolean;
    factoryRatingGrade?: "A" | "B" | "C";
    factoryRatingScore?: number;
    factoryAuditReportUrl?: string;
    factoryAuditReportName?: string;
    studioPhotoZipUrl?: string;
    studioPhotoZipName?: string;
    highResPhotoCount?: number;
  };
  volumePricing?: {
    tier1: { qty: string; sellPriceUsd: number; targetBuyUsd: number };
    tier2: { qty: string; sellPriceUsd: number; targetBuyUsd: number };
    tier3: { qty: string; sellPriceUsd: number; targetBuyUsd: number };
    tier4: { qty: string; sellPriceUsd: number; targetBuyUsd: number };
  };
  attributes: SectorAttributes;
  complianceCertificates: string[];
  partnerFactory: {
    factoryId?: string;
    factoryCode?: string;
    factoryName: string;
    contactPerson?: string;
    contactPhone?: string;
    contactEmail?: string;
    location: string;
    leadTimeDays: number;
    moq: number;
    sampleTurnaroundDays?: number;
    sampleCostPolicy?: "PAID_UPFRONT_CREDITED_ON_BULK_PO" | "DEV_FEE_DEDUCTIBLE" | "TOOLING_BUYER";
    samplePriceUsd?: number;
    samplePackingUsd?: number;
    rating: number;
  };
  sampleStatus: 'PROTO_REQUESTED' | 'DEVELOPMENT_PASSED' | 'BUYER_APPROVED' | 'IN_BULK_PRODUCTION';
  images: string[];
  createdDate: string;
  standardTechPack?: StandardFactoryTechPack;
}

export interface CurrencyRate {
  code: CurrencyCode;
  symbol: string;
  name: string;
  rateToUsd: number;
  symbolPosition: 'before' | 'after';
}

export interface CrmLead {
  id: string;
  company: string;
  tier: string;
  market: 'UK' | 'EU' | 'USA' | 'AU' | string;
  country: string;
  channel: string;
  contact: string;
  role: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  focus: string;
  interest: string;
  priority: string;
  stage: string;
  value: number | null;
  nextAction: string;
  nextDate: string;
  lastContact: string;
  touches: number;
  owner: string;
  notes: string;
  source: string;
  createdAt: string;
  cur?: string;
  city?: string;
  contactability?: 'email' | 'phone' | 'both' | 'none';
  price?: number | null;
  priceNote?: string;
}

export interface CrmActivity {
  id: string;
  date: string;
  leadId: string;
  company?: string;
  type: string;
  outcome?: string;
  note: string;
  stage?: string;
  ts: string;
  user: string;
}

export interface CrmTask {
  id: string;
  leadId: string;
  leadCompany: string;
  market: string;
  action: string;
  dueDate: string;
  priority: string;
  completed: boolean;
  assignedTo: string;
  createdAt: string;
}

export interface CrmSettings {
  title: string;
  owner: string;
  markets: string[];
  tiers: string[];
  channels: string[];
  priorities: string[];
  interests: string[];
  owners: string[];
  actTypes: string[];
  outcomes: string[];
  stages: { name: string; prob: number }[];
  users: any[];
}

export interface ComplianceAudit {
  id: string;
  standardName: string; // BSCI, SEDEX SMETA, LWG, OEKO-TEX, GOTS, ISO 9001
  status: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'AUDIT_SCHEDULED';
  ratingGrade: string; // Grade A, Gold, Silver, Class 1
  auditBody: string; // SGS, TÜV Rheinland, Intertek, Bureau Veritas
  validUntil: string; // YYYY-MM-DD
  reportNumber: string;
}

export interface SupplierFactory {
  id: string;
  code: string; // FAC-SAV-01
  name: string;
  sectors: ProductSector[];
  cluster: string; // Savar, Gazipur, Narsingdi, Dhamrai
  factoryAddress: string;
  contactPerson: string;
  designation: string;
  phone: string;
  email: string;
  tradeLicenseNo: string;
  binNumber: string;
  tinNumber: string;
  epbRegistrationNo: string;
  tier: 'TIER_1_PREFERRED' | 'TIER_2_QUALIFIED' | 'TIER_3_PROBATIONARY';
  capacity: {
    monthlyCapacityUnits: number;
    allocatedUnits: number;
    activeLines: number;
    machineryList: string[];
  };
  scorecard: {
    onTimeDeliveryPct: number;
    aqlPassRatePct: number;
    ratingScore: number; // 1-5
    priceCompetitiveness: number; // 1-5
  };
  complianceAudits: ComplianceAudit[];
  leadTimeDays: number;
  minimumOrderQuantity: number;
  paymentTerms: string;
  crmStatus?: string;
  lastInteractionMemo?: string;
  sourcingDeedVerified?: boolean;
  clause3IncentiveWaiverSigned?: boolean;
  juteDirectorateLicenseNo?: string;
  savarCetpPlotNo?: string;
  bankDetails: {
    bankName: string;
    branch: string;
    routingNumber: string;
    accountNumber?: string;
    swiftCode?: string;
    adBranchCode?: string;
  };
  associatedSkus: string[];
  vendorType?: VendorClassification;
  website?: string;
  facebookUrl?: string;
  linkedInUrl?: string;
  vendorProfile?: VendorB2bProfile;
  enlistmentDocuments?: VendorEnlistmentDocument[];
}

export type VendorClassification = 
  | 'FULL_FLEDGED_FACTORY'  // Own Raw materials (Such as Tannery) & Make the production to produce finished goods
  | 'FACTORY'               // Manufacturer (Raw Material Source from Open Market) - Make the production to produce finished goods
  | 'FACTORY_CUM_SUPPLIER'  // In-House Handcrafted Production + Open Market Sourcing & Finished Goods Supply
  | 'SUPPLIER';             // Collect Finished goods & Supply

export type VendorEnlistmentDocType = 
  | 'TRADE_LICENSE'
  | 'CERTIFICATE_OF_INCORPORATION'
  | 'NID_CERTIFICATE'
  | 'BIN_CERTIFICATE'
  | 'BANK_SOLVENCY'
  | 'BANK_DETAIL'
  | 'CHEQUE_SCAN';

export interface VendorEnlistmentDocument {
  id: string;
  docType: VendorEnlistmentDocType;
  title: string;
  fileName: string;
  fileSize: string;
  uploadedAt: string;
  status: 'VERIFIED' | 'PENDING_REVIEW' | 'REJECTED';
  fileUrl?: string;
  mandatory: boolean;
  notes?: string;
  documentNumber?: string;
  validUntil?: string;
  issuingAuthority?: string;
}

export interface VendorB2bProfile {
  // 1. Company Basic Identity & Legal Profile
  vendorType?: VendorClassification;
  registeredCompanyName: string;
  tradeLicenseNo: string;
  ercNumber?: string;
  customsBin13Digit: string;
  tinNumber?: string;
  registeredOfficeAddress: string;
  factoryPlantAddress: string;
  managingDirectorName: string;
  yearOfEstablishment?: string;
  websiteUrl?: string;
  corporateEmail?: string;
  facebookUrl?: string;
  linkedInUrl?: string;
  primaryContact: {
    name: string;
    designation: string;
    email: string;
    mobile: string;
  };
  authorizedSignatory: {
    name: string;
    designation: string;
    email: string;
    mobile: string;
  };

  // 2. Core Production Categories & Capacity Segmentation
  selectedSectors: ProductSector[];
  factoryFloorAreaSqFt?: number;
  workforce: {
    management: number;
    skilledLabor: number;
    total: number;
  };
  capacities: {
    leather?: { rawFinishes: string; annualCapacitySqFt: number; leadTimeDays: number };
    jute?: { rawFibers: string; annualCapacityMetricTons: number; leadTimeDays: number };
    textile?: { beddingLinens: string; annualCapacityPcs: number; leadTimeDays: number };
    ceramics?: { tablewareArt: string; annualCapacityPcs: number; leadTimeDays: number };
  };
  leadTimes: {
    initialOrderDays: number;
    repeatOrderDays: number;
  };

  // 3. Logistics, Packaging & Shipping Data
  preferredIncoterms: ('FOB' | 'CIF' | 'CFR' | 'EXW')[];
  loadingPortLocations: string[];
  dailyDispatchCapacity: string;
  containerLoadingAbility: ('20ft FCL' | '40ft HQ' | 'LCL')[];

  // 4. Global Compliance, Audits & Regulatory Frameworks
  complianceFrameworks: {
    ukEu: {
      sedexSmeta: { certified: boolean; idExpiry?: string };
      bsci: { certified: boolean; idExpiry?: string };
      oekoTex: { certified: boolean; idExpiry?: string };
      gots: { certified: boolean; idExpiry?: string };
    };
    usa: {
      ctpat: { certified: boolean; status?: string };
      fdaLeaching: { certified: boolean; reportNo?: string };
      lwg: { certified: boolean; grade?: 'Gold' | 'Silver' | 'Bronze' | 'Audited' };
    };
    australia: {
      aqis: { compliant: boolean; regNo?: string };
      fumigation: { approved: boolean; facilityCode?: string };
    };
  };

  // 5. International Banking & Remittance Channels (AD Branch Only)
  banking: {
    beneficiaryBankName: string;
    branchName: string;
    adBranchCode: string;
    swiftCode: string;
    routingNumber: string;
    accountNumber: string;
    supportedCurrencies: ('USD' | 'EUR' | 'GBP' | 'AUD' | 'BDT')[];
    paymentMethodsAccepted: ('Confirmed L/C at sight' | 'TT (Advance/Deferred)')[];
    exportFootprintPct: {
      usa: number;
      uk: number;
      eu: number;
      aus: number;
    };
  };

  // 6. Vendor Solemn Declaration & Authorized Sign-off
  declaration: {
    signatoryFullName: string;
    designation: string;
    date: string;
    placeOfSigning: string;
    isSigned: boolean;
  };

  // 7. Mandatory Documents Checklist
  documents: VendorEnlistmentDocument[];
}

// -------------------------------------------------------------
// Phase 3: R&D, Tech Packs & Sample Development Orders (SDO)
// -------------------------------------------------------------

export type SampleStage = 
  | 'PROTO'        // 1st Prototype / Fit & Feasibility
  | 'FIT'          // Styling & Measurement Adjustment
  | 'SIZE_SET'     // Range / Grading Spec validation
  | 'PP'           // Pre-Production (PP) Approval - Gate before bulk cutting/kiln
  | 'TOP';         // Top of Production (TOP) - Pulled from initial mass run

export type SampleStatus = 
  | 'DRAFT'
  | 'TECH_PACK_SENT'
  | 'IN_FABRICATION'
  | 'INTERNAL_QA_PASSED'
  | 'DISPATCHED'
  | 'DELIVERED_TO_BUYER'
  | 'APPROVED'
  | 'APPROVED_WITH_COMMENTS'
  | 'REVISION_REQUIRED'
  | 'REJECTED';

export type CourierProvider = 'DHL Express' | 'FedEx Priority' | 'Aramex' | 'UPS Worldwide';

export interface TechPackSpec {
  dimensions: string;
  tolerances: string;
  primaryMaterial: string;
  materialDetails: string;
  liningOrFinish: string;
  hardwareOrGlaze: string;
  trimsAndPackaging: string;
  careInstructions: string;
  artworkOrDxfUrl?: string;
  barcodeEan?: string;
  colorwayPantone: string;
  weightTargetGrams: number;
}

export interface SampleCourierTracking {
  courier: CourierProvider;
  awbNumber: string;
  dispatchDate: string;
  estimatedDeliveryDate: string;
  actualDeliveryDate?: string;
  originAirport: string; // e.g. DAC (Hazrat Shahjalal Intl, Dhaka)
  destinationAirport: string; // e.g. LHR (London Heathrow), JFK (New York), AMS (Amsterdam), SYD (Sydney)
  currentLocation: string;
  transitStatus: 'LABEL_CREATED' | 'COLLECTED_DHAKA' | 'DEPARTED_DAC' | 'CUSTOMS_CLEARANCE' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  costUsd: number;
  trackingUrl: string;
}

export interface SampleCosting {
  developmentCostBdt: number;
  developmentCostUsd: number;
  courierCostUsd: number;
  totalCostUsd: number;
  billingParty: 'BUYER_INVOICED' | 'FACTORY_ABSORBED' | 'ARIEL_MARKETING_INVESTMENT';
  paymentStatus: 'PAID' | 'PENDING' | 'WAIVED';
}

export interface BuyerFeedback {
  id: string;
  date: string;
  reviewedBy: string;
  verdict: 'APPROVED' | 'APPROVED_WITH_COMMENTS' | 'REVISE_SAMPLE' | 'REJECTED';
  aestheticScore: number; // 1-10
  workmanshipScore: number; // 1-10
  dimensionalAccuracyScore: number; // 1-10
  comments: string;
  requiredChanges?: string[];
}

export type SamplingTier = 
  | 'TIER_A_SHOWROOM'    // Ready Catalog Showroom Samples (Off-the-Shelf)
  | 'TIER_B_CUSTOM_OEM'    // Custom OEM Prototypes & Pre-Production (Tech-Pack Driven)
  | 'TIER_C_SPECIMEN_KIT'; // Corporate Specimen Kits ($50 Flat Fee / Prospecting)

export interface SamplePricingMatrixItem {
  categoryCode: string; // e.g. JD-EDC-16, LD-BLM-16
  division: 'The Golden Fiber Edit' | 'The Leather Compendium' | 'The Ceramic Index' | 'Thread & Weave' | 'Earth & Form';
  skuDescription: string;
  developmentSampleFeeUsd: number;
  toolingCostText: string;
  toolingCostUsd: number;
  developmentLeadTime: string;
  qualifyingBulkMoq: number;
  techPackRef?: string;
}

export interface SampleReimbursementTerms {
  qualifyingBulkMoq: number;
  minimumPoValueUsd: number;
  invoiceDeductionTarget: 'FINAL_50_BALANCE_BL';
  status: 'PENDING_QUALIFYING_PO' | 'CREDIT_APPROVED' | 'CREDITED_ON_BL' | 'EXPIRED';
  creditAmountUsd: number;
  validityDays: number; // 90 Calendar Days
  dispatchDate: string;
}

export interface SampleQaDossier {
  dossierNumber: string;
  inspectionDate: string;
  inspectorName: string;
  chemicalSafety: {
    chromiumViPpm: string; // '< 0.5 mg/kg (Limit < 3.0 mg/kg)'
    dmfuPpm: string; // '< 0.05 mg/kg (Limit < 0.1 mg/kg)'
    azoColorants: string; // 'Non-detectable'
    reachAnnexXviiCompliant: boolean;
  };
  mechanicalTesting: {
    dropTest15kg: string; // 'Passed (3 drops from 1.2m)'
    handlePullStrengthKg: number; // 42.5 kg (Pass >= 25 kg)
    seamFatigueRating: string; // 'Grade 5 (Zero seam slippage)'
    hardwareSaltSprayHours: number; // 48 Hours
  };
}

export interface SampleDevelopmentOrder {
  id: string; // SDO-2026-LTH-001
  sdoNumber: string;
  sector: ProductSector;
  styleName: string;
  styleCode: string;
  samplingTier?: SamplingTier;
  sopReference?: string; // 'SOP-B2B-SMP-2026-V1'
  associatedProductId?: string;
  buyerCompany: string; // From CRM
  buyerContact: string;
  targetMarket: 'UK' | 'EU' | 'US' | 'AU';
  factoryId: string;
  factoryName: string;
  stage: SampleStage;
  roundNumber: number; // 1 = 1st round, 2 = 2nd round revision, etc.
  status: SampleStatus;
  requestDate: string;
  targetDeliveryDate: string;
  actualApprovalDate?: string;
  techPack: TechPackSpec;
  courier?: SampleCourierTracking;
  costing: SampleCosting;
  reimbursementTerms?: SampleReimbursementTerms;
  qaDossier?: SampleQaDossier;
  waybillLabelling?: string;
  feedbacks: BuyerFeedback[];
  tags: string[];
  standardTechPack?: StandardFactoryTechPack;
}

// -------------------------------------------------------------
// Phase 5: Two-Way Order Management System (OMS)
// -------------------------------------------------------------

export type OrderStatus = 
  | 'DRAFT'
  | 'CONFIRMED'
  | 'IN_PRODUCTION'
  | 'QUALITY_INSPECTION'
  | 'READY_TO_SHIP'
  | 'SHIPPED_CHITTAGONG'
  | 'FULFILLED'
  | 'CANCELLED';

export type FactoryPoStatus = 
  | 'ISSUED'
  | 'ACCEPTED'
  | 'RAW_MATERIAL_STAGED'
  | 'CUTTING'
  | 'IN_LINE_SEWING'
  | 'QC_PASSED'
  | 'PACKED_EX_FACTORY';

export interface OrderLineItem {
  id: string;
  productId?: string;
  sku: string;
  styleName: string;
  sector: ProductSector;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  factoryUnitCost: number;
  factoryTotalCost: number;
}

export interface TimeAndActionMilestone {
  id: string;
  name: string;
  code: string;
  plannedDate: string;
  actualDate?: string;
  status: 'COMPLETED' | 'ON_TRACK' | 'AT_RISK' | 'DELAYED' | 'PENDING';
  responsibleParty: string;
  notes?: string;
}

export interface AqlInspectionReport {
  id: string;
  inspectionType: 'INLINE' | 'MIDLINE' | 'FINAL_FRI';
  inspectionDate: string;
  inspectorName: string;
  inspectionLevel: string; // e.g. 'Level II (ISO 2859-1)'
  sampleSizeUnits: number;
  aqlStandard: {
    criticalMaxAllowed: number;
    majorMaxAllowed: number;
    minorMaxAllowed: number;
  };
  defectsFound: {
    critical: number;
    major: number;
    minor: number;
  };
  defectLog: {
    description: string;
    category: 'Critical' | 'Major' | 'Minor';
    count: number;
  }[];
  overallVerdict: 'PASS_CERTIFICATE_ISSUED' | 'PENDING_REWORK' | 'FAILED_REJECTED';
  certificateNumber?: string;
  digitalSealUrl?: string;
}

export type ChemicalTestType =
  | 'REACH_CHROMIUM_VI'
  | 'REACH_AZO_DYES'
  | 'REACH_HEAVY_METALS'
  | 'DENIM_CROCKING_ISO105'
  | 'JUTE_MOISTURE_CLEANLINESS'
  | 'DMF_ANTI_MOULD'
  | 'FORMALDEHYDE_SCREEN';

export type LabTestVerdict = 'PASSED_CERTIFIED' | 'WARNING_BORDERLINE' | 'FAILED_REJECTED';

export interface ChemicalComplianceTest {
  id: string;
  testReportNumber: string; // e.g. TUV-DHK-2026-CH-0982
  batchLotNumber: string; // e.g. BATCH-SAV-LWG-092
  sku: string;
  productName: string;
  sector: ProductSector;
  testType: ChemicalTestType;
  testStandard: string; // e.g. ISO 17075-1:2017, ISO 105-X12:2016, EN ISO 17234-1
  accreditedLaboratory: 'TÜV SÜD Bangladesh' | 'SGS Bangladesh' | 'Intertek Bangladesh' | 'Bureau Veritas Dhaka';
  sampleCollectionDate: string;
  reportIssueDate: string;
  validUntilDate: string;
  measuredValue: string; // e.g. "< 0.5 mg/kg", "Dry 4.5 / Wet 3.8", "ND (< 5 mg/kg)"
  regulatoryThreshold: string; // e.g. "< 3.0 mg/kg (REACH Annex XVII)", "Dry ≥ 4.0 / Wet ≥ 3.5"
  verdict: LabTestVerdict;
  tanneryOrMillName: string; // e.g. Savar Tannery Estate (CETP Unit 4) / Bengal Denim Mills Narayanganj
  lwgRating?: 'LWG_GOLD' | 'LWG_SILVER' | 'LWG_BRONZE' | 'AUDITED';
  leadChemist: string;
  digitalCertificateHash: string;
  notes: string;
}

export interface FactoryMilestone {
  id: string;
  stage: 'RAW_MATERIAL' | 'FABRICATION' | 'MID_LINE_QA' | 'FINAL_AQL' | 'PACKING_STUFFING' | 'PORT_HANDOVER';
  label: string;
  plannedDate: string;
  actualDate?: string;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING' | 'DELAYED';
  signOffParty: string;
  completionPercentage: number;
}

export interface FactoryPurchaseOrder {
  id: string;
  poNumber: string; // PO-2026-FAC-001
  factoryId: string;
  factoryName: string;
  currency: 'BDT' | 'USD';
  status: FactoryPoStatus;
  issueDate: string;
  targetExFactoryDate: string;
  totalQuantity: number;
  totalCostBdt: number;
  totalCostUsd: number;
  paymentTerms: string;
  backToBackLcNumber?: string;
  items: OrderLineItem[];
  factoryMilestones?: FactoryMilestone[];
  factoryPaymentTermsBreakdown?: {
    termsName: string; // '30% Advance | 50% FRI Pass | 20% Delivery NOC'
    advance30CostUsd: number;
    advance30Paid: boolean;
    fri50CostUsd: number;
    fri50Settled: boolean;
    noc20CostUsd: number;
    noc20Released: boolean;
  };
}

export interface SampleFeeVoucherCredit {
  voucherCode: string; // e.g. 'SFV-2026-UK-154'
  sampleOrderRef: string; // e.g. 'SDO-2026-001'
  productDescription: string;
  originalFeeUsd: number;
  creditedAmountUsd: number;
  deductionMilestone: 'CLEAN_BL_50'; // Credited against final 50% Clean B/L balance
  qualifyingMoqMet: boolean;
  qualifyingThresholdText: string;
  appliedDate: string;
  verifiedBy: string;
}

export interface NocPaymentTermsBreakdown {
  termsName: string; // '30/50/20 NOC'
  advance30PercentUsd: number;
  advance30PercentPaid: boolean;
  cleanBl50PercentGrossUsd: number;
  sampleFeeVoucherCreditUsd: number;
  cleanBl50PercentNetUsd: number;
  cleanBl50PercentSettled: boolean;
  deliveryNoc20PercentUsd: number;
  deliveryNoc20PercentReleased: boolean;
  nocStatus: 'ADVANCE_PENDING' | 'ADVANCE_RECEIVED' | 'FRI_BL_SETTLED' | 'NOC_RELEASED_FINAL';
  notes?: string;
}

export interface OrderFulfillmentRouting {
  assignedHub: HubLocation | 'WH-US' | 'WH-BD';
  hubName: string;
  shippingCountry: string;
  deliveryCarrier: string;
  dispatchStatus: 'PENDING_ROUTING' | 'PICK_SLIP_READY' | 'DISPATCHED_TO_3PL' | 'DELIVERED';
  trackingNumber?: string;
  taxRegime: 'UK_VAT_20' | 'EU_OSS_19' | 'US_NEXUS' | 'EXPORT_EXEMPT';
  preferentialTariffRatePct: number;
}

export interface BuyerSalesOrder {
  id: string;
  soNumber: string; // SO-2026-UK-001
  buyerCompany: string; // Linked to CRM
  buyerBrandCode?: string;
  buyerContact: string;
  targetMarket: 'UK' | 'EU' | 'US' | 'AU';
  operatingEntity: EntityCode;
  currency: CurrencyCode;
  incoterm: string; // e.g. FOB Chittagong, CIF London Gateway, DDP Los Angeles
  status: OrderStatus;
  orderDate: string;
  targetExFactoryDate: string;
  targetPortCutOffDate: string;
  targetDeliveryDate: string;
  paymentTerms: string;
  masterLcNumber?: string;
  items: OrderLineItem[];
  totalQuantity: number;
  totalAmountBuyerCurrency: number;
  totalAmountUsd: number;
  linkedPo: FactoryPurchaseOrder;
  marginProtection: {
    buyerRevenueUsd: number;
    factoryCostUsd: number;
    freightAllowanceUsd: number;
    complianceBufferUsd: number;
    netMarginUsd: number;
    marginPercentage: number;
    status: 'LOCKED_HEALTHY' | 'MARGIN_WARNING' | 'UNACCEPTABLE';
  };
  timeAndAction: TimeAndActionMilestone[];
  inspections: AqlInspectionReport[];
  fulfillmentRouting?: OrderFulfillmentRouting;
  sampleFeeVoucher?: SampleFeeVoucherCredit;
  nocPaymentTerms?: NocPaymentTermsBreakdown;
}

// -------------------------------------------------------------
// Department 3: Commercial Sales Quotations & Proforma Invoices (PI)
// -------------------------------------------------------------

export interface ProformaInvoiceLineItem {
  id: string;
  productId?: string;
  sku: string;
  styleName: string;
  description?: string;
  hsCode: string;
  sector: ProductSector;
  quantity: number;
  unit: string; // 'pcs', 'sets', 'pairs'
  unitPrice: number; // in quoted currency
  totalPrice: number; // quantity * unitPrice
  factoryAskingCostBdt?: number;
}

export interface CommercialProformaInvoice {
  id: string;
  piNumber: string; // e.g. PI-2026-AMC-HAR-01
  soNumberRef?: string;
  buyerCompany: string;
  buyerBrandCode?: string;
  buyerContactPerson: string;
  buyerEmail?: string;
  buyerAddress?: string;
  buyerVatEoriNumber?: string;
  targetMarket: 'UK' | 'US' | 'EU' | 'AU' | 'BD';
  operatingEntity: EntityCode;
  
  // Multi-Currency & Live Rates
  currency: 'USD' | 'EUR' | 'GBP' | 'AUD' | 'BDT';
  exchangeRateToUsd: number; // rate snapshot at issuance
  
  // Date & Validity
  issueDate: string; // YYYY-MM-DD
  validUntil: string; // YYYY-MM-DD (typically 30-45 days)
  estimatedShipmentDate: string; // YYYY-MM-DD
  productionLeadTimeWeeks: number; // e.g. 6-8 weeks

  // Logistics & Trade Ports
  incoterm: 'FOB' | 'FCA' | 'CIF' | 'CFR' | 'EXW';
  portOfLoading: string; // 'Chittagong Sea Port, Bangladesh (BDCGP)' or 'Hazrat Shahjalal Int Airport, Dhaka (DAC)'
  portOfDischarge: string; // e.g. 'Felixstowe, UK' or 'Long Beach, USA'

  // Line Items
  items: ProformaInvoiceLineItem[];
  subtotalAmount: number;

  // Sample Fee Deduction / Credit (SOP-B2B-SMP-2026-V1)
  sampleAdjustmentApplied: boolean;
  sampleAdjustmentFeeUsd?: number;
  sampleAdjustmentFeeQuoteCurrency?: number;
  sampleAdjustmentReference?: string; // e.g. 'SDO-2026-SMP-HAR-01'
  sampleAdjustmentNotes?: string; // '100% credited against qualifying Bulk PO meeting MOQ'
  
  // Additions (Freight/Insurance if CIF/CFR)
  freightInsuranceCharges?: number;
  
  // Net Totals
  netPayableAmount: number;
  netPayableAmountUsd: number;
  totalQuantity: number;

  // Payment Terms & Conditions
  paymentTerms: string; // '50% Advance Wire Deposit, 50% Against Clean B/L Copy' or '100% Irrevocable At-Sight L/C'
  specialTerms: string[];
  
  // Authorized Beneficiary Banking (AD Branch Bangladesh)
  beneficiaryBank: {
    bankName: string;
    branchName: string;
    swiftCode: string;
    routingNumber: string;
    adBranchCode: string;
    accountName: string;
    accountNumber: string;
    bankAddress: string;
  };

  // Status & Governance
  status: 'DRAFT' | 'ISSUED' | 'UNDER_REVIEW' | 'ACCEPTED_CONFIRMED' | 'LC_PENDING' | 'CONVERTED_TO_SO' | 'CANCELLED';
  convertedSoId?: string;
  internalNotes?: string;
}

// -------------------------------------------------------------
// Phase 6: Multi-Leg Logistics, Dual 3PL Hubs & Export Docs
// -------------------------------------------------------------

export type HubLocation = 'WH-UK' | 'WH-DE';

export type ContainerType = '20FT' | '40FT' | '40HC' | 'LCL';

export type ShipmentStatus =
  | 'BOOKING_CONFIRMED'
  | 'CUSTOMS_CLEARED_CTG'
  | 'ON_VESSEL_TRANSIT'
  | 'PORT_DISCHARGE'
  | 'CUSTOMS_CLEARED_DEST'
  | 'INBOUND_AT_3PL';

export interface ConsignmentItem {
  id: string;
  sku: string;
  styleCode: string;
  eanBarcode: string;
  productName: string;
  sector: ProductSector;
  hsCode: string;
  cartons: number;
  unitsPerCarton: number;
  totalUnits: number;
  grossWeightKg: number;
  netWeightKg: number;
  cbm: number;
  packagingMode: string;
  unitPriceUsd: number;
  totalPriceUsd: number;
  // Hybrid Inventory Allocation
  fbaTransferUnits: number;
  fbmInventoryUnits: number;
  b2bWholesaleUnits: number;
}

export interface LogisticsConsignment {
  id: string;
  consignmentNumber: string; // EXP-2026-CTG-UK-01
  linkedSoNumbers: string[];
  destinationHub: HubLocation;
  hubName: string; // e.g. WH-UK (Northampton) or WH-DE (Hamburg/Ruhr)
  hubAddress: string;
  originPort: string; // Chattogram Port (CTG), Bangladesh
  destinationPort: string; // Felixstowe (UK) or Hamburg (Germany)
  carrierVessel: string; // e.g. MSC MAYA / Voyage 2603W
  billOfLadingNo: string;
  containerNumber: string;
  sealNumber: string;
  containerType: ContainerType;
  status: ShipmentStatus;
  etdCtg: string;
  etaDestination: string;
  actualDeliveryDate?: string;
  // Maritime & Quarantine Integrity
  desiccantProtocol: {
    containerPolesCount: number; // Calcium chloride poles
    cavityPacketsCount: number; // 5-10g silica packets
    verified: boolean;
  };
  phytosanitaryClearance: {
    required: boolean;
    daeCertificateNo?: string;
    fumigationTreatment: string;
    status: 'CERTIFIED' | 'PENDING' | 'EXEMPT';
  };
  // Customs & Preferential Tariffs
  customsDutyRatePct: number; // 0% under EBA (EU) or DCTS (UK)
  rexStatementOfOrigin: string;
  bangladeshBankFormExp: string; // Form EXP under BB FE Circular 48/31
  authorizedDealerBank: string; // Authorized Dealer in Dhaka
  // Financial & Freight Costing
  oceanFreightUsd: number;
  customsClearanceFee: number;
  portHandlingCfsFee: number;
  inbound3plReceivingFee: number;
  currency: 'USD' | 'GBP' | 'EUR';
  items: ConsignmentItem[];
  totalCartons: number;
  totalUnits: number;
  totalGrossWeightKg: number;
  totalCbm: number;
  totalFobValueUsd: number;
}

// -------------------------------------------------------------
// Governance & SOP-SEC-2026-V1 Cyber Security Interfaces
// -------------------------------------------------------------

export interface SecurityIncident {
  id: string;
  title: string;
  category: 'ATO_ATTEMPT' | 'AD_ACCOUNT_HIJACK' | 'CREDENTIAL_LEAK' | 'PHISHING_ALERT' | 'BEC_WIRE_ALTERATION';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  status: 'ISOLATED_5MIN' | 'COMMAND_NOTIFIED_15MIN' | 'CONTAINED_60MIN' | 'RESOLVED';
  detectedAt: string;
  targetPlatform: string;
  isolationActionTaken: string;
  escalationLead: string;
}

export interface SecurityBudgetLine {
  id: string;
  component: string;
  provider: string;
  annualCostGbp: number;
  annualCostBdt: number;
  strategicPurpose: string;
  status: 'ACTIVE' | 'PLANNED';
}

// -------------------------------------------------------------
// Phase 8: Global Finance, P&L & Dual-Track Economics
// (From Craft to Cash Flow: Master Launch Blueprint)
// -------------------------------------------------------------

export interface FinancialLineItem {
  name: string;
  amountUsd: number;
  pctNetTurnover?: number;
  pctGrossSales?: number;
  operationalLogic: string;
  isSubtotal?: boolean;
  isNegative?: boolean;
}

export interface DualTrackPnlStatement {
  fiscalYear: string;
  totalVolumeUnits: number;
  b2cUnits: number;
  b2bUnits: number;
  grossCommercialTurnoverUsd: number;
  netCommercialRevenueUsd: number;
  grossProfitUsd: number;
  ebitdaUsd: number;
  ebitdaMarginPct: number;
  taxProvisionUsd: number;
  retainedNetProfitUsd: number;
  blendedNetMarginPct: number;
  b2cLines: FinancialLineItem[];
  b2bLines: FinancialLineItem[];
}

export interface B2cUnitEconomics {
  skuTier: string;
  blendedRrpUsd: number;
  factoryFobDhakaUsd: number;
  landedSeaCostCifUsd: number;
  pickPackPlatformFeeUsd: number;
  paidAdCacTargetUsd: number;
  netUnitContributionUsd: number;
  contributionMarginPct: number;
  sharePct: number;
  targetUnits: number;
  channels: string;
  optimizationNote: string;
}

export interface B2bUnitEconomics {
  category: string;
  targetUnits: number;
  wholesalePriceUsd: number;
  bangladeshProductionCogsUsd: number;
  oceanFreightDrayageUsd: number;
  brandingScreenPrintUsd: number;
  grossUnitProfitUsd: number;
  grossMarginPct: number;
  targetClientSegment: string;
  buyerPersona: string;
  moqUnits: string;
}

export interface WorkingCapitalRunwayItem {
  category: string;
  amountUsd: number;
  amountGbp: number;
  purpose: string;
  timing: string;
}

export interface QuarterlyBatchPlan {
  batchNumber: number;
  name: string;
  months: string;
  totalUnits: number;
  bloomUnits: number;
  midLevelUnits: number;
  commuterUnits: number;
  economyUnits: number;
  fundingMechanism: string;
  logisticsAllocation: string;
  reorderTriggerDay: number;
  leadTimeDays: string;
  status: 'COMPLETED' | 'IN_PRODUCTION' | 'SCHEDULED';
}

// -------------------------------------------------------------
// Phase 7: Multi-Location Global Inventory & Fulfillment
// -------------------------------------------------------------

export type WarehouseType = 
  | 'CENTRAL_TRANSIT' 
  | 'PORT_BUFFER'
  | 'ON_WATER_VESSEL' 
  | 'REGIONAL_3PL' 
  | 'AMAZON_FBA' 
  | 'RETAIL_SHOWROOM';

export type InventoryHealthStatus = 
  | 'OPTIMAL' 
  | 'LOW_STOCK' 
  | 'CRITICAL_REORDER' 
  | 'OVERSTOCKED' 
  | 'IN_TRANSIT';

export interface WarehouseLocation {
  id: string;
  code: string;
  name: string;
  type: WarehouseType;
  country: string;
  countryCode: string;
  city: string;
  flag: string;
  capacityCbm: number;
  currentUtilizationPct: number;
  operator: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  climateControlled: boolean;
  activeShipmentsInbound: number;
}

export interface StockAllocation {
  amazonFbaQty: number;
  shopifyD2cQty: number;
  b2bWholesaleReservedQty: number;
  showroomDisplayQty: number;
}

export interface BatchLotProvenance {
  batchNumber: string;
  productionDate: string;
  factoryCode: string;
  factoryName: string;
  cluster: string;
  rawMaterialLot: string; // e.g. Tannery Lot LWG-092, Nilphamari Jute Lot J-412
  qcInspectionCertificate: string; // e.g. QC-PASS-AMC-8921
  inspectorName: string;
  complianceRating: string; // e.g. LWG Gold, BSCI Grade A, GOTS Organic
}

export interface InventoryItem {
  id: string;
  sku: string;
  productName: string;
  sector: ProductSector;
  category: string;
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  onHandQty: number;
  reservedQty: number;
  availableQty: number; // onHand - reserved
  inTransitQty: number; // en route via ship/air
  safetyStockMin: number;
  reorderPoint: number;
  unitCostUsd: number;
  totalValuationUsd: number;
  dailyRunRate: number; // pieces sold per day
  daysOfInventoryRemaining: number; // availableQty / dailyRunRate
  healthStatus: InventoryHealthStatus;
  allocations: StockAllocation;
  provenance: BatchLotProvenance;
  lastPhysicalAuditDate: string;
}

export interface StockTransferOrder {
  id: string;
  transferOrderNumber: string;
  sku: string;
  productName: string;
  sourceWarehouseCode: string;
  destinationWarehouseCode: string;
  unitsToTransfer: number;
  channelDestination: 'AMAZON_FBA' | 'SHOPIFY_D2C' | 'B2B_WHOLESALE' | 'SHOWROOM';
  modeOfTransport: 'OCEAN_FREIGHT' | 'AIR_CARGO' | 'DOMESTIC_DRAYAGE';
  carrier: string;
  trackingOrContainerNumber: string;
  departureDate: string;
  estimatedArrivalDate: string;
  status: 'PENDING' | 'IN_TRANSIT' | 'ARRIVED_3PL' | 'FULFILLED';
  notes: string;
}

// -------------------------------------------------------------
// Milestone 6: Two-Tier B2B Sample Dispatch Protocol (Handbook Part 7)
// -------------------------------------------------------------

export type SampleDispatchTierType = 'TIER_1_3PL_BUFFER' | 'TIER_2_DHAKA_OEM';

export interface SampleStockBufferItem {
  id: string;
  sku: string;
  name: string;
  sector: ProductSector;
  warehouseHub: 'WH-UK' | 'WH-DE';
  hubLocation: string; // e.g. 'Davies Turner, Dartford DA2' or 'Dachser SE, Hamburg DE-21107'
  availableUnits: number;
  reservedUnits: number;
  allocatedUnits: number;
  reorderThreshold: number;
  domesticCarrier: 'Royal Mail Tracked 24' | 'Royal Mail Tracked 48' | 'DHL Paket National';
  typicalLeadTimeHours: number; // 24 or 48
}

export interface SampleDispatchOrder {
  id: string;
  dispatchNumber: string; // e.g. SMP-DSP-2026-001
  dispatchTier: SampleDispatchTierType;
  sdoId?: string;
  buyerCompany: string;
  buyerContact: string;
  buyerEmail?: string;
  buyerAddress: string;
  buyerCountry: 'UK' | 'Germany' | 'France' | 'Netherlands' | 'USA' | 'Australia' | 'Other';
  hubOrOrigin: 'WH-UK' | 'WH-DE' | 'DHAKA_RND_LAB';
  courier: 'Royal Mail Tracked 24' | 'Royal Mail Tracked 48' | 'DHL Paket National' | 'DHL Express Worldwide' | 'FedEx International Priority';
  awbTrackingNumber: string;
  trackingUrl: string;
  dispatchDate: string;
  estimatedDeliveryDate: string;
  transitStatus: 'QUEUED' | 'LABEL_GENERATED' | 'DISPATCHED' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  sampleItems: {
    sku: string;
    styleName: string;
    sector: ProductSector;
    quantity: number;
    declaredValueUsd: number;
    notes?: string;
  }[];
  customsDeclaration?: {
    statement: string; // "Mutilated Samples — Not for Resale"
    incoterm: 'DDP' | 'DAP';
    eoriNumber: string; // 'GB382910482000' or 'DE847291038472'
    hsCode: string; // '4202.21.00' or '6305.10.10'
    customsValueUsd: number; // Nominal (< $20 to avoid duty hold)
    invoiceNumber: string;
  };
  totalCostUsd: number;
  costBearer: 'ARIEL_MARKETING_BUFFER' | 'BUYER_PAID' | 'REIMBURSABLE_ON_BULK_PO';
  notes?: string;
}

// -------------------------------------------------------------
// Milestone 7: Channel Contribution & Per-Unit Profitability Simulator (Handbook Part 5)
// -------------------------------------------------------------

export interface ChannelContributionSimulation {
  channelName: 'AMAZON_FBM' | 'ETSY' | 'SHOPIFY_DTC' | 'B2B_WHOLESALE';
  label: string;
  grossSellingPrice: number;
  vatRatePercent: number; // e.g. 19% or 20%
  vatDeduction: number;
  netRevenue: number;
  landedFobCost: number; // FOB Dhaka + Ocean freight share
  fulfillment3PlCost: number; // Pick & pack + packing materials + domestic courier
  platformFeePercent: number;
  platformFeeAmount: number;
  paymentGatewayFeePercent: number;
  paymentGatewayFixedFee: number;
  paymentGatewayFeeAmount: number;
  listingFeeAmount: number;
  marketingCacPerUnit: number;
  totalChannelCosts: number;
  netContributionMargin: number;
  contributionMarginPercent: number;
}

// -------------------------------------------------------------
// Milestone 8: 3PL Daily Dispatch Manifest & Tracking Feedback Loop (Handbook Part 8)
// -------------------------------------------------------------

export interface DispatchManifestItem {
  orderId: string;
  orderNumber: string;
  channel: 'SHOPIFY' | 'AMAZON_FBM' | 'ETSY' | 'B2B_WHOLESALE' | 'SAMPLE_DISPATCH';
  recipientName: string;
  recipientAddress: string;
  countryCode: string;
  sku: string;
  productName: string;
  quantity: number;
  carrier: 'Royal Mail Tracked 48' | 'Royal Mail Tracked 24' | 'DHL Paket National' | 'Palletways' | 'Dachser Logistics';
  serviceCode: string;
  declaredWeightKg: number;
  packagingType: 'POLY_MAILER' | 'CUSTOM_TOTE_BOX' | 'DOUBLE_WALL_CARTON' | 'WOODEN_PALLET';
  status: 'PENDING_PICK' | 'PICKED' | 'PACKED' | 'DISPATCHED' | 'DELIVERED';
  trackingNumber?: string;
}

export interface Daily3PlDispatchManifest {
  id: string;
  manifestReference: string; // e.g. 'MNF-DT-UK-20261018-01'
  hubCode: 'WH-UK' | 'WH-DE';
  hubName: string; // e.g. 'Davies Turner - Dartford, UK'
  carrierPartner: 'Davies Turner Logistics Ltd' | 'Dachser European Logistics SE';
  manifestDate: string;
  cutoffTime: string; // '16:00 BST' or '17:00 CEST'
  totalOrders: number;
  totalParcels: number;
  totalWeightKg: number;
  exportStatus: 'DRAFT' | 'TRANSMITTED_EDI' | 'DOWNLOADED_CSV' | 'CONFIRMED_BY_HUB';
  ediTransmissionId?: string;
  items: DispatchManifestItem[];
}

// -------------------------------------------------------------
// Milestone 7: High-Performance Asynchronous Email Pipeline Types
// -------------------------------------------------------------

export type EmailQueueStatus = 'queued' | 'processing' | 'sent' | 'delivered' | 'bounced' | 'failed';

export type EmailTemplateType = 
  | 'INVOICE' 
  | 'SAMPLE_DISPATCH' 
  | 'ORDER_CONFIRMATION' 
  | 'FACTORY_PO' 
  | 'SYSTEM_ALERT' 
  | 'B2B_PITCH'
  | 'CUSTOM';

export type EmailProviderType = 'RESEND' | 'POSTMARK' | 'ZOHO' | 'HOSTINGER' | 'GMAIL' | 'SIMULATED';

export interface EmailQueueItem {
  id: string;
  createdAt: string;
  updatedAt: string;
  recipient: string;
  recipientName?: string;
  templateId: EmailTemplateType;
  subject: string;
  payload: Record<string, any>;
  status: EmailQueueStatus;
  externalMessageId?: string;
  deliveryErrorDetails?: string;
  attempts: number;
  provider?: EmailProviderType;
}

export interface EmailAuditLedgerItem {
  id: string;
  queueId?: string;
  externalMessageId?: string;
  eventType: 'queued' | 'sent' | 'delivery' | 'bounce' | 'open' | 'click' | 'spam';
  recipient: string;
  rawPayload?: Record<string, any>;
  createdAt: string;
}


