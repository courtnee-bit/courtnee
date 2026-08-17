import type { Client, DriveDocument, Milestone, Property } from '../types'
import { addDays, nowISO, todayISO } from '../lib/dates'

const T = todayISO()
const d = (offset: number) => addDays(T, offset)
const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

export const properties: Property[] = [
  { id: 'prop_camellia', address: '1420 Camellia Ridge Drive', city: 'Pasadena', state: 'CA', zip: '91106', propertyType: 'Single Family', listPrice: 1875000, mlsNumber: 'PA24-11482', beds: 4, baths: 3, sqft: 3120 },
  { id: 'prop_harborview', address: '88 Harborview Lane', city: 'Long Beach', state: 'CA', zip: '90803', propertyType: 'Condo', listPrice: 985000, mlsNumber: 'LB24-20977', beds: 2, baths: 2, sqft: 1480 },
  { id: 'prop_alder', address: '2705 Alder Bluff Road', city: 'La Cañada', state: 'CA', zip: '91011', propertyType: 'Single Family', listPrice: 2450000, mlsNumber: null, beds: 5, baths: 4, sqft: 4210 },
  { id: 'prop_sunset', address: '519 Sunset Terrace', city: 'Altadena', state: 'CA', zip: '91001', propertyType: 'Single Family', listPrice: null, mlsNumber: null, beds: 3, baths: 2, sqft: 1740 },
  { id: 'prop_vinemont', address: '3310 Vinemont Avenue', city: 'Glendale', state: 'CA', zip: '91208', propertyType: 'Single Family', listPrice: 1290000, mlsNumber: 'GL24-08810', beds: 3, baths: 2, sqft: 2050 },
  { id: 'prop_larkspur', address: '764 Larkspur Way', city: 'South Pasadena', state: 'CA', zip: '91030', propertyType: 'Single Family', listPrice: 1425000, mlsNumber: 'SP24-33019', beds: 4, baths: 3, sqft: 2380 },
  { id: 'prop_copperfield', address: '1178 Copperfield Court', city: 'Arcadia', state: 'CA', zip: '91007', propertyType: 'Townhome', listPrice: 1095000, mlsNumber: 'AR24-44120', beds: 3, baths: 3, sqft: 1960 },
  { id: 'prop_willowmere', address: '640 Willowmere Place', city: 'San Marino', state: 'CA', zip: '91108', propertyType: 'Single Family', listPrice: null, mlsNumber: null, beds: 4, baths: 3, sqft: 2890 },
  { id: 'prop_trelawny', address: '92 Trelawny Street', city: 'Eagle Rock', state: 'CA', zip: '90041', propertyType: 'Bungalow', listPrice: 890000, mlsNumber: 'ER24-19004', beds: 2, baths: 1, sqft: 1180 },
]

interface ClientSeed {
  id: string
  first: string
  last: string
  secondary?: string
  journey: 'seller' | 'buyer'
  stage: string
  property: string | null
  email: string
  phone: string
  owner: string
  startOffset: number
  dates: Client['importantDates']
  source: string
  color: string
  notes: string
  status?: 'active' | 'inactive'
}

