import type {
  DueAnchor,
  DueDateRule,
  ID,
  JourneyKey,
  OffsetDirection,
  OffsetUnit,
  StageTemplate,
  TemplateTask,
} from '../types'

/* Compact builders keep 19 stage templates readable. */

function due(
  anchor: DueAnchor,
  direction: OffsetDirection = 'same',
  amount = 0,
  unit: OffsetUnit = 'calendar_days',
): DueDateRule {
  return { anchor, direction, amount, unit, anchorTemplateTaskId: null, milestoneName: null, manualDate: null }
}

function afterTask(taskId: ID, amount = 1, unit: OffsetUnit = 'calendar_days'): DueDateRule {
  return { anchor: 'another_task', direction: 'after', amount, unit, anchorTemplateTaskId: taskId, milestoneName: null, manualDate: null }
}

interface TTOpts {
  desc?: string
  rule?: DueDateRule
  status?: ID
  priority?: ID
  roleId?: ID
  category?: ID
  hours?: number
  tags?: ID[]
  docs?: string[]
  docCategory?: ID
  subtasks?: string[]
  required?: boolean
  approval?: boolean
  notify?: boolean
  dependsOn?: ID[]
  blockedBy?: ID[]
  condition?: TemplateTask['condition']
}

function tt(id: string, order: number, title: string, o: TTOpts = {}): TemplateTask {
  return {
    id,
    order,
    title,
    descriptionTemplate: o.desc ?? '',
    dueRule: o.rule ?? due('stage_entered'),
    defaultStatusId: o.status ?? 'st_assigned',
    priorityId: o.priority ?? 'pr_medium',
    assigneeId: null,
    assigneeRoleId: o.roleId ?? null,
    categoryId: o.category ?? null,
    estimatedHours: o.hours ?? null,
    dependsOn: o.dependsOn ?? [],
    blockedBy: o.blockedBy ?? [],
    tags: o.tags ?? [],
    requiredDocuments: (o.docs ?? []).map((name, i) => ({
      id: `${id}_doc${i}`,
      name,
      categoryId: o.docCategory ?? null,
    })),
    subtasks: o.subtasks ?? [],
    requiredForStageCompletion: o.required ?? false,
    requiresApproval: o.approval ?? false,
    notifyAssigneeOnCreate: o.notify ?? true,
    condition: o.condition ?? null,
  }
}

function template(
  id: string,
  journey: JourneyKey,
  stageId: ID,
  name: string,
  description: string,
  version: number,
  status: 'published' | 'draft',
  tasks: TemplateTask[],
): StageTemplate {
  return {
    id,
    journey,
    stageId,
    name,
    description,
    version,
    status,
    tasks,
    updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString(),
    updatedBy: 'tm_marisol',
    publishedAt: status === 'published' ? new Date(Date.now() - 1000 * 60 * 60 * 24 * 12).toISOString() : null,
  }
}

/* ------------------------------------------------------------------ */
/* Seller journey templates                                            */
/* ------------------------------------------------------------------ */

const sellerNewLead = template(
  'tpl_sel_new_lead', 'seller', 'sel_new_lead',
  'Seller · New Lead', 'Qualify a new seller enquiry and get a consultation on the calendar.',
  3, 'published',
  [
    tt('t_snl_1', 1, 'Respond to {{Client Name}} within the first hour', {
      desc: 'Call {{Client Name}} about {{Property Address}}. If no answer, follow the 3-touch sequence (call, text, email) the same day.',
      rule: due('stage_entered'), priority: 'pr_urgent', roleId: 'role_ops', category: 'cat_intake',
      hours: 0.5, tags: ['tag_client_facing'], required: true,
      subtasks: ['Call', 'Text', 'Email recap'],
    }),
    tt('t_snl_2', 2, 'Log lead source and create the client record', {
      desc: 'Confirm source, timeline and motivation for {{Client Name}}. Record everything on the client record.',
      rule: due('stage_entered', 'after', 1, 'business_days'), roleId: 'role_ops', category: 'cat_intake', hours: 0.25, required: true,
    }),
    tt('t_snl_3', 3, 'Run preliminary property research on {{Property Address}}', {
      desc: 'Pull tax record, prior MLS history, comparable activity and any HOA notes for {{Property Address}}.',
      rule: due('stage_entered', 'after', 2, 'business_days'), roleId: 'role_listing', category: 'cat_intake', hours: 1,
    }),
    tt('t_snl_4', 4, 'Schedule the listing consultation', {
      desc: 'Book the consultation with {{Agent Name}} and send the calendar invite plus pre-consultation packet.',
      rule: due('stage_entered', 'after', 3, 'business_days'), priority: 'pr_high', roleId: 'role_ops',
      category: 'cat_intake', hours: 0.5, required: true, tags: ['tag_client_facing'],
      dependsOn: ['t_snl_1'],
    }),
  ],
)

