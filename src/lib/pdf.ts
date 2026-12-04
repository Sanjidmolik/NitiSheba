import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import type { Agreement, CaseMessage, Dispute, EvidenceFile, Payment, Settlement } from '../types';

function addHeader(doc: jsPDF, docType: string, serial: string): number {
  doc.setFillColor(15, 76, 58);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('NITISHEBA (Bangladesh Tenancy Portal)', 14, 12);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(docType, 14, 19);
  doc.text(`Ref: ${serial}`, 196, 19, { align: 'right' });

  doc.setTextColor(17, 24, 39);
  return 36;
}

function addFooter(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setDrawColor(229, 226, 220);
    doc.line(14, 280, 196, 280);
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(
      `Generated via NitiSheba Portal | Printed ${new Date().toISOString().slice(0, 10)} | Page ${i} of ${pageCount}`,
      14,
      286
    );
  }
}

export async function downloadAgreementPdf(agr: Agreement): Promise<void> {
  const esc = (value: unknown): string => String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
  const money = (value: number): string => `৳ ${Number(value || 0).toLocaleString('en-BD')}`;
  const date = (value: string): string => {
    if (!value) return '—';
    const parsed = new Date(`${value}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });
  };
  const status = agr.status === 'active' ? 'ACTIVE / কার্যকর'
    : agr.status === 'pending_tenant' ? 'AWAITING TENANT / ভাড়াটিয়ার সম্মতির অপেক্ষায়'
    : agr.status.toUpperCase().replace(/_/g, ' ');
  const landlord = esc(agr.landlord_name || 'Not provided');
  const tenant = esc(agr.tenant_name || 'Not provided');
  const property = esc(agr.property_title || 'Rental property');
  const address = [agr.property_address, agr.property_area, agr.property_district].filter(Boolean).map(esc).join(', ') || 'Not provided';
  const unit = esc(agr.property_unit || 'Not specified');
  const special = agr.special_clauses?.trim() ? esc(agr.special_clauses).replace(/\n/g, '<br>') : 'None / নেই';
  const utility = esc(agr.utility_terms || 'Not specified').replace(/\n/g, '<br>');
  const agreementType = agr.agreement_type === 'residential' ? 'Residential / আবাসিক' : 'Commercial / বাণিজ্যিক';
  const generated = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' });

  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:fixed;left:0;top:0;width:794px;z-index:2147483647;background:#fff;pointer-events:none;';
  host.innerHTML = `
    <style>
      @font-face { font-family: 'NitiBengali'; src: url('/fonts/NotoSansBengali-Regular.ttf') format('truetype'); font-weight: 100 900; }
      .ns-paper { box-sizing:border-box; width:794px; padding:30px 44px 34px; color:#202a27; background:#fff; font-family:Arial,'NitiBengali',sans-serif; font-size:11px; line-height:1.38; }
      .ns-paper * { box-sizing:border-box; }
      .ns-topline { height:5px; background:#0f4c3a; margin:-30px -44px 15px; }
      .ns-brand { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1.5px solid #0f4c3a; padding-bottom:9px; }
      .ns-brandname { color:#0f4c3a; font-size:19px; font-weight:800; letter-spacing:.5px; }
      .ns-brandbn { font-family:'NitiBengali',sans-serif; color:#0f4c3a; font-size:11px; font-weight:700; }
      .ns-brandnote { text-align:right; color:#68736e; font-size:8px; line-height:1.35; }
      .ns-title { text-align:center; padding:14px 0 10px; }
      .ns-title h1 { margin:0; color:#163f32; font-family:Georgia,serif; font-size:18px; letter-spacing:.5px; }
      .ns-title h2 { margin:4px 0 0; font-family:'NitiBengali',sans-serif; color:#163f32; font-size:16px; }
      .ns-title p { margin:4px 0 0; color:#6a756f; font-size:9px; }
      .ns-meta { display:flex; justify-content:space-between; gap:10px; padding:7px 9px; background:#f2f6f3; border:1px solid #dce7df; border-radius:4px; font-size:9px; }
      .ns-meta b { color:#164b39; }
      .ns-intro { margin:11px 0; text-align:justify; }
      .ns-section { margin:10px 0 0; }
      .ns-section h3 { margin:0 0 5px; padding:5px 7px; background:#edf3ef; border-left:3px solid #0f4c3a; color:#174a38; font-size:10px; }
      .ns-section h3 span { font-family:'NitiBengali',sans-serif; font-weight:500; color:#50655b; margin-left:4px; }
      .ns-grid { width:100%; border-collapse:collapse; }
      .ns-grid td { border:1px solid #dce3de; padding:4px 7px; vertical-align:top; }
      .ns-grid td:first-child { width:34%; background:#fafcfb; color:#526159; font-weight:700; }
      .ns-bn { display:block; font-family:'NitiBengali',sans-serif; color:#62736a; font-size:9px; font-weight:400; }
      .ns-clause { margin:5px 0; padding:0 0 5px; border-bottom:1px solid #edf0ed; }
      .ns-clause b { color:#174a38; }
      .ns-clause .bn { display:block; font-family:'NitiBengali',sans-serif; color:#4d5e55; margin-top:2px; }
      .ns-special { border:1px solid #dce3de; padding:7px 9px; min-height:30px; border-radius:3px; }
      .ns-signintro { margin:10px 0 6px; text-align:justify; }
      .ns-signatures { display:grid; grid-template-columns:1fr 1fr; gap:18px 18px; margin-top:14px; }
      .ns-sign { border-top:1px solid #67766d; padding-top:5px; min-height:54px; }
      .ns-sign strong { display:block; color:#174a38; }
      .ns-witness { margin-top:12px; padding-top:7px; border-top:1px dashed #cbd5ce; }
      .ns-witness h4 { margin:0 0 8px; color:#174a38; font-size:10px; }
      .ns-witnessgrid { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
      .ns-witnessline { border-bottom:1px solid #9aa69e; height:27px; }
      .ns-disclaimer { margin-top:13px; padding:7px 9px; background:#fbf8ef; border:1px solid #e7dfc9; color:#665c43; font-size:8px; }
      .ns-disclaimer .bn { display:block; font-family:'NitiBengali',sans-serif; margin-top:3px; }
      .ns-small { color:#77827b; font-size:8px; }
    </style>
    <article class="ns-paper">
      <div class="ns-topline"></div>
      <header class="ns-brand">
        <div><div class="ns-brandname">NITISHEBA</div><div class="ns-brandbn">নীতিসেবা · বাংলাদেশ ভাড়াটিয়া-ভূমিমালিক সেবা</div></div>
        <div class="ns-brandnote">TENANCY DOCUMENT<br>ডিজিটাল ভাড়া চুক্তিপত্র<br><b>Private Agreement Record</b></div>
      </header>
      <div class="ns-title">
        <h1>RESIDENTIAL TENANCY AGREEMENT</h1>
        <h2>বাসা ভাড়ার চুক্তিপত্র</h2>
        <p>${agreementType} · Generated on ${generated}</p>
      </div>
      <div class="ns-meta"><span><b>Agreement Ref / চুক্তি নং:</b> ${esc(agr.agreement_code)}</span><span><b>Status / অবস্থা:</b> ${esc(status)}</span></div>
      <p class="ns-intro">This agreement records the rental terms mutually entered into by the landlord and tenant identified below for the property described in this document. The parties should review every detail before signing.<br><span class="ns-bn">এই চুক্তিপত্রে নিম্নে উল্লিখিত বাড়িওয়ালা ও ভাড়াটিয়ার মধ্যে নির্ধারিত ভাড়ার শর্তাবলি লিপিবদ্ধ করা হলো। স্বাক্ষরের আগে উভয় পক্ষ সব তথ্য ও শর্ত যাচাই করবেন।</span></p>
      <section class="ns-section"><h3>1. PARTIES TO THE AGREEMENT <span>চুক্তির পক্ষসমূহ</span></h3>
        <table class="ns-grid"><tr><td>Landlord / বাড়িওয়ালা<span class="ns-bn">Name / নাম</span></td><td><b>${landlord}</b><br>${esc(agr.landlord_email || '')}${agr.landlord_phone ? `<br>${esc(agr.landlord_phone)}` : ''}</td></tr><tr><td>Tenant / ভাড়াটিয়া<span class="ns-bn">Name / নাম</span></td><td><b>${tenant}</b><br>${esc(agr.tenant_email || '')}${agr.tenant_phone ? `<br>${esc(agr.tenant_phone)}` : ''}</td></tr></table>
      </section>
      <section class="ns-section"><h3>2. RENTED PROPERTY <span>ভাড়াকৃত সম্পত্তির বিবরণ</span></h3>
        <table class="ns-grid"><tr><td>Property / সম্পত্তি</td><td>${property}</td></tr><tr><td>Unit / বাসা বা ইউনিট</td><td>${unit}</td></tr><tr><td>Full Address / পূর্ণ ঠিকানা</td><td>${address}</td></tr>${agr.floor_area_sqft ? `<tr><td>Floor Area / আয়তন</td><td>${Number(agr.floor_area_sqft).toLocaleString('en-BD')} sq. ft.</td></tr>` : ''}</table>
      </section>
      <section class="ns-section"><h3>3. RENTAL & FINANCIAL TERMS <span>ভাড়া ও আর্থিক শর্তাবলি</span></h3>
        <table class="ns-grid"><tr><td>Tenancy Period / ভাড়ার মেয়াদ</td><td>${date(agr.start_date)} to ${date(agr.end_date)}<span class="ns-bn">${date(agr.start_date)} থেকে ${date(agr.end_date)} পর্যন্ত</span></td></tr><tr><td>Monthly Rent / মাসিক ভাড়া</td><td><b>${money(agr.monthly_rent_bdt)}</b></td></tr><tr><td>Security Deposit / জামানত</td><td>${money(agr.security_deposit_bdt)}</td></tr><tr><td>Service Charge / সেবা চার্জ</td><td>${money(agr.service_charge_bdt)}</td></tr><tr><td>Rent Due Date / ভাড়া প্রদানের তারিখ</td><td>On or before the ${agr.rent_due_day}${ordinalSuffix(agr.rent_due_day)} day of each month<br><span class="ns-bn">প্রতি মাসের ${agr.rent_due_day} তারিখের মধ্যে</span></td></tr><tr><td>Notice Period / নোটিশের সময়</td><td>${agr.notice_period_days} days / ${agr.notice_period_days} দিন</td></tr><tr><td>Annual Rent Increase / বার্ষিক ভাড়া বৃদ্ধি</td><td>${agr.annual_increment_pct}% (as recorded in this agreement)</td></tr></table>
      </section>
      <section class="ns-section"><h3>4. UTILITIES & BILLING <span>ইউটিলিটি ও বিল পরিশোধ</span></h3><div class="ns-special">${utility}</div></section>
      <section class="ns-section"><h3>5. AGREED SPECIAL CONDITIONS <span>বিশেষভাবে সম্মত শর্তাবলি</span></h3><div class="ns-special">${special}</div></section>
      <section class="ns-section"><h3>6. ACKNOWLEDGEMENT & CONFIRMATION <span>স্বীকৃতি ও সম্মতি</span></h3>
        <div class="ns-clause"><b>6.1 Review of terms.</b> Both parties confirm that they have had the opportunity to read and review the terms recorded above before accepting this agreement.<span class="bn">উভয় পক্ষ উপরে উল্লেখিত শর্তাবলি পড়ে ও যাচাই করে সম্মতি প্রদান করবেন।</span></div>
        <div class="ns-clause"><b>6.2 Changes.</b> Any change to the recorded terms should be made in writing and acknowledged by both parties.<span class="bn">চুক্তির কোনো পরিবর্তন লিখিতভাবে করে উভয় পক্ষের সম্মতি গ্রহণ করা উচিত।</span></div>
        <div class="ns-clause"><b>6.3 Copies.</b> Each party should retain a copy of the final agreed document for their records.<span class="bn">উভয় পক্ষ নিজ নিজ সংরক্ষণের জন্য চূড়ান্ত চুক্তিপত্রের একটি কপি রাখবেন।</span></div>
      </section>
      <p class="ns-signintro">IN WITNESS WHEREOF, the parties indicate their agreement to the terms by signing below.<br><span class="ns-bn">উপরোক্ত শর্তাবলিতে সম্মতি জানিয়ে উভয় পক্ষ নিচে স্বাক্ষর করবেন।</span></p>
      <div class="ns-signatures"><div class="ns-sign"><strong>Landlord Signature / বাড়িওয়ালার স্বাক্ষর</strong>Name: ${landlord}<br>Date: __________________</div><div class="ns-sign"><strong>Tenant Signature / ভাড়াটিয়ার স্বাক্ষর</strong>Name: ${tenant}<br>Date: __________________</div></div>
      <div class="ns-witness"><h4>WITNESSES / সাক্ষীগণ</h4><div class="ns-witnessgrid"><div><div class="ns-witnessline"></div><div class="ns-small">Witness 1: Name, signature & date / সাক্ষী ১</div></div><div><div class="ns-witnessline"></div><div class="ns-small">Witness 2: Name, signature & date / সাক্ষী ২</div></div></div></div>
      <div class="ns-disclaimer"><b>IMPORTANT NOTICE:</b> This is a privately generated agreement record from NitiSheba, not a government-issued form, stamp paper, or legal opinion. The parties are responsible for checking applicable legal, stamp-duty, registration and other requirements before relying on or signing it.<span class="bn"><b>গুরুত্বপূর্ণ নোট:</b> এটি নীতিসেবা থেকে তৈরি একটি ব্যক্তিগত চুক্তির নথি; এটি সরকারি ফরম, স্ট্যাম্প পেপার বা আইনি মতামত নয়। স্বাক্ষর বা ব্যবহারের আগে প্রযোজ্য আইন, স্ট্যাম্প শুল্ক, নিবন্ধন ও অন্যান্য প্রয়োজনীয়তা যাচাই করুন।</span></div>
      <p class="ns-small" style="text-align:center;margin-top:20px">Generated by NitiSheba · ${esc(agr.agreement_code)} · Landlord confirmation: ${agr.landlord_confirmed ? 'Confirmed' : 'Pending'} · Tenant confirmation: ${agr.tenant_confirmed ? 'Confirmed' : 'Pending'}</p>
    </article>`;

  function ordinalSuffix(day: number): string {
    if (day % 100 >= 11 && day % 100 <= 13) return 'th';
    return day % 10 === 1 ? 'st' : day % 10 === 2 ? 'nd' : day % 10 === 3 ? 'rd' : 'th';
  }

  document.body.appendChild(host);
  try {
    await document.fonts.load('14px NitiBengali');
    await document.fonts.ready;
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    const canvas = await html2canvas(host, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      width: 794,
      windowWidth: 794,
    });
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    // Trim any empty trailing canvas area so the PDF never gets a blank final page.
    const scan = document.createElement('canvas');
    scan.width = 24;
    scan.height = canvas.height;
    const scanContext = scan.getContext('2d', { willReadFrequently: true });
    if (!scanContext) throw new Error('Unable to inspect agreement page boundaries.');
    scanContext.drawImage(canvas, 0, 0, scan.width, canvas.height);
    const pixels = scanContext.getImageData(0, 0, scan.width, canvas.height).data;
    let lastContentY = canvas.height - 1;
    while (lastContentY > 0) {
      let hasContent = false;
      for (let x = 0; x < scan.width; x++) {
        const offset = (lastContentY * scan.width + x) * 4;
        if (pixels[offset] < 248 || pixels[offset + 1] < 248 || pixels[offset + 2] < 248) { hasContent = true; break; }
      }
      if (hasContent) break;
      lastContentY--;
    }
    const contentHeight = Math.min(canvas.height, lastContentY + Math.round(36 * (canvas.width / 794)));
    const renderScale = canvas.width / 794;
    const hostRect = host.getBoundingClientRect();

    // Capture complete content boundaries so the agreement is fitted into
    // no more than two A4 pages without clipping the last section.
    const breakSelectors = [
      '.ns-section h3', '.ns-grid tr', '.ns-clause', '.ns-special',
      '.ns-signintro', '.ns-signatures', '.ns-witness', '.ns-disclaimer',
      '.ns-paper > p'
    ].join(',');

    const safeBreaks = Array.from(host.querySelectorAll<HTMLElement>(breakSelectors))
      .flatMap((element) => {
        const rect = element.getBoundingClientRect();
        return [
          Math.round((rect.top - hostRect.top) * renderScale),
          Math.round((rect.bottom - hostRect.top) * renderScale)
        ];
      })
      .filter((position) => position > 0 && position < contentHeight)
      .sort((a, b) => a - b)
      .filter((position, index, values) => index === 0 || position !== values[index - 1]);

    // Two A4 pages, with a little room reserved for the footer.
    const maxPageHeightMm = 270;
    // Choose a balanced split near the middle, preferably between complete
    // content blocks. This keeps both page images within the printable height.
    let splitY = contentHeight;
    if (contentHeight * 210 / canvas.width > maxPageHeightMm) {
      const idealSplit = contentHeight / 2;
      const safeCandidates = safeBreaks.filter(
        (position) => position > contentHeight * 0.45 && position < contentHeight * 0.55
      );
      splitY = safeCandidates.length
        ? safeCandidates.reduce((best, position) =>
            Math.abs(position - idealSplit) < Math.abs(best - idealSplit) ? position : best
          )
        : Math.round(idealSplit);
    }

    const largestSliceHeight = Math.max(splitY, contentHeight - splitY);
    // Scale only as much as needed to fit the longer of the two pages.
    const imageWidthMm = Math.min(
      210,
      maxPageHeightMm * canvas.width / largestSliceHeight
    );

    const slices = [
      { start: 0, end: splitY },
      ...(splitY < contentHeight ? [{ start: splitY, end: contentHeight }] : [])
    ];

    const pageCount = slices.length;
    for (let page = 0; page < pageCount; page++) {
      const { start: sourceY, end: nextY } = slices[page];
      const sliceHeight = nextY - sourceY;
      if (sliceHeight <= 0) continue;

      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = sliceHeight;
      const context = pageCanvas.getContext('2d');
      if (!context) throw new Error('Unable to prepare the agreement PDF page.');

      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
      context.drawImage(canvas, 0, sourceY, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);

      if (page > 0) pdf.addPage();

      const imageHeightMm = sliceHeight * imageWidthMm / canvas.width;
      const leftMm = (210 - imageWidthMm) / 2;
      pdf.addImage(
        pageCanvas.toDataURL('image/jpeg', 0.95),
        'JPEG',
        leftMm,
        5,
        imageWidthMm,
        imageHeightMm,
        undefined,
        'FAST'
      );

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(110, 120, 114);
      pdf.text(
        `NitiSheba · ${agr.agreement_code} · Page ${page + 1} of ${pageCount}`,
        105,
        286,
        { align: 'center' }
      );
    }

    pdf.save(`${agr.agreement_code}.pdf`);
  } finally {
    host.remove();
  }
}


export function downloadReceiptPdf(pay: Payment): void {
  const doc = new jsPDF();
  let y = addHeader(doc, 'OFFICIAL RENT PAYMENT RECEIPT', pay.receipt_number);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('RENT & UTILITY PAYMENT RECEIPT', 14, y);
  y += 9;

  const total = pay.amount_bdt + pay.utility_amount_bdt;
  const rows: Array<[string, string]> = [
    ['Receipt Number', pay.receipt_number],
    ['Verification Status', pay.status.toUpperCase()],
    ['Agreement Code', pay.agreement_code || `#${pay.agreement_id}`],
    ['Property', `${pay.property_title || ''} (${pay.property_unit || ''})`],
    ['Tenant', pay.tenant_name || ''],
    ['Landlord', pay.landlord_name || ''],
    ['Billing Month', pay.billing_month],
    ['Payment Date', pay.payment_date],
    ['Payment Channel', pay.payment_method.replace('_', ' ').toUpperCase()],
    ['Base Rent Paid', `BDT ${pay.amount_bdt.toLocaleString()}`],
    ['Utilities / Service Paid', `BDT ${pay.utility_amount_bdt.toLocaleString()}`],
    ['Total Amount Recorded', `BDT ${total.toLocaleString()}`],
    ['Reference / TrxID', pay.reference_note || 'N/A'],
    ['Recorded By', pay.recorded_by_name || ''],
  ];

  doc.setFontSize(10);
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${label}:`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(String(value), 70, y);
    y += 7.5;
  }

  y += 8;
  doc.setDrawColor(15, 76, 58);
  doc.rect(14, y, 182, 20);
  doc.setFontSize(9);
  doc.text(
    'Note: This receipt documents a rent payment recorded on NitiSheba. Verification confirms landlord acknowledgment of the recorded amount.',
    18,
    y + 8,
    { maxWidth: 174 }
  );

  addFooter(doc);
  doc.save(`${pay.receipt_number}.pdf`);
}

export function downloadDisputeSummaryPdf(
  dispute: Dispute,
  messages: CaseMessage[],
  evidence: EvidenceFile[]
): void {
  const doc = new jsPDF();
  let y = addHeader(doc, 'DISPUTE CASE DOSSIER SUMMARY', dispute.case_number);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(dispute.title, 14, y, { maxWidth: 182 });
  y += 10;

  doc.setFontSize(10);
  const meta: Array<[string, string]> = [
    ['Case Number', dispute.case_number],
    ['Status', dispute.status.replace(/_/g, ' ').toUpperCase()],
    ['Category', dispute.category.replace(/_/g, ' ').toUpperCase()],
    ['Filed By', `${dispute.filed_by_name || ''} (${dispute.filed_by_role || ''})`],
    ['Respondent', `${dispute.respondent_name || ''} (${dispute.respondent_role || ''})`],
    ['Assigned Mediator', dispute.mediator_name || 'Not yet assigned'],
    ['Claimed Amount', `BDT ${dispute.claimed_amount_bdt.toLocaleString()}`],
    ['Linked Agreement', dispute.agreement_code || 'Standalone Case'],
  ];

  for (const [k, v] of meta) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${k}:`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 64, y);
    y += 6.5;
  }

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.text('Case Description:', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  const descLines = doc.splitTextToSize(dispute.description, 182);
  doc.text(descLines, 14, y);
  y += descLines.length * 5.2 + 6;

  doc.setFont('helvetica', 'bold');
  doc.text(`Evidence Manifest (${evidence.length} files):`, 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  if (evidence.length === 0) {
    doc.text('No evidence files uploaded.', 14, y);
    y += 7;
  } else {
    for (const ev of evidence) {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.text(`- ${ev.original_filename} (${Math.round(ev.file_size_bytes / 1024)} KB) by ${ev.uploaded_by_name || ''}`, 16, y);
      y += 6;
    }
  }

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.text(`Chronological Log (${messages.length} entries):`, 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  for (const msg of messages) {
    if (y > 258) {
      doc.addPage();
      y = 20;
    }
    const header = `[${msg.created_at.slice(0, 16).replace('T', ' ')}] ${msg.sender_name} (${msg.sender_role}):`;
    doc.setFont('helvetica', 'bold');
    doc.text(header, 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    const bodyLines = doc.splitTextToSize(msg.body, 178);
    doc.text(bodyLines, 16, y);
    y += bodyLines.length * 5 + 3;
  }

  addFooter(doc);
  doc.save(`${dispute.case_number}-Summary.pdf`);
}

export function downloadSettlementPdf(dispute: Dispute, settlement: Settlement): void {
  const doc = new jsPDF();
  let y = addHeader(doc, 'ONLINE MEDIATION SETTLEMENT CERTIFICATE', dispute.case_number);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('RECORD OF MEDIATED SETTLEMENT', 14, y);
  y += 9;

  doc.setFontSize(10);
  const rows: Array<[string, string]> = [
    ['Case Number', dispute.case_number],
    ['Case Title', dispute.title],
    ['Complainant', dispute.filed_by_name || ''],
    ['Respondent', dispute.respondent_name || ''],
    ['Verified Mediator', settlement.mediator_name || dispute.mediator_name || ''],
    ['Agreed Financial Adjustment', `BDT ${settlement.compensation_bdt.toLocaleString()}`],
    ['Compliance Deadline', settlement.compliance_deadline],
    ['Tenant Acceptance', settlement.tenant_accepted ? 'ACCEPTED' : 'Pending'],
    ['Landlord Acceptance', settlement.landlord_accepted ? 'ACCEPTED' : 'Pending'],
    ['Finalized At', settlement.finalized_at ? settlement.finalized_at.slice(0, 16).replace('T', ' ') : 'Pending Dual Acceptance'],
  ];

  for (const [k, v] of rows) {
    doc.setFont('helvetica', 'bold');
    doc.text(`${k}:`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(v, 72, y);
    y += 7;
  }

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.text('Mediation Outcome Summary:', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  const sumLines = doc.splitTextToSize(settlement.summary, 182);
  doc.text(sumLines, 14, y);
  y += sumLines.length * 5.5 + 6;

  doc.setFont('helvetica', 'bold');
  doc.text('Agreed Settlement Clauses:', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  const termLines = doc.splitTextToSize(settlement.agreed_terms, 182);
  doc.text(termLines, 14, y);

  addFooter(doc);
  doc.save(`${dispute.case_number}-Settlement.pdf`);
}

export function downloadRentHistoryReportPdf(payments: Payment[], ownerName?: string): void {
  const doc = new jsPDF();
  let y = addHeader(doc, 'RENT LEDGER & PAYMENT HISTORY REPORT', `RPT-${new Date().toISOString().slice(0, 10)}`);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('RENT PAYMENT HISTORY STATEMENT (LEDGER RECORD ONLY)', 14, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (ownerName) {
    doc.text(`Account Holder: ${ownerName}`, 14, y);
    y += 6;
  }
  const totalBase = payments.reduce((sum, p) => sum + p.amount_bdt, 0);
  const totalUtil = payments.reduce((sum, p) => sum + p.utility_amount_bdt, 0);
  doc.text(
    `Entries: ${payments.length}  |  Base Rent Recorded: BDT ${totalBase.toLocaleString()}  |  Utilities: BDT ${totalUtil.toLocaleString()}`,
    14,
    y
  );
  y += 8;

  doc.setDrawColor(229, 226, 220);
  doc.line(14, y, 196, y);
  y += 6;

  doc.setFontSize(8.5);
  for (const p of payments) {
    if (y > 265) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(`${p.receipt_number}  [${p.billing_month}]  ${p.status.toUpperCase()}`, 14, y);
    doc.setFont('helvetica', 'normal');
    doc.text(`BDT ${(p.amount_bdt + p.utility_amount_bdt).toLocaleString()}`, 196, y, { align: 'right' });
    y += 4.5;
    doc.text(
      `${p.property_title || ''} (${p.agreement_code || ''}) — Method: ${p.payment_method.replace('_', ' ')} on ${p.payment_date}`,
      14,
      y,
      { maxWidth: 182 }
    );
    y += 6.5;
  }

  addFooter(doc);
  doc.save(`NitiSheba-Rent-History-${new Date().toISOString().slice(0, 10)}.pdf`);
}