const clientSeeds: ClientSeed[] = [
  {
    id: 'cl_whitcomb', first: 'Marcus & Elena', last: 'Whitcomb', secondary: 'Elena Whitcomb',
    journey: 'seller', stage: 'sel_active_listing', property: 'prop_camellia',
    email: 'whitcomb.family@example.com', phone: '(626) 555-0184', owner: 'tm_alicia', startOffset: -52,
    dates: { consultationDate: d(-45), agreementDate: d(-38), photographyDate: d(-22), listingDate: d(-14) },
    source: 'Past client referral', color: '#0F5C63',
    notes: 'Relocating to Denver in the autumn. Prefers Sunday open houses only. Two dogs on site.',
  },
  {
    id: 'cl_byrne', first: 'Rosalind', last: 'Byrne',
    journey: 'seller', stage: 'sel_escrow', property: 'prop_harborview',
    email: 'r.byrne@example.com', phone: '(562) 555-0139', owner: 'tm_alicia', startOffset: -74,
    dates: { consultationDate: d(-70), agreementDate: d(-64), photographyDate: d(-56), listingDate: d(-48), contractDate: d(-12), inspectionDate: d(-5), appraisalDate: d(3), closingDate: d(18) },
    source: 'Zillow enquiry', color: '#B4832C',
    notes: 'Downsizing. HOA requires 5 business days notice for move-out scheduling.',
  },
  {
    id: 'cl_okonkwo', first: 'Okonkwo', last: 'Family Trust', secondary: 'Chidi Okonkwo, Trustee',
    journey: 'seller', stage: 'sel_listing_prep', property: 'prop_alder',
    email: 'chidi.okonkwo@example.com', phone: '(818) 555-0122', owner: 'tm_alicia', startOffset: -26,
    dates: { consultationDate: d(-20), agreementDate: d(-14), photographyDate: d(3), listingDate: d(9) },
    source: 'Sphere of influence', color: '#6B4E8F',
    notes: 'Trust sale — two trustees must sign. Staging consult booked. Landscaping refresh in progress.',
  },
  {
    id: 'cl_fontaine', first: 'Danielle', last: 'Fontaine',
    journey: 'seller', stage: 'sel_new_lead', property: 'prop_sunset',
    email: 'danielle.fontaine@example.com', phone: '(626) 555-0170', owner: 'tm_marisol', startOffset: -2,
    dates: {},
    source: 'Open house sign-in', color: '#A8553F',
    notes: 'Exploring a move in the next 6 months. Wants a net-proceeds estimate before committing.',
  },
  {
    id: 'cl_kessler', first: 'Harold & Wynn', last: 'Kessler', secondary: 'Wynn Kessler',
    journey: 'seller', stage: 'sel_closing', property: 'prop_vinemont',
    email: 'kesslerhome@example.com', phone: '(818) 555-0155', owner: 'tm_alicia', startOffset: -96,
    dates: { consultationDate: d(-92), agreementDate: d(-86), photographyDate: d(-78), listingDate: d(-70), contractDate: d(-30), inspectionDate: d(-22), appraisalDate: d(-14), closingDate: d(4) },
    source: 'Agent referral', color: '#2E7D5B',
    notes: 'Seller rent-back for 7 days after close, already documented in the addendum.',
  },
  {
    id: 'cl_lefevre', first: 'Simone & Arthur', last: 'Lefevre', secondary: 'Arthur Lefevre',
    journey: 'seller', stage: 'sel_consultation', property: 'prop_willowmere',
    email: 'lefevre.home@example.com', phone: '(626) 555-0113', owner: 'tm_alicia', startOffset: -8,
    dates: { consultationDate: d(2) },
    source: 'Referral — attorney', color: '#3F5E7A',
    notes: 'Interviewing two brokerages. Pricing sensitivity is the deciding factor.',
  },
  {
    id: 'cl_chandra', first: 'Priyanka & Dev', last: 'Chandra', secondary: 'Dev Chandra',
    journey: 'buyer', stage: 'buy_under_contract', property: 'prop_larkspur',
    email: 'chandra.household@example.com', phone: '(213) 555-0148', owner: 'tm_grant', startOffset: -88,
    dates: { consultationDate: d(-82), preApprovalDate: d(-74), agreementDate: d(-72), offerDate: d(-10), contractDate: d(-6), inspectionDate: d(2), appraisalDate: d(9), loanApprovalDate: d(17), closingDate: d(26) },
    source: 'Instagram campaign', color: '#2F6E8F',
    notes: 'First-time buyers. Needs 45-day escrow to align with lease end.',
  },
  {
    id: 'cl_reyes', first: 'Jonah', last: 'Reyes',
    journey: 'buyer', stage: 'buy_home_search', property: null,
    email: 'jonah.reyes@example.com', phone: '(323) 555-0192', owner: 'tm_grant', startOffset: -41,
    dates: { consultationDate: d(-35), preApprovalDate: d(-28), agreementDate: d(-26) },
    source: 'Open house sign-in', color: '#5B7C5A',
    notes: 'Budget up to $1.1M. Wants a walkable neighbourhood and a home office.',
  },
  {
    id: 'cl_delgado', first: 'Tess & Marco', last: 'Delgado', secondary: 'Marco Delgado',
    journey: 'buyer', stage: 'buy_inspections', property: 'prop_copperfield',
    email: 'delgado.tm@example.com', phone: '(626) 555-0166', owner: 'tm_grant', startOffset: -63,
    dates: { consultationDate: d(-58), preApprovalDate: d(-50), agreementDate: d(-48), offerDate: d(-18), contractDate: d(-14), inspectionDate: d(-3), appraisalDate: d(2), loanApprovalDate: d(9), closingDate: d(16) },
    source: 'Past client referral', color: '#8A5A3B',
    notes: 'Inspection surfaced a sub-panel issue. Repair negotiation is the critical path.',
  },
  {
    id: 'cl_mbeki', first: 'Adaeze', last: 'Mbeki',
    journey: 'buyer', stage: 'buy_pre_approval', property: null,
    email: 'adaeze.mbeki@example.com', phone: '(310) 555-0107', owner: 'tm_tomas', startOffset: -11,
    dates: { consultationDate: d(-9) },
    source: 'Relocation partner', color: '#8A6BB5',
    notes: 'Relocating from Chicago in November. Needs a lender comfortable with a new employment contract.',
  },
  {
    id: 'cl_ruiz', first: 'Nathan', last: 'Ruiz',
    journey: 'buyer', stage: 'buy_post_close', property: 'prop_trelawny',
    email: 'nathan.ruiz@example.com', phone: '(323) 555-0129', owner: 'tm_grant', startOffset: -132,
    dates: { consultationDate: d(-128), preApprovalDate: d(-120), agreementDate: d(-118), offerDate: d(-62), contractDate: d(-58), inspectionDate: d(-50), appraisalDate: d(-44), loanApprovalDate: d(-32), closingDate: d(-21), possessionDate: d(-21) },
    source: 'Sphere of influence', color: '#6E8090',
    notes: 'Closed successfully. Anniversary follow-up scheduled and review requested.',
  },
]

