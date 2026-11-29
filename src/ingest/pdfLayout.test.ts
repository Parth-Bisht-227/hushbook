// Synthetic layouts (positions modelled on real statement shapes, every value made up) that pin
// down how different banks place their text. Shapes: docs/research/bank-formats.md §7.
import { describe, expect, it } from 'vitest'
import { pdfItemsToRows, type PdfItem } from './pdfLayout'
import { tableToTxns } from './table'

const at = (str: string, x: number, y: number, w = str.length * 5): PdfItem => ({ str, x, y, w })
const read = (pages: PdfItem[][]) => tableToTxns(pdfItemsToRows(pages)).txns
const brief = (pages: PdfItem[][]) => read(pages).map((t) => [t.date, t.direction, t.amount, t.narration])

describe('PDF layouts', () => {
  it('joins a date split over two lines ("10 Aug" above "2026")', () => {
    const page = [
      at('Txn Date', 38, 700, 33), at('Description', 144, 700, 46), at('Debit', 389, 700, 21), at('Credit', 449, 700, 25), at('Balance', 519, 700, 29),
      at('10 Aug', 58, 680, 23), at('2026', 67, 671, 16), at('TO TRANSFER-UPI/DR/600000', 144, 680, 117), at('000001/DEMO CAFE/UPI--', 144, 671, 90),
      at('120.00', 389, 680, 25), at('9,880.00', 519, 680, 38),
      at('11 Aug', 58, 649, 23), at('2026', 67, 640, 16), at('BY TRANSFER-UPI/CR/600000', 144, 649, 117), at('000002/ASHA DEMO/UPI--', 144, 640, 88),
      at('500.00', 453, 649, 25), at('10,380.00', 515, 649, 42),
      at('12 Aug', 58, 618, 23), at('2026', 67, 609, 16), at('ATM WDL-ATM CASH DEMO--', 144, 618, 92), at('1,000.00', 376, 618, 38), at('9,380.00', 519, 618, 38),
      at('**This is a computer generated statement.', 44, 30),
    ]
    expect(brief([page])).toEqual([
      ['2026-08-10', 'debit', 120, 'TO TRANSFER-UPI/DR/600000000001/DEMO CAFE/UPI--'],
      ['2026-08-11', 'credit', 500, 'BY TRANSFER-UPI/CR/600000000002/ASHA DEMO/UPI--'],
      ['2026-08-12', 'debit', 1000, 'ATM WDL-ATM CASH DEMO--'],
    ])
  })

  it('keeps narration printed above the dated line, with the header on page 1 only', () => {
    const page1 = [
      at('Tran Date', 40, 700), at('Particulars', 203, 700), at('Debit', 339, 700), at('Credit', 400, 700), at('Balance', 473, 700),
      at('OPENING BALANCE', 132, 680), at('10000.00', 490, 680),
      at('NEFT/AB123456/DEMO EMPLOYER', 132, 658), at('01-08-2026', 39, 649), at('PVT LTD/SALARY', 132, 649), at('5000.00', 407, 649), at('15000.00', 490, 649),
      at('01-08-2026', 39, 636), at('UPI/P2M/600000000003/DEMO CAFE', 132, 636), at('120.00', 351, 636), at('14880.00', 490, 636),
      at('UPI/P2A/600000000004/ASHA DEMO/', 132, 623), at('02-08-2026', 39, 614), at('rent', 132, 614), at('4000.00', 344, 614), at('10880.00', 490, 614),
      at('TRANSACTION TOTAL', 132, 590), at('4120.00', 344, 590), at('5000.00', 407, 590),
    ]
    const page2 = [
      at('SAMPLE - SYNTHETIC DATA', 30, 824),
      at('IMPS/600000000005/MEENA DEMO', 132, 798), at('03-08-2026', 39, 789), at('/home', 132, 789), at('2000.00', 407, 789), at('12880.00', 490, 789),
    ]
    expect(brief([page1, page2])).toEqual([
      ['2026-08-01', 'credit', 5000, 'NEFT/AB123456/DEMO EMPLOYER PVT LTD/SALARY'],
      ['2026-08-01', 'debit', 120, 'UPI/P2M/600000000003/DEMO CAFE'],
      ['2026-08-02', 'debit', 4000, 'UPI/P2A/600000000004/ASHA DEMO/rent'],
      ['2026-08-03', 'credit', 2000, 'IMPS/600000000005/MEENA DEMO/home'],
    ])
  })

  it('follows wrapped lines at a wide pitch (17pt) and drops the footer', () => {
    const page = [
      at('Date', 40, 720), at('Narration', 153, 720), at('Withdrawal Amt.', 405, 720), at('Deposit Amt.', 491, 720), at('Closing Balance', 564, 720),
      at('01/08/26', 34, 700), at('NEFT CR-AB123456-DEMO EMPLOYER PVT', 68, 700), at('LTD-ASHA DEMO', 68, 682.6), at('5,000.00', 500, 700, 40), at('15,000.00', 575, 700, 45),
      at('02/08/26', 34, 665.2), at('UPI-DEMO CAFE-democafe@okdemo-AB0000000-', 68, 665.2), at('UPI', 68, 647.8), at('120.00', 430, 665.2, 30), at('14,880.00', 575, 665.2, 45),
      at('03/08/26', 34, 630.4), at('ATW-DEMO0042-CHENNAI', 68, 630.4), at('1,000.00', 420, 630.4, 40), at('13,880.00', 575, 630.4, 45),
      at('DEMO BANK LIMITED', 28, 40),
    ]
    expect(brief([page])).toEqual([
      ['2026-08-01', 'credit', 5000, 'NEFT CR-AB123456-DEMO EMPLOYER PVT LTD-ASHA DEMO'],
      ['2026-08-02', 'debit', 120, 'UPI-DEMO CAFE-democafe@okdemo-AB0000000-UPI'],
      ['2026-08-03', 'debit', 1000, 'ATW-DEMO0042-CHENNAI'],
    ])
  })

  it('keeps a wrapped line in the narration when it starts where narrations start', () => {
    // the short second lines sit nearer "Transaction Id" than "Remarks"; one of them is a date
    const page = [
      at('S.No', 62, 520), at('Date', 105, 520), at('Transaction Id', 143, 520), at('Remarks', 285, 520), at('Amount(Rs.)', 414, 520), at('Balance(Rs.)', 486, 520),
      at('1', 69, 500), at('01/08/2026', 93, 500), at('S00000001', 148, 500, 45), at('UPIAR/600000000001/DR/DEMO CAFE/AB/demo', 202, 500), at('cafe@okdemo', 202, 491),
      at('120.00 (Dr)', 420, 500), at('9880.00 (Cr)', 490, 500),
      at('2', 69, 476), at('02/08/2026', 93, 476), at('S00000002', 148, 476, 45), at('UPIAB/600000000002/CR/ASHA DEMO/AB/asha', 202, 476), at('demo@okdemo', 202, 467),
      at('500.00 (Cr)', 420, 476), at('10380.00 (Cr)', 485, 476),
      at('3', 69, 452), at('03/08/2026', 93, 452), at('S00000003', 148, 452, 45), at('SMS CHARGES 01-07-2026 TO', 202, 452), at('30-09-2026', 202, 443),
      at('17.70 (Dr)', 425, 452), at('10362.30 (Cr)', 485, 452),
    ]
    expect(read([page]).map((t) => [t.narration, t.refColumn])).toEqual([
      ['UPIAR/600000000001/DR/DEMO CAFE/AB/democafe@okdemo', 'S00000001'],
      ['UPIAB/600000000002/CR/ASHA DEMO/AB/ashademo@okdemo', 'S00000002'],
      ['SMS CHARGES 01-07-2026 TO 30-09-2026', 'S00000003'],
    ])
  })

  it('infers the columns when only "Balance" is in the header', () => {
    const page = [
      at('Balance', 519, 720),
      at('01/08/2026', 34, 700), at('01/08/2026', 88, 700), at('NEFT-AB123456-DEMO EMPLOYER', 142, 700), at('-', 285, 700), at('-', 415, 700), at('5,000.00', 445, 700), at('15,000.00', 515, 700),
      at('01/08/2026', 34, 685), at('01/08/2026', 88, 685), at('WDL TFR UPI/DR/600000000002/', 142, 685), at('DEMO CAFE/UPI', 142, 676), at('-', 285, 685),
      at('120.00', 390, 685), at('-', 480, 685), at('14,880.00', 515, 685),
      at('02/08/2026', 34, 661), at('02/08/2026', 88, 661), at('ATM WDL/600000000003/DEMO', 142, 661), at('-', 285, 661), at('1,000.00', 380, 661), at('-', 480, 661), at('13,880.00', 515, 661),
      at('03/08/2026', 34, 646), at('03/08/2026', 88, 646), at('UPI/CR/600000000004/ASHA DEMO', 142, 646), at('-', 285, 646), at('-', 415, 646), at('500.00', 455, 646), at('14,380.00', 515, 646),
    ]
    expect(read([page]).map((t) => [t.date, t.direction, t.amount, t.balance, t.narration, t.refColumn])).toEqual([
      ['2026-08-01', 'credit', 5000, 15000, 'NEFT-AB123456-DEMO EMPLOYER', null],
      ['2026-08-01', 'debit', 120, 14880, 'WDL TFR UPI/DR/600000000002/DEMO CAFE/UPI', null],
      ['2026-08-02', 'debit', 1000, 13880, 'ATM WDL/600000000003/DEMO', null],
      ['2026-08-03', 'credit', 500, 14380, 'UPI/CR/600000000004/ASHA DEMO', null],
    ])
  })

  it('reads a "Date and / Time" header with the time printed under the date', () => {
    const page = [
      at('Date and', 30, 700), at('Value Date', 84, 700), at('Transaction Details', 140, 700), at('Ref/Cheque', 288, 700), at('Withdrawals', 362, 700), at('Deposits', 434, 700), at('Balance', 510, 700),
      at('Time', 30, 691), at('No.', 288, 691), at('(INR)', 370, 691), at('(INR)', 442, 691), at('(INR)', 510, 691),
      at('01 Aug 26', 30, 670), at('18:22', 30, 661), at('01 Aug 26', 84, 670), at('NEFT-AB123456-DEMO', 140, 670), at('EMPLOYER-SALARY', 140, 661), at('600000000001', 288, 670, 50),
      at('5,000.00', 446, 670, 40), at('15,000.00 CR', 508, 670, 60),
      at('02 Aug 26', 30, 644), at('09:05', 30, 635), at('02 Aug 26', 84, 644), at('UPI/MOB/600000000002/', 140, 644), at('DEMO CAFE/UPI', 140, 635), at('600000000002', 288, 644, 50),
      at('120.00', 394, 644, 30), at('14,880.00 CR', 508, 644, 60),
      at('03 Aug 26', 30, 618), at('20:40', 30, 609), at('03 Aug 26', 84, 618), at('ATM WDL/DEMO NAGAR', 140, 618), at('600000000003', 288, 618, 50),
      at('1,000.00', 384, 618, 40), at('13,880.00 CR', 508, 618, 60),
    ]
    expect(brief([page])).toEqual([
      ['2026-08-01', 'credit', 5000, 'NEFT-AB123456-DEMO EMPLOYER-SALARY'],
      ['2026-08-02', 'debit', 120, 'UPI/MOB/600000000002/DEMO CAFE/UPI'],
      ['2026-08-03', 'debit', 1000, 'ATM WDL/DEMO NAGAR'],
    ])
  })
})