const sellerConsultation = template(
  'tpl_sel_consultation', 'seller', 'sel_consultation',
  'Seller · Consultation', 'Deliver the listing consultation and secure the engagement.',
  4, 'published',
  [
    tt('t_scn_1', 1, 'Prepare the CMA and pricing strategy for {{Property Address}}', {
      desc: 'Build the comparative market analysis and the pricing narrative {{Agent Name}} will present.',
      rule: due('stage_entered', 'after', 2, 'business_days'), priority: 'pr_high', roleId: 'role_listing',
      category: 'cat_intake', hours: 2.5, required: true, docs: ['CMA Presentation'], docCategory: 'dc_marketing',
    }),
    tt('t_scn_2', 2, 'Hold the listing consultation with {{Client Name}}', {
      desc: 'Present pricing, preparation plan, marketing plan and the AGAM timeline.',
      rule: due('stage_entered', 'after', 3, 'business_days'), priority: 'pr_high',
      roleId: 'role_agent', category: 'cat_intake', hours: 1.5, required: true, tags: ['tag_client_facing'],
      dependsOn: ['t_scn_1'],
    }),
    tt('t_scn_3', 3, 'Send the consultation recap and next steps', {
      desc: 'Email {{Client Name}} a written recap, the proposed price band and the preparation checklist.',
      rule: afterTask('t_scn_2', 1, 'business_days'), roleId: 'role_ops', category: 'cat_intake', hours: 0.5,
      tags: ['tag_client_facing'], required: true,
    }),
    tt('t_scn_4', 4, 'Prepare the listing agreement package', {
      desc: 'Draft the listing agreement and required advisories for {{Client Name}} at {{Property Address}}.',
      rule: afterTask('t_scn_2', 2, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_docs', hours: 1, tags: ['tag_signature', 'tag_compliance'],
      docs: ['Listing Agreement', 'Agency Disclosure'], docCategory: 'dc_agreement', required: true,
    }),
  ],
)

const sellerPreListing = template(
  'tpl_sel_pre_listing', 'seller', 'sel_pre_listing',
  'Seller · Pre-Listing', 'Signed agreement, disclosure package opened and vendors scheduled.',
  6, 'published',
  [
    tt('t_spl_1', 1, 'Obtain signed listing agreement from {{Client Name}}', {
      desc: 'Send the listing agreement for signature and confirm every page is executed.',
      rule: due('stage_entered'), priority: 'pr_urgent', roleId: 'role_tc', category: 'cat_docs', hours: 0.5,
      tags: ['tag_signature', 'tag_compliance'], required: true, approval: true,
      docs: ['Executed Listing Agreement'], docCategory: 'dc_agreement',
    }),
    tt('t_spl_2', 2, 'Send disclosure package to {{Client Name}}', {
      desc: 'Same day the client enters Pre-Listing, send the full statutory disclosure package for {{Property Address}}.',
      rule: due('stage_entered'), priority: 'pr_high', roleId: 'role_tc', category: 'cat_docs', hours: 0.75,
      tags: ['tag_compliance', 'tag_signature'], required: true,
      docs: ['Seller Property Questionnaire', 'Transfer Disclosure Statement', 'Natural Hazard Disclosure'],
      docCategory: 'dc_disclosure',
      subtasks: ['Generate package', 'Send for signature', 'Log delivery date'],
    }),
    tt('t_spl_3', 3, 'Order preliminary title report', {
      desc: 'Open title on {{Property Address}} and request the preliminary report.',
      rule: due('stage_entered', 'after', 2, 'business_days'), roleId: 'role_tc', category: 'cat_escrow',
      hours: 0.5, tags: ['tag_vendor'], docs: ['Preliminary Title Report'], docCategory: 'dc_escrow',
    }),
    tt('t_spl_4', 4, 'Walk the property and build the preparation punch list', {
      desc: 'Walk {{Property Address}} with {{Client Name}} and produce the repair, declutter and staging list.',
      rule: due('stage_entered', 'after', 3, 'business_days'), roleId: 'role_listing', category: 'cat_marketing',
      hours: 2, required: true,
    }),
    tt('t_spl_5', 5, 'Schedule photography and media for {{Property Address}}', {
      desc: 'Book the photographer, confirm the media package and set the shoot date.',
      rule: due('stage_entered', 'after', 5, 'business_days'), priority: 'pr_high', roleId: 'role_marketing',
      category: 'cat_marketing', hours: 0.5, tags: ['tag_vendor'], required: true, dependsOn: ['t_spl_4'],
    }),
    tt('t_spl_6', 6, 'Order pre-listing inspection', {
      desc: 'Optional pre-listing inspection for higher-value properties.',
      rule: due('stage_entered', 'after', 5, 'business_days'), priority: 'pr_low', roleId: 'role_tc',
      category: 'cat_inspection', hours: 0.5, tags: ['tag_vendor', 'tag_luxury'],
      condition: { field: 'listPrice', operator: 'greater_than', value: '1500000' },
    }),
  ],
)

const sellerListingPrep = template(
  'tpl_sel_listing_prep', 'seller', 'sel_listing_prep',
  'Seller · Listing Prep', 'Property prepared, photographed, copy approved and MLS staged.',
  7, 'published',
  [
    tt('t_slp_1', 1, 'Send disclosure package reminders', {
      desc: 'Same day the client enters Listing Prep, confirm outstanding disclosures for {{Property Address}}.',
      rule: due('stage_entered'), priority: 'pr_high', roleId: 'role_tc', category: 'cat_docs', hours: 0.25,
      tags: ['tag_compliance'], required: true,
    }),
    tt('t_slp_2', 2, 'Confirm photography for {{Property Address}}', {
      desc: 'Two business days after entering Listing Prep, confirm the shoot on {{Photography Date}} with the vendor and {{Client Name}}.',
      rule: due('stage_entered', 'after', 2, 'business_days'), priority: 'pr_high', roleId: 'role_marketing',
      category: 'cat_marketing', hours: 0.5, tags: ['tag_vendor'], required: true,
    }),
    tt('t_slp_3', 3, 'Complete MLS data sheet', {
      desc: 'Capture every MLS field for {{Property Address}} including HOA, schools, room dimensions and disclosures.',
      rule: due('photography_date', 'before', 1, 'business_days'), roleId: 'role_listing', category: 'cat_admin',
      hours: 1.5, required: true, subtasks: ['Room dimensions', 'HOA details', 'School district', 'Utilities'],
    }),
    tt('t_slp_4', 4, 'Draft listing copy', {
      desc: 'Write headline and long-form description for {{Property Address}} in AGAM voice.',
      rule: due('photography_date', 'after', 1, 'business_days'), roleId: 'role_marketing',
      category: 'cat_marketing', hours: 1.5, dependsOn: ['t_slp_2'],
    }),
    tt('t_slp_5', 5, 'Approve listing copy', {
      desc: 'One day after the MLS details are completed, {{Agent Name}} approves headline, description and photo order.',
      rule: afterTask('t_slp_3', 1, 'calendar_days'), priority: 'pr_high', roleId: 'role_agent',
      category: 'cat_marketing', hours: 0.5, required: true, approval: true, dependsOn: ['t_slp_4'],
    }),
    tt('t_slp_6', 6, 'Order signage and lockbox install', {
      desc: 'Schedule the sign install and lockbox placement ahead of {{Listing Date}}.',
      rule: due('listing_date', 'before', 3, 'business_days'), roleId: 'role_listing', category: 'cat_marketing',
      hours: 0.25, tags: ['tag_vendor'],
    }),
    tt('t_slp_7', 7, 'Build the pre-launch marketing assets', {
      desc: 'Coming-soon graphics, email blast and social plan for {{Property Address}}.',
      rule: due('listing_date', 'before', 2, 'business_days'), roleId: 'role_marketing', category: 'cat_marketing', hours: 2,
    }),
  ],
)

const sellerActiveListing = template(
  'tpl_sel_active_listing', 'seller', 'sel_active_listing',
  'Seller · Active Listing', 'Live on MLS with showings, feedback and weekly reporting.',
  5, 'published',
  [
    tt('t_sal_1', 1, 'Publish listing to MLS and syndication', {
      desc: 'Go live for {{Property Address}} on {{Listing Date}} and verify syndication across portals.',
      rule: due('stage_entered'), priority: 'pr_urgent', roleId: 'role_listing', category: 'cat_admin',
      hours: 1, required: true, tags: ['tag_deadline'],
      subtasks: ['MLS live', 'Portal check', 'Photos verified', 'Showing instructions set'],
    }),
    tt('t_sal_2', 2, 'Launch the marketing campaign', {
      desc: 'Send the just-listed email, schedule social posts and notify the agent network.',
      rule: due('stage_entered', 'after', 1, 'business_days'), roleId: 'role_marketing', category: 'cat_marketing', hours: 1.5,
    }),
    tt('t_sal_3', 3, 'Schedule the first open house', {
      desc: 'Confirm date, staffing and collateral for the first open house at {{Property Address}}.',
      rule: due('stage_entered', 'after', 3, 'business_days'), roleId: 'role_listing', category: 'cat_showings', hours: 0.75,
    }),
    tt('t_sal_4', 4, 'Collect and summarise showing feedback', {
      desc: 'Chase feedback from every showing agent and summarise themes for {{Client Name}}.',
      rule: due('stage_entered', 'after', 1, 'weeks'), roleId: 'role_listing', category: 'cat_showings', hours: 1,
    }),
    tt('t_sal_5', 5, 'Deliver the weekly seller update', {
      desc: 'Send {{Client Name}} traffic, feedback and pricing recommendations for {{Property Address}}.',
      rule: due('stage_entered', 'after', 1, 'weeks'), priority: 'pr_high', roleId: 'role_agent',
      category: 'cat_followup', hours: 0.75, tags: ['tag_client_facing'], required: true,
    }),
    tt('t_sal_6', 6, 'Review pricing position at day 14', {
      desc: 'Compare showing-to-offer ratio and recommend a pricing action to {{Client Name}}.',
      rule: due('stage_entered', 'after', 2, 'weeks'), roleId: 'role_agent', category: 'cat_offers', hours: 1,
    }),
  ],
)

const sellerOfferContract = template(
  'tpl_sel_offer_contract', 'seller', 'sel_offer_contract',
  'Seller · Offer & Contract', 'Review, negotiate and fully execute the purchase agreement.',
  4, 'published',
  [
    tt('t_soc_1', 1, 'Log and acknowledge every offer received', {
      desc: 'Record each offer on {{Property Address}}, acknowledge the buyer agent and file the paperwork.',
      rule: due('stage_entered'), priority: 'pr_urgent', roleId: 'role_tc', category: 'cat_offers', hours: 0.75,
      required: true, docs: ['Offer Package'], docCategory: 'dc_offer',
    }),
    tt('t_soc_2', 2, 'Build the offer comparison sheet', {
      desc: 'Net-sheet every offer side by side: price, terms, contingencies, financing strength and timeline.',
      rule: due('stage_entered', 'after', 1, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_offers', hours: 1.5, required: true, dependsOn: ['t_soc_1'],
    }),
    tt('t_soc_3', 3, 'Present offers to {{Client Name}}', {
      desc: '{{Agent Name}} walks {{Client Name}} through each offer and the recommended response.',
      rule: afterTask('t_soc_2', 1, 'business_days'), priority: 'pr_urgent', roleId: 'role_agent',
      category: 'cat_offers', hours: 1, required: true, approval: true, tags: ['tag_client_facing'],
    }),
    tt('t_soc_4', 4, 'Prepare counter offers or acceptance', {
      desc: 'Draft counters or acceptance per {{Client Name}} direction and route for signature.',
      rule: afterTask('t_soc_3', 1, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_offers', hours: 1, tags: ['tag_signature'], required: true,
    }),
    tt('t_soc_5', 5, 'Distribute the fully executed contract', {
      desc: 'Send the executed agreement for {{Property Address}} to all parties on {{Contract Date}}.',
      rule: due('contract_date', 'same'), priority: 'pr_urgent', roleId: 'role_tc', category: 'cat_docs',
      hours: 0.5, required: true, tags: ['tag_compliance'],
      docs: ['Fully Executed Purchase Agreement'], docCategory: 'dc_contract',
    }),
  ],
)

const sellerEscrow = template(
  'tpl_sel_escrow', 'seller', 'sel_escrow',
  'Seller · Escrow', 'Escrow opened and every contingency tracked to release.',
  8, 'published',
  [
    tt('t_ses_1', 1, 'Open escrow and circulate contacts', {
      desc: 'Open escrow for {{Property Address}} and send the contact sheet to all parties.',
      rule: due('contract_date', 'after', 1, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_escrow', hours: 0.75, required: true,
      docs: ['Escrow Instructions'], docCategory: 'dc_escrow',
    }),
    tt('t_ses_2', 2, 'Confirm earnest money deposit received', {
      desc: 'Verify the buyer deposit landed and file the receipt.',
      rule: due('contract_date', 'after', 3, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_escrow', hours: 0.25, required: true, tags: ['tag_deadline'],
      docs: ['Earnest Money Receipt'], docCategory: 'dc_escrow',
    }),
    tt('t_ses_3', 3, 'Coordinate buyer inspections', {
      desc: 'Confirm inspection access at {{Property Address}} on {{Inspection Date}} and notify {{Client Name}}.',
      rule: due('inspection_date', 'before', 2, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_inspection', hours: 0.5, required: true,
    }),
    tt('t_ses_4', 4, 'Negotiate the repair request', {
      desc: 'Review the buyer request, collect bids and negotiate the response with {{Client Name}}.',
      rule: due('inspection_date', 'after', 5, 'business_days'), priority: 'pr_high', roleId: 'role_agent',
      category: 'cat_inspection', hours: 2, required: true, docs: ['Repair Request Response'], docCategory: 'dc_inspection',
    }),
    tt('t_ses_5', 5, 'Track appraisal completion and value', {
      desc: 'Confirm the appraisal was performed at {{Property Address}} and record the value.',
      rule: due('contract_date', 'after', 2, 'weeks'), roleId: 'role_tc', category: 'cat_lending', hours: 0.5,
    }),
    tt('t_ses_6', 6, 'Confirm contingency releases in writing', {
      desc: 'Collect written removal of inspection, appraisal and loan contingencies.',
      rule: due('closing_date', 'before', 10, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_escrow', hours: 1, required: true, approval: true, tags: ['tag_compliance', 'tag_deadline'],
      docs: ['Contingency Removal'], docCategory: 'dc_escrow',
    }),
  ],
)

const sellerClosing = template(
  'tpl_sel_closing', 'seller', 'sel_closing',
  'Seller · Closing', 'Signing, funding, recording and handoff.',
  5, 'published',
  [
    tt('t_scl_1', 1, 'Schedule closing confirmation call', {
      desc: 'Three business days before closing, confirm signing logistics with {{Client Name}}.',
      rule: due('closing_date', 'before', 3, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_closing', hours: 0.5, required: true, tags: ['tag_client_facing', 'tag_deadline'],
    }),
    tt('t_scl_2', 2, 'Review the settlement statement', {
      desc: 'Check the estimated settlement statement for {{Property Address}} line by line before signing.',
      rule: due('closing_date', 'before', 3, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_closing', hours: 1, required: true, approval: true,
      docs: ['Estimated Settlement Statement'], docCategory: 'dc_closing',
    }),
    tt('t_scl_3', 3, 'Confirm final walkthrough completed', {
      desc: 'Verify the buyer walkthrough happened and note any issues.',
      rule: due('closing_date', 'before', 1, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_closing', hours: 0.25, required: true,
    }),
    tt('t_scl_4', 4, 'Confirm funding and recording', {
      desc: 'Confirm the file funded and recorded, then notify {{Client Name}}.',
      rule: due('closing_date', 'same'), priority: 'pr_urgent', roleId: 'role_tc', category: 'cat_closing',
      hours: 0.5, required: true, docs: ['Final Settlement Statement'], docCategory: 'dc_closing',
    }),
    tt('t_scl_5', 5, 'Coordinate key and remote handoff', {
      desc: 'Arrange delivery of keys, remotes and access codes for {{Property Address}}.',
      rule: due('closing_date', 'same'), roleId: 'role_ops', category: 'cat_closing', hours: 0.5,
    }),
  ],
)

const sellerPostClose = template(
  'tpl_sel_post_close', 'seller', 'sel_post_close',
  'Seller · Post-Close', 'Close the file cleanly and start the long-term relationship plan.',
  3, 'published',
  [
    tt('t_spc_1', 1, 'Complete the compliance file audit', {
      desc: 'Verify every required document for {{Property Address}} is executed and filed in Google Drive.',
      rule: due('stage_entered', 'after', 3, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_admin', hours: 1.5, required: true, tags: ['tag_compliance'],
    }),
    tt('t_spc_2', 2, 'Send the closing gift and thank-you note', {
      desc: 'Send the AGAM closing gift to {{Client Name}} with a handwritten note from {{Agent Name}}.',
      rule: due('stage_entered', 'after', 5, 'business_days'), roleId: 'role_ops', category: 'cat_followup', hours: 0.5,
    }),
    tt('t_spc_3', 3, 'Request a review and referral', {
      desc: 'Ask {{Client Name}} for a review and introduce the referral programme.',
      rule: due('stage_entered', 'after', 2, 'weeks'), roleId: 'role_agent', category: 'cat_followup',
      hours: 0.25, tags: ['tag_client_facing', 'tag_referral'],
    }),
    tt('t_spc_4', 4, 'Schedule the 12-month anniversary check-in', {
      desc: 'Create the anniversary follow-up and add {{Client Name}} to the annual equity review list.',
      rule: due('stage_entered', 'after', 3, 'weeks'), priority: 'pr_low', roleId: 'role_ops',
      category: 'cat_followup', hours: 0.25,
    }),
  ],
)

/* ------------------------------------------------------------------ */
/* Buyer journey templates                                             */
/* ------------------------------------------------------------------ */

const buyerNewLead = template(
  'tpl_buy_new_lead', 'buyer', 'buy_new_lead',
  'Buyer · New Lead', 'Qualify a new buyer enquiry and book the consultation.',
  3, 'published',
  [
    tt('t_bnl_1', 1, 'Respond to {{Client Name}} within the first hour', {
      desc: 'Call, text and email {{Client Name}} the same day the lead arrives.',
      rule: due('stage_entered'), priority: 'pr_urgent', roleId: 'role_buyer', category: 'cat_intake',
      hours: 0.5, required: true, tags: ['tag_client_facing'], subtasks: ['Call', 'Text', 'Email recap'],
    }),
    tt('t_bnl_2', 2, 'Qualify timeline, budget and motivation', {
      desc: 'Capture price range, target areas, must-haves, timeline and financing position.',
      rule: due('stage_entered', 'after', 1, 'business_days'), roleId: 'role_buyer', category: 'cat_intake',
      hours: 0.5, required: true,
    }),
    tt('t_bnl_3', 3, 'Send the buyer welcome packet', {
      desc: 'Email {{Client Name}} the AGAM buyer guide, process overview and lender introductions.',
      rule: due('stage_entered', 'after', 2, 'business_days'), roleId: 'role_ops', category: 'cat_intake',
      hours: 0.25, tags: ['tag_client_facing'],
    }),
    tt('t_bnl_4', 4, 'Schedule the buyer consultation', {
      desc: 'Book the consultation with {{Agent Name}} and send the invite.',
      rule: due('stage_entered', 'after', 3, 'business_days'), priority: 'pr_high', roleId: 'role_buyer',
      category: 'cat_intake', hours: 0.5, required: true, dependsOn: ['t_bnl_1'],
    }),
  ],
)

const buyerConsultation = template(
  'tpl_buy_consultation', 'buyer', 'buy_consultation',
  'Buyer · Consultation', 'Set expectations, document needs and agree on the search plan.',
  4, 'published',
  [
    tt('t_bcn_1', 1, 'Prepare the buyer consultation packet', {
      desc: 'Market snapshot, process timeline and cost-to-close worksheet for {{Client Name}}.',
      rule: due('stage_entered', 'after', 1, 'business_days'), roleId: 'role_buyer', category: 'cat_intake', hours: 1.5,
    }),
    tt('t_bcn_2', 2, 'Hold the buyer consultation', {
      desc: '{{Agent Name}} presents the AGAM buyer process, market reality and offer strategy.',
      rule: due('stage_entered', 'after', 3, 'business_days'), priority: 'pr_high', roleId: 'role_agent',
      category: 'cat_intake', hours: 1.5, required: true, tags: ['tag_client_facing'], dependsOn: ['t_bcn_1'],
    }),
    tt('t_bcn_3', 3, 'Document the buyer needs profile', {
      desc: 'Record areas, price ceiling, must-haves, deal breakers and timeline for {{Client Name}}.',
      rule: afterTask('t_bcn_2', 1, 'business_days'), roleId: 'role_buyer', category: 'cat_intake',
      hours: 0.5, required: true,
    }),
    tt('t_bcn_4', 4, 'Introduce two preferred lenders', {
      desc: 'Warm-introduce {{Client Name}} to the AGAM preferred lenders and log the referral.',
      rule: afterTask('t_bcn_2', 1, 'business_days'), priority: 'pr_high', roleId: 'role_buyer',
      category: 'cat_lending', hours: 0.25, tags: ['tag_vendor'], required: true,
    }),
  ],
)

const buyerPreApproval = template(
  'tpl_buy_pre_approval', 'buyer', 'buy_pre_approval',
  'Buyer · Pre-Approval', 'Get a verified pre-approval on file before touring.',
  5, 'published',
  [
    tt('t_bpa_1', 1, 'Confirm lender application submitted', {
      desc: 'Verify {{Client Name}} completed the lender application and document submission.',
      rule: due('stage_entered', 'after', 2, 'business_days'), priority: 'pr_high', roleId: 'role_buyer',
      category: 'cat_lending', hours: 0.25, required: true,
    }),
    tt('t_bpa_2', 2, 'Collect the pre-approval letter', {
      desc: 'Obtain the pre-approval letter for {{Client Name}} and file it in Google Drive.',
      rule: due('stage_entered', 'after', 5, 'business_days'), priority: 'pr_high', roleId: 'role_buyer',
      category: 'cat_lending', hours: 0.25, required: true, tags: ['tag_compliance'],
      docs: ['Pre-Approval Letter'], docCategory: 'dc_lending',
    }),
    tt('t_bpa_3', 3, 'Confirm proof of funds', {
      desc: 'Collect proof of funds for the down payment and closing costs.',
      rule: due('stage_entered', 'after', 5, 'business_days'), roleId: 'role_buyer', category: 'cat_lending',
      hours: 0.25, docs: ['Proof of Funds'], docCategory: 'dc_lending',
    }),
    tt('t_bpa_4', 4, 'Set the working price ceiling', {
      desc: 'Agree the comfortable monthly payment and maximum offer price with {{Client Name}}.',
      rule: due('stage_entered', 'after', 7, 'business_days'), roleId: 'role_agent', category: 'cat_lending',
      hours: 0.5, required: true, dependsOn: ['t_bpa_2'],
    }),
  ],
)

const buyerAgreement = template(
  'tpl_buy_agreement', 'buyer', 'buy_agreement',
  'Buyer · Buyer Agreement', 'Representation agreement signed and compliance filed.',
  4, 'published',
  [
    tt('t_bag_1', 1, 'Send buyer representation agreement to {{Client Name}}', {
      desc: 'Same day the client enters Buyer Agreement, send the representation agreement and agency disclosure.',
      rule: due('stage_entered'), priority: 'pr_high', roleId: 'role_tc', category: 'cat_docs', hours: 0.5,
      tags: ['tag_signature', 'tag_compliance'], required: true,
      docs: ['Buyer Representation Agreement', 'Agency Disclosure'], docCategory: 'dc_agreement',
    }),
    tt('t_bag_2', 2, 'Confirm signatures and file the agreement', {
      desc: 'Verify all signatures and store the executed agreement in the client Drive folder.',
      rule: due('stage_entered', 'after', 3, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_docs', hours: 0.25, required: true, approval: true, dependsOn: ['t_bag_1'],
    }),
    tt('t_bag_3', 3, 'Review the compensation conversation', {
      desc: 'Document the compensation discussion with {{Client Name}} for compliance.',
      rule: due('stage_entered', 'after', 3, 'business_days'), roleId: 'role_agent', category: 'cat_admin',
      hours: 0.25, tags: ['tag_compliance'], required: true,
    }),
  ],
)

const buyerHomeSearch = template(
  'tpl_buy_home_search', 'buyer', 'buy_home_search',
  'Buyer · Home Search', 'Search running, tours booked, feedback captured.',
  6, 'published',
  [
    tt('t_bhs_1', 1, 'Set up the MLS auto-search for {{Client Name}}', {
      desc: 'Build the saved search from the needs profile and confirm {{Client Name}} receives alerts.',
      rule: due('stage_entered'), priority: 'pr_high', roleId: 'role_buyer', category: 'cat_showings',
      hours: 0.5, required: true,
    }),
    tt('t_bhs_2', 2, 'Book the first tour block', {
      desc: 'Schedule the first showing block and send the itinerary.',
      rule: due('stage_entered', 'after', 3, 'business_days'), roleId: 'role_buyer', category: 'cat_showings', hours: 1,
      dependsOn: ['t_bhs_1'],
    }),
    tt('t_bhs_3', 3, 'Capture tour feedback', {
      desc: 'Log likes, dislikes and adjustments after each tour block for {{Client Name}}.',
      rule: due('stage_entered', 'after', 1, 'weeks'), roleId: 'role_buyer', category: 'cat_showings', hours: 0.5,
    }),
    tt('t_bhs_4', 4, 'Send the weekly market and search update', {
      desc: 'Weekly note to {{Client Name}} on new inventory, price changes and search adjustments.',
      rule: due('stage_entered', 'after', 1, 'weeks'), roleId: 'role_buyer', category: 'cat_followup',
      hours: 0.5, tags: ['tag_client_facing'], required: true,
    }),
    tt('t_bhs_5', 5, 'Refresh search criteria at day 30', {
      desc: 'Review the search with {{Client Name}} and reset criteria if activity is low.',
      rule: due('stage_entered', 'after', 30, 'calendar_days'), priority: 'pr_low', roleId: 'role_agent',
      category: 'cat_showings', hours: 0.75,
    }),
  ],
)

const buyerOffer = template(
  'tpl_buy_offer', 'buyer', 'buy_offer',
  'Buyer · Offer', 'Strategy, drafting, submission and negotiation.',
  5, 'published',
  [
    tt('t_bof_1', 1, 'Run comparables on the target property', {
      desc: 'Build the pricing analysis for {{Property Address}} before writing the offer.',
      rule: due('stage_entered'), priority: 'pr_urgent', roleId: 'role_agent', category: 'cat_offers',
      hours: 1.5, required: true,
    }),
    tt('t_bof_2', 2, 'Agree offer strategy with {{Client Name}}', {
      desc: 'Confirm price, contingency plan, deposit, close date and escalation approach.',
      rule: afterTask('t_bof_1', 1, 'calendar_days'), priority: 'pr_urgent', roleId: 'role_agent',
      category: 'cat_offers', hours: 1, required: true, approval: true, tags: ['tag_client_facing'],
    }),
    tt('t_bof_3', 3, 'Draft the offer package', {
      desc: 'Prepare the purchase agreement, pre-approval letter and cover note for {{Property Address}}.',
      rule: afterTask('t_bof_2', 1, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_offers', hours: 1.5, required: true, tags: ['tag_signature'],
      docs: ['Offer Package', 'Pre-Approval Letter'], docCategory: 'dc_offer',
    }),
    tt('t_bof_4', 4, 'Submit the offer and confirm receipt', {
      desc: 'Send the offer to the listing agent and confirm receipt in writing.',
      rule: afterTask('t_bof_3', 1, 'business_days'), priority: 'pr_urgent', roleId: 'role_agent',
      category: 'cat_offers', hours: 0.5, required: true, dependsOn: ['t_bof_3'],
    }),
    tt('t_bof_5', 5, 'Manage counters and negotiation', {
      desc: 'Track counters, advise {{Client Name}} and route signatures until acceptance.',
      rule: due('stage_entered', 'after', 3, 'business_days'), priority: 'pr_high', roleId: 'role_agent',
      category: 'cat_offers', hours: 2,
    }),
  ],
)

const buyerUnderContract = template(
  'tpl_buy_under_contract', 'buyer', 'buy_under_contract',
  'Buyer · Under Contract', 'Acceptance to escrow opening with every clock started.',
  6, 'published',
  [
    tt('t_buc_1', 1, 'Distribute the fully executed contract', {
      desc: 'Send the executed agreement for {{Property Address}} to all parties on {{Contract Date}}.',
      rule: due('contract_date', 'same'), priority: 'pr_urgent', roleId: 'role_tc', category: 'cat_docs',
      hours: 0.5, required: true, tags: ['tag_compliance'],
      docs: ['Fully Executed Purchase Agreement'], docCategory: 'dc_contract',
    }),
    tt('t_buc_2', 2, 'Open escrow and deliver earnest money', {
      desc: 'Open escrow and confirm the deposit is wired within the contractual window.',
      rule: due('contract_date', 'after', 3, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_escrow', hours: 0.75, required: true, tags: ['tag_deadline'],
      docs: ['Earnest Money Receipt'], docCategory: 'dc_escrow',
    }),
    tt('t_buc_3', 3, 'Build the contingency deadline calendar', {
      desc: 'Calculate and publish every contingency deadline for {{Client Name}}.',
      rule: due('contract_date', 'after', 1, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_escrow', hours: 1, required: true,
      subtasks: ['Inspection deadline', 'Appraisal deadline', 'Loan deadline', 'Close of escrow'],
    }),
    tt('t_buc_4', 4, 'Notify the lender that we are in contract', {
      desc: 'Send the executed contract to the lender and confirm the loan application is active.',
      rule: due('contract_date', 'after', 1, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_lending', hours: 0.25, required: true,
    }),
    tt('t_buc_5', 5, 'Schedule the home inspection', {
      desc: 'Book the inspection at {{Property Address}} and confirm access.',
      rule: due('contract_date', 'after', 2, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_inspection', hours: 0.5, required: true, tags: ['tag_vendor'],
    }),
  ],
)

const buyerInspections = template(
  'tpl_buy_inspections', 'buyer', 'buy_inspections',
  'Buyer · Inspections & Contingencies', 'Inspections, appraisal, loan and every contingency release.',
  7, 'published',
  [
    tt('t_bic_1', 1, 'Attend the home inspection', {
      desc: 'Attend at {{Property Address}} on {{Inspection Date}} and walk findings with {{Client Name}}.',
      rule: due('inspection_date', 'same'), priority: 'pr_urgent', roleId: 'role_agent',
      category: 'cat_inspection', hours: 3, required: true,
    }),
    tt('t_bic_2', 2, 'Review the inspection report with {{Client Name}}', {
      desc: 'Summarise material findings and recommend the request-for-repair position.',
      rule: due('inspection_date', 'after', 2, 'business_days'), priority: 'pr_urgent', roleId: 'role_agent',
      category: 'cat_inspection', hours: 1.5, required: true,
      docs: ['Home Inspection Report'], docCategory: 'dc_inspection', dependsOn: ['t_bic_1'],
    }),
    tt('t_bic_3', 3, 'Submit the repair request', {
      desc: 'Draft and submit the request for repairs before the inspection contingency expires.',
      rule: due('inspection_date', 'after', 5, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_inspection', hours: 1, required: true, tags: ['tag_deadline'], dependsOn: ['t_bic_2'],
    }),
    tt('t_bic_4', 4, 'Track appraisal ordering and result', {
      desc: 'Confirm the appraisal was ordered and record the reported value.',
      rule: due('contract_date', 'after', 10, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_lending', hours: 0.5, required: true, docs: ['Appraisal Report'], docCategory: 'dc_lending',
    }),
    tt('t_bic_5', 5, 'Confirm loan approval', {
      desc: 'Obtain written loan approval and confirm conditions are cleared.',
      rule: due('closing_date', 'before', 10, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_lending', hours: 0.5, required: true, tags: ['tag_deadline'],
      docs: ['Loan Approval Letter'], docCategory: 'dc_lending',
    }),
    tt('t_bic_6', 6, 'Release contingencies in writing', {
      desc: 'Collect signed contingency removals from {{Client Name}} before each deadline.',
      rule: due('closing_date', 'before', 8, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_escrow', hours: 0.75, required: true, approval: true, tags: ['tag_compliance', 'tag_signature'],
      docs: ['Contingency Removal'], docCategory: 'dc_escrow',
    }),
  ],
)

const buyerClosing = template(
  'tpl_buy_closing', 'buyer', 'buy_closing',
  'Buyer · Closing', 'Walkthrough, signing, funding and keys.',
  5, 'published',
  [
    tt('t_bcl_1', 1, 'Schedule closing confirmation', {
      desc: 'Three business days before closing, confirm signing time, wire instructions and ID with {{Client Name}}.',
      rule: due('closing_date', 'before', 3, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_closing', hours: 0.5, required: true, tags: ['tag_client_facing', 'tag_deadline'],
    }),
    tt('t_bcl_2', 2, 'Review the closing disclosure', {
      desc: 'Compare the closing disclosure against the loan estimate and contract terms.',
      rule: due('closing_date', 'before', 3, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_closing', hours: 1, required: true, approval: true,
      docs: ['Closing Disclosure'], docCategory: 'dc_closing',
    }),
    tt('t_bcl_3', 3, 'Complete the final walkthrough', {
      desc: 'Walk {{Property Address}} with {{Client Name}} and confirm repairs and condition.',
      rule: due('closing_date', 'before', 1, 'business_days'), priority: 'pr_urgent', roleId: 'role_agent',
      category: 'cat_closing', hours: 1, required: true,
    }),
    tt('t_bcl_4', 4, 'Confirm wire sent and funds received', {
      desc: 'Verify the wire using a verbally confirmed number, never emailed instructions.',
      rule: due('closing_date', 'before', 1, 'business_days'), priority: 'pr_urgent', roleId: 'role_tc',
      category: 'cat_closing', hours: 0.5, required: true, tags: ['tag_compliance'],
    }),
    tt('t_bcl_5', 5, 'Confirm recording and deliver keys', {
      desc: 'Confirm recording and hand over keys to {{Client Name}}.',
      rule: due('closing_date', 'same'), priority: 'pr_urgent', roleId: 'role_tc', category: 'cat_closing',
      hours: 0.5, required: true,
    }),
  ],
)

const buyerPostClose = template(
  'tpl_buy_post_close', 'buyer', 'buy_post_close',
  'Buyer · Post-Close', 'Archive the file and start the relationship plan.',
  3, 'published',
  [
    tt('t_bpc_1', 1, 'Complete the compliance file audit', {
      desc: 'Verify every required document for {{Property Address}} is filed in Google Drive.',
      rule: due('stage_entered', 'after', 3, 'business_days'), priority: 'pr_high', roleId: 'role_tc',
      category: 'cat_admin', hours: 1.5, required: true, tags: ['tag_compliance'],
    }),
    tt('t_bpc_2', 2, 'Send the closing gift and welcome-home note', {
      desc: 'Deliver the AGAM closing gift to {{Client Name}} at their new home.',
      rule: due('stage_entered', 'after', 5, 'business_days'), roleId: 'role_ops', category: 'cat_followup', hours: 0.5,
    }),
    tt('t_bpc_3', 3, 'Request a review and referral', {
      desc: 'Ask {{Client Name}} for a review and share the referral programme.',
      rule: due('stage_entered', 'after', 2, 'weeks'), roleId: 'role_agent', category: 'cat_followup',
      hours: 0.25, tags: ['tag_client_facing', 'tag_referral'],
    }),
    tt('t_bpc_4', 4, 'Schedule the 12-month home anniversary', {
      desc: 'Set the anniversary touch and add {{Client Name}} to the annual home value report.',
      rule: due('stage_entered', 'after', 3, 'weeks'), priority: 'pr_low', roleId: 'role_ops',
      category: 'cat_followup', hours: 0.25,
    }),
  ],
)

/** A draft revision sitting alongside the published Listing Prep template. */
const sellerListingPrepDraft: StageTemplate = {
  ...sellerListingPrep,
  id: 'tpl_sel_listing_prep_draft',
  name: 'Seller · Listing Prep',
  version: 8,
  status: 'draft',
  publishedAt: null,
  updatedAt: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
  updatedBy: 'tm_priya',
  tasks: [
    ...sellerListingPrep.tasks.map((t) =>
      t.id === 't_slp_2'
        ? { ...t, dueRule: { ...t.dueRule, amount: 1 }, priorityId: 'pr_urgent' }
        : t,
    ),
    tt('t_slp_8', 8, 'Schedule twilight photography add-on', {
      desc: 'Add twilight exterior photography for {{Property Address}} where the light warrants it.',
      rule: due('photography_date', 'same'), roleId: 'role_marketing', category: 'cat_marketing',
      hours: 0.25, tags: ['tag_vendor', 'tag_luxury'],
      condition: { field: 'listPrice', operator: 'greater_than', value: '1200000' },
    }),
  ],
}

export const stageTemplates: StageTemplate[] = [
  sellerNewLead,
  sellerConsultation,
  sellerPreListing,
  sellerListingPrep,
  sellerListingPrepDraft,
  sellerActiveListing,
  sellerOfferContract,
  sellerEscrow,
  sellerClosing,
  sellerPostClose,
  buyerNewLead,
  buyerConsultation,
  buyerPreApproval,
  buyerAgreement,
  buyerHomeSearch,
  buyerOffer,
  buyerUnderContract,
  buyerInspections,
  buyerClosing,
  buyerPostClose,
]