export const clients: Client[] = clientSeeds.map((s, i) => ({
  id: s.id,
  firstName: s.first,
  lastName: s.last,
  secondaryContact: s.secondary ?? null,
  journey: s.journey,
  currentStageId: s.stage,
  status: s.status ?? 'active',
  propertyId: s.property,
  email: s.email,
  phone: s.phone,
  ownerId: s.owner,
  startDate: d(s.startOffset),
  importantDates: s.dates,
  drive: {
    folderId: `1AgAm_ClIeNt_${String(i + 1).padStart(4, '0')}`,
    folderName: `${s.last} — ${s.journey === 'seller' ? 'Seller' : 'Buyer'} File`,
    folderUrl: `https://drive.google.com/drive/folders/1AgAm_ClIeNt_${String(i + 1).padStart(4, '0')}`,
  },
  avatarColor: s.color,
  source: s.source,
  notes: s.notes,
  archived: false,
  createdAt: ago(Math.abs(s.startOffset)),
  updatedAt: ago(Math.max(0, Math.floor(Math.random() * 4))),
}))

/* ------------------------------------------------------------------ */
/* Documents — pointers to Google Drive, never duplicated content      */
/* ------------------------------------------------------------------ */

interface DocSeed {
  clientId: string
  name: string
  category: string
  stageId: string | null
  status: DriveDocument['status']
  required: boolean
  ageDays: number | null
  mime?: string
  sizeKb?: number
  version?: number
  by?: string
}

const docSeeds: DocSeed[] = [
  // Whitcomb — active listing
  { clientId: 'cl_whitcomb', name: 'Executed Listing Agreement', category: 'dc_agreement', stageId: 'sel_pre_listing', status: 'signed', required: true, ageDays: 38, by: 'tm_derek' },
  { clientId: 'cl_whitcomb', name: 'Transfer Disclosure Statement', category: 'dc_disclosure', stageId: 'sel_pre_listing', status: 'signed', required: true, ageDays: 34, by: 'tm_derek' },
  { clientId: 'cl_whitcomb', name: 'Natural Hazard Disclosure', category: 'dc_disclosure', stageId: 'sel_pre_listing', status: 'received', required: true, ageDays: 33, by: 'tm_derek' },
  { clientId: 'cl_whitcomb', name: 'Seller Property Questionnaire', category: 'dc_disclosure', stageId: 'sel_pre_listing', status: 'missing', required: true, ageDays: null },
  { clientId: 'cl_whitcomb', name: 'Listing Photos — Final Set', category: 'dc_media', stageId: 'sel_listing_prep', status: 'approved', required: false, ageDays: 20, mime: 'application/zip', sizeKb: 184320, by: 'tm_jules' },
  { clientId: 'cl_whitcomb', name: 'MLS Data Sheet', category: 'dc_marketing', stageId: 'sel_listing_prep', status: 'approved', required: true, ageDays: 16, by: 'tm_priya' },
  { clientId: 'cl_whitcomb', name: 'Preliminary Title Report', category: 'dc_escrow', stageId: 'sel_pre_listing', status: 'received', required: false, ageDays: 30, by: 'tm_derek' },

  // Byrne — escrow
  { clientId: 'cl_byrne', name: 'Executed Listing Agreement', category: 'dc_agreement', stageId: 'sel_pre_listing', status: 'signed', required: true, ageDays: 64, by: 'tm_derek' },
  { clientId: 'cl_byrne', name: 'Fully Executed Purchase Agreement', category: 'dc_contract', stageId: 'sel_offer_contract', status: 'signed', required: true, ageDays: 12, by: 'tm_derek', version: 2 },
  { clientId: 'cl_byrne', name: 'Escrow Instructions', category: 'dc_escrow', stageId: 'sel_escrow', status: 'received', required: true, ageDays: 11, by: 'tm_derek' },
  { clientId: 'cl_byrne', name: 'Earnest Money Receipt', category: 'dc_escrow', stageId: 'sel_escrow', status: 'received', required: true, ageDays: 9, by: 'tm_derek' },
  { clientId: 'cl_byrne', name: 'Home Inspection Report', category: 'dc_inspection', stageId: 'sel_escrow', status: 'received', required: false, ageDays: 4, mime: 'application/pdf', sizeKb: 8420, by: 'tm_derek' },
  { clientId: 'cl_byrne', name: 'Repair Request Response', category: 'dc_inspection', stageId: 'sel_escrow', status: 'required', required: true, ageDays: null },
  { clientId: 'cl_byrne', name: 'Contingency Removal', category: 'dc_escrow', stageId: 'sel_escrow', status: 'required', required: true, ageDays: null },
  { clientId: 'cl_byrne', name: 'HOA Document Package', category: 'dc_disclosure', stageId: 'sel_escrow', status: 'missing', required: true, ageDays: null },

  // Okonkwo — listing prep
  { clientId: 'cl_okonkwo', name: 'Executed Listing Agreement', category: 'dc_agreement', stageId: 'sel_pre_listing', status: 'signed', required: true, ageDays: 14, by: 'tm_derek' },
  { clientId: 'cl_okonkwo', name: 'Trust Certification', category: 'dc_agreement', stageId: 'sel_pre_listing', status: 'approved', required: true, ageDays: 13, by: 'tm_derek' },
  { clientId: 'cl_okonkwo', name: 'Transfer Disclosure Statement', category: 'dc_disclosure', stageId: 'sel_pre_listing', status: 'received', required: true, ageDays: 8, by: 'tm_derek' },
  { clientId: 'cl_okonkwo', name: 'Natural Hazard Disclosure', category: 'dc_disclosure', stageId: 'sel_pre_listing', status: 'missing', required: true, ageDays: null },
  { clientId: 'cl_okonkwo', name: 'Pre-Listing Inspection Report', category: 'dc_inspection', stageId: 'sel_pre_listing', status: 'received', required: false, ageDays: 5, mime: 'application/pdf', sizeKb: 9130, by: 'tm_priya' },
  { clientId: 'cl_okonkwo', name: 'Staging Proposal', category: 'dc_marketing', stageId: 'sel_listing_prep', status: 'received', required: false, ageDays: 3, by: 'tm_jules' },

  // Kessler — closing
  { clientId: 'cl_kessler', name: 'Fully Executed Purchase Agreement', category: 'dc_contract', stageId: 'sel_offer_contract', status: 'signed', required: true, ageDays: 30, by: 'tm_derek' },
  { clientId: 'cl_kessler', name: 'Contingency Removal', category: 'dc_escrow', stageId: 'sel_escrow', status: 'signed', required: true, ageDays: 10, by: 'tm_derek' },
  { clientId: 'cl_kessler', name: 'Rent-Back Addendum', category: 'dc_contract', stageId: 'sel_escrow', status: 'signed', required: true, ageDays: 18, by: 'tm_derek' },
  { clientId: 'cl_kessler', name: 'Estimated Settlement Statement', category: 'dc_closing', stageId: 'sel_closing', status: 'received', required: true, ageDays: 1, by: 'tm_derek' },
  { clientId: 'cl_kessler', name: 'Final Settlement Statement', category: 'dc_closing', stageId: 'sel_closing', status: 'required', required: true, ageDays: null },

  // Lefevre — consultation
  { clientId: 'cl_lefevre', name: 'CMA Presentation', category: 'dc_marketing', stageId: 'sel_consultation', status: 'received', required: false, ageDays: 1, by: 'tm_priya' },
  { clientId: 'cl_lefevre', name: 'Listing Agreement', category: 'dc_agreement', stageId: 'sel_consultation', status: 'required', required: true, ageDays: null },

  // Fontaine — new lead
  { clientId: 'cl_fontaine', name: 'Net Proceeds Estimate', category: 'dc_marketing', stageId: 'sel_new_lead', status: 'required', required: false, ageDays: null },

  // Chandra — under contract
  { clientId: 'cl_chandra', name: 'Buyer Representation Agreement', category: 'dc_agreement', stageId: 'buy_agreement', status: 'signed', required: true, ageDays: 72, by: 'tm_derek' },
  { clientId: 'cl_chandra', name: 'Pre-Approval Letter', category: 'dc_lending', stageId: 'buy_pre_approval', status: 'approved', required: true, ageDays: 74, by: 'tm_tomas' },
  { clientId: 'cl_chandra', name: 'Proof of Funds', category: 'dc_lending', stageId: 'buy_pre_approval', status: 'received', required: true, ageDays: 73, by: 'tm_tomas' },
  { clientId: 'cl_chandra', name: 'Offer Package', category: 'dc_offer', stageId: 'buy_offer', status: 'signed', required: true, ageDays: 10, by: 'tm_derek' },
  { clientId: 'cl_chandra', name: 'Fully Executed Purchase Agreement', category: 'dc_contract', stageId: 'buy_under_contract', status: 'signed', required: true, ageDays: 6, by: 'tm_derek', version: 3 },
  { clientId: 'cl_chandra', name: 'Earnest Money Receipt', category: 'dc_escrow', stageId: 'buy_under_contract', status: 'required', required: true, ageDays: null },

  // Reyes — home search
  { clientId: 'cl_reyes', name: 'Buyer Representation Agreement', category: 'dc_agreement', stageId: 'buy_agreement', status: 'signed', required: true, ageDays: 26, by: 'tm_derek' },
  { clientId: 'cl_reyes', name: 'Pre-Approval Letter', category: 'dc_lending', stageId: 'buy_pre_approval', status: 'received', required: true, ageDays: 28, by: 'tm_tomas' },
  { clientId: 'cl_reyes', name: 'Buyer Needs Profile', category: 'dc_agreement', stageId: 'buy_consultation', status: 'received', required: false, ageDays: 34, by: 'tm_tomas' },

  // Delgado — inspections
  { clientId: 'cl_delgado', name: 'Buyer Representation Agreement', category: 'dc_agreement', stageId: 'buy_agreement', status: 'signed', required: true, ageDays: 48, by: 'tm_derek' },
  { clientId: 'cl_delgado', name: 'Pre-Approval Letter', category: 'dc_lending', stageId: 'buy_pre_approval', status: 'approved', required: true, ageDays: 50, by: 'tm_tomas' },
  { clientId: 'cl_delgado', name: 'Fully Executed Purchase Agreement', category: 'dc_contract', stageId: 'buy_under_contract', status: 'signed', required: true, ageDays: 14, by: 'tm_derek' },
  { clientId: 'cl_delgado', name: 'Home Inspection Report', category: 'dc_inspection', stageId: 'buy_inspections', status: 'received', required: true, ageDays: 2, mime: 'application/pdf', sizeKb: 11240, by: 'tm_derek' },
  { clientId: 'cl_delgado', name: 'Electrical Sub-Panel Bid', category: 'dc_inspection', stageId: 'buy_inspections', status: 'received', required: false, ageDays: 1, by: 'tm_derek' },
  { clientId: 'cl_delgado', name: 'Appraisal Report', category: 'dc_lending', stageId: 'buy_inspections', status: 'required', required: true, ageDays: null },
  { clientId: 'cl_delgado', name: 'Loan Approval Letter', category: 'dc_lending', stageId: 'buy_inspections', status: 'required', required: true, ageDays: null },
  { clientId: 'cl_delgado', name: 'Contingency Removal', category: 'dc_escrow', stageId: 'buy_inspections', status: 'required', required: true, ageDays: null },

  // Mbeki — pre-approval
  { clientId: 'cl_mbeki', name: 'Pre-Approval Letter', category: 'dc_lending', stageId: 'buy_pre_approval', status: 'missing', required: true, ageDays: null },
  { clientId: 'cl_mbeki', name: 'Relocation Benefits Summary', category: 'dc_lending', stageId: 'buy_consultation', status: 'received', required: false, ageDays: 6, by: 'tm_tomas' },

  // Ruiz — post close
  { clientId: 'cl_ruiz', name: 'Closing Disclosure', category: 'dc_closing', stageId: 'buy_closing', status: 'approved', required: true, ageDays: 24, by: 'tm_derek' },
  { clientId: 'cl_ruiz', name: 'Final Settlement Statement', category: 'dc_closing', stageId: 'buy_closing', status: 'approved', required: true, ageDays: 21, by: 'tm_derek' },
  { clientId: 'cl_ruiz', name: 'Fully Executed Purchase Agreement', category: 'dc_contract', stageId: 'buy_under_contract', status: 'signed', required: true, ageDays: 58, by: 'tm_derek' },
]

export const documents: DriveDocument[] = docSeeds.map((s, i) => {
  const client = clients.find((c) => c.id === s.clientId)!
  const hasFile = s.status !== 'required' && s.status !== 'missing'
  const version = s.version ?? (hasFile ? 1 : 0)
  const uploadedAt = s.ageDays === null ? null : ago(s.ageDays)
  const driveFileId = hasFile ? `1DrV_${client.drive.folderId.slice(-4)}_${String(i + 1).padStart(3, '0')}` : ''
  return {
    id: `doc_${i + 1}`,
    clientId: s.clientId,
    name: s.name,
    categoryId: s.category,
    stageId: s.stageId,
    taskId: null,
    status: s.status,
    required: s.required,
    driveFileId,
    driveFolderId: client.drive.folderId,
    driveUrl: hasFile ? `https://drive.google.com/file/d/${driveFileId}/view` : '',
    mimeType: s.mime ?? 'application/pdf',
    sizeKb: s.sizeKb ?? (hasFile ? 240 + ((i * 37) % 900) : 0),
    version,
    versions: hasFile
      ? Array.from({ length: version }, (_, v) => ({
          version: v + 1,
          driveFileId: v + 1 === version ? driveFileId : `${driveFileId}_v${v + 1}`,
          uploadedAt: ago((s.ageDays ?? 0) + (version - v - 1) * 3),
          uploadedBy: s.by ?? 'tm_derek',
          sizeKb: s.sizeKb ?? 240 + ((i * 37) % 900),
          note: v + 1 === version ? 'Current version' : 'Superseded',
        }))
      : [],
    uploadedBy: hasFile ? (s.by ?? 'tm_derek') : null,
    uploadedAt,
    updatedAt: uploadedAt ?? nowISO(),
    approvedBy: s.status === 'approved' ? 'tm_marisol' : null,
    notes: '',
  }
})

/* ------------------------------------------------------------------ */
/* Milestones                                                          */
/* ------------------------------------------------------------------ */

export const milestones: Milestone[] = clients.flatMap((c) => {
  const out: Milestone[] = []
  const push = (name: string, date: string | undefined, dateKey: Milestone['dateKey']) => {
    if (!date) return
    out.push({
      id: `ms_${c.id}_${dateKey}`,
      clientId: c.id,
      name,
      date,
      stageId: c.currentStageId,
      dateKey,
      complete: date < T,
    })
  }
  push('Consultation', c.importantDates.consultationDate, 'consultationDate')
  push('Photography', c.importantDates.photographyDate, 'photographyDate')
  push('Go Live', c.importantDates.listingDate, 'listingDate')
  push('Contract Accepted', c.importantDates.contractDate, 'contractDate')
  push('Inspection', c.importantDates.inspectionDate, 'inspectionDate')
  push('Appraisal', c.importantDates.appraisalDate, 'appraisalDate')
  push('Loan Approval', c.importantDates.loanApprovalDate, 'loanApprovalDate')
  push('Closing', c.importantDates.closingDate, 'closingDate')
  return out
})
