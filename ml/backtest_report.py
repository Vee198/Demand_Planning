"""สร้างรายงาน Backtest แบบ Excel — "AI ทำนายแล้วของจริงออกมาเป็นยังไง"

รัน:  python backtest_report.py            (ต้องมี bt_final.pkl จาก run_backtest.py ก่อน)
ผลลัพธ์: DP_Backtest_Report.xlsx

หลักการที่ยึด (กฎเจ้าของ "ทุกอย่างต้องมีที่มาที่ไป"):
  ทุกตัวเลขสรุปในไฟล์นี้เป็น "สูตร Excel" ที่ชี้กลับไปชีต "ข้อมูลดิบ" ไม่ใช่ตัวเลขตายที่ Python คิดมาให้
  → กดดับเบิลคลิกเซลล์ไหนก็เห็นว่ามาจากแถวไหนบ้าง · กรองชีตข้อมูลดิบเองแล้วตัวเลขก็ยังตรง
"""
import pandas as pd, numpy as np, os, json, datetime as dt
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.chart import BarChart, ScatterChart, LineChart, Reference, Series
from openpyxl.chart.marker import Marker
from openpyxl.formatting.rule import ColorScaleRule
from load import load_df

HERE = os.path.dirname(os.path.abspath(__file__))
OUT  = os.path.join(HERE, 'DP_Backtest_Report.xlsx')

# ---------------------------------------------------------------- ธีม
FONT   = 'Tahoma'                 # ฟอนต์มาตรฐานที่มีสระไทยครบบนเครื่อง Windows ทุกเครื่อง
TEAL   = '2EAECA'                 # สีแบรนด์ SLC
INK    = '14343D'
GREY   = '6B7B82'
GOOD   = '1E8E5A'
BAD    = 'C0392B'
BAND   = 'F2FAFC'

H1  = Font(name=FONT, size=16, bold=True, color=INK)
H2  = Font(name=FONT, size=11, bold=True, color='FFFFFF')
TXT = Font(name=FONT, size=10, color=INK)
DIM = Font(name=FONT, size=9,  color=GREY)
BIG = Font(name=FONT, size=22, bold=True, color=TEAL)
BOLD= Font(name=FONT, size=10, bold=True, color=INK)
FILL_H  = PatternFill('solid', fgColor=TEAL)
FILL_B  = PatternFill('solid', fgColor=BAND)
THIN    = Side(style='thin', color='D6E6EA')
BOX     = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)

def head(ws, row, labels, widths=None):
    for i, t in enumerate(labels, start=1):
        c = ws.cell(row=row, column=i, value=t)
        c.font, c.fill, c.border = H2, FILL_H, BOX
        c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    ws.row_dimensions[row].height = 30
    if widths:
        for i, w in enumerate(widths, start=1):
            ws.column_dimensions[get_column_letter(i)].width = w

def put(ws, row, col, val, fmt=None, font=TXT, fill=None, align=None):
    c = ws.cell(row=row, column=col, value=val)
    c.font = font; c.border = BOX
    if fmt:  c.number_format = fmt
    if fill: c.fill = fill
    if align: c.alignment = Alignment(horizontal=align)
    return c

PCT = '0.0%'; NUM = '#,##0'; DEC = '#,##0.00'; X3 = '0.000'

# ---------------------------------------------------------------- ข้อมูล
bt = load_df('bt_final')
bt = bt[bt['seg'] != 'ไม่มีการใช้เลย'].copy()          # กติกาเดียวกับ metrics.json ห้ามต่างกัน
bt['whs']  = bt['key'].str.split('|').str[0]
bt['code'] = bt['key'].str.split('|').str[1]
bt['name'] = bt['name'].fillna('')
bt['cls']  = bt['cls'].fillna('-')
for c in ('y','p50','ml','naive','avg12','q90'):
    bt[c] = pd.to_numeric(bt[c], errors='coerce').fillna(0.0)
bt = bt.sort_values(['origin','y'], ascending=[True, False]).reset_index(drop=True)

ORIGINS = sorted(bt['origin'].unique())
SEGS    = sorted(bt['seg'].dropna().unique())
CLSS    = sorted(bt['cls'].dropna().unique())
N       = len(bt)
R0, R1  = 2, N + 1                                       # ช่วงแถวข้อมูลดิบ

wb = Workbook(); wb.remove(wb.active)

# ================================================================ ชีต 6: ข้อมูลดิบ
raw = wb.create_sheet('ข้อมูลดิบ')
RAWCOLS = ['รอบที่ทำนาย','คลัง','รหัส SLC','ชื่อสินค้า','ชั้น','กลุ่มรูปแบบการใช้',
           'ของจริง','AI ทำนาย','โมเดลล้วน','เดือนก่อนหน้า','AVG 12 เดือน','เพดาน q90',
           'ต่าง (ทำนาย−จริง)','ต่างสัมบูรณ์','ต่างยกกำลังสอง','|ต่าง| ของ AVG12','|ต่าง| ของเดือนก่อน']
head(raw, 1, RAWCOLS, [12,7,15,40,6,20, 12,12,12,13,13,12, 15,13,17,15,17])
vals = bt[['origin','whs','code','name','cls','seg','y','p50','ml','naive','avg12','q90']].to_numpy(object)
for i, r in enumerate(vals):
    rw = i + 2
    for j, v in enumerate(r, start=1):
        c = raw.cell(row=rw, column=j, value=v)
        c.font = TXT
        if j >= 7: c.number_format = NUM
    raw.cell(row=rw, column=13, value=f'=H{rw}-G{rw}').number_format = NUM
    raw.cell(row=rw, column=14, value=f'=ABS(M{rw})').number_format = NUM
    raw.cell(row=rw, column=15, value=f'=M{rw}^2').number_format = '#,##0'
    raw.cell(row=rw, column=16, value=f'=ABS(K{rw}-G{rw})').number_format = NUM
    raw.cell(row=rw, column=17, value=f'=ABS(J{rw}-G{rw})').number_format = NUM
    for j in range(13, 18): raw.cell(row=rw, column=j).font = TXT
raw.freeze_panes = 'D2'
raw.auto_filter.ref = f'A1:Q{R1}'

# ช่วงอ้างอิงแบบสัมบูรณ์ (ใช้ซ้ำทุกชีต)
def rng(col): return f"'ข้อมูลดิบ'!${col}${R0}:${col}${R1}"
G, H, J, K, M_, AB, SQ, AB12, ABN = (rng(c) for c in 'GHJKMNOPQ'.replace('N','N'))
G   = rng('G');  H = rng('H');  J = rng('J');  K = rng('K')
ERR = rng('M');  AB = rng('N'); SQ = rng('O'); AB12 = rng('P'); ABN = rng('Q')
A_  = rng('A');  E_ = rng('E'); F_ = rng('F')

def acc(crit=''):   # Accuracy = 1 − ผลรวม|ต่าง| ÷ ผลรวมของจริง
    if not crit: return f'=1-SUM({AB})/SUM({G})'
    return f'=1-SUMIFS({AB},{crit})/SUMIFS({G},{crit})'
def acc_of(abscol, crit=''):
    if not crit: return f'=1-SUM({abscol})/SUM({G})'
    return f'=1-SUMIFS({abscol},{crit})/SUMIFS({G},{crit})'
def mae(crit=''):
    return f'=SUM({AB})/COUNT({G})' if not crit else f'=SUMIFS({AB},{crit})/COUNTIFS({crit})'
def rmse(crit=''):
    return f'=SQRT(SUM({SQ})/COUNT({G}))' if not crit else f'=SQRT(SUMIFS({SQ},{crit})/COUNTIFS({crit}))'
def bias(crit=''):
    return f'=SUM({ERR})/SUM({G})' if not crit else f'=SUMIFS({ERR},{crit})/SUMIFS({G},{crit})'
def mase(crit=''):
    return (f'=SUM({AB})/SUM({ABN})' if not crit
            else f'=SUMIFS({AB},{crit})/SUMIFS({ABN},{crit})')
def r2(crit=''):
    if not crit: return f'=1-SUM({SQ})/SUMPRODUCT(({G}-AVERAGE({G}))^2)'
    col, val = crit.split(',')
    return (f'=1-SUMIFS({SQ},{crit})/SUMPRODUCT(({col}={val})*({G}-SUMIFS({G},{crit})/COUNTIFS({crit}))^2)')

# ================================================================ ชีต 1: สรุป
s = wb.create_sheet('สรุป', 0)
s.sheet_view.showGridLines = False
for i, w in enumerate([3,26,14,14,14,14,14,14,4], start=1):
    s.column_dimensions[get_column_letter(i)].width = w
s['B2'] = 'รายงานความแม่นยำของ AI พยากรณ์ความต้องการสินค้า'; s['B2'].font = H1
s['B3'] = (f'DP-Forecast · ทดสอบย้อนหลัง {len(ORIGINS)} รอบ ({ORIGINS[0]} – {ORIGINS[-1]}) · '
           f'{bt["key"].nunique():,} SKU · {N:,} คู่ "ทำนาย vs ของจริง"'); s['B3'].font = DIM
s['B4'] = f'สร้างเมื่อ {dt.datetime.now().strftime("%d/%m/%Y %H:%M")} · ที่มา: bt_final.pkl (ผลจาก run_backtest.py)'; s['B4'].font = DIM

s['B6'] = 'ตัวเลขหัวใจ'; s['B6'].font = BOLD
cards = [('ความแม่นยำของ AI', acc(), PCT, 'ของจริง 100 ชิ้น AI ทาย 100 ชิ้น = 100%'),
         ('ของกฎเดิม AVG 12 เดือน', acc_of(AB12), PCT, 'สิ่งที่เว็บ dp ใช้อยู่ทุกวันนี้'),
         ('AI ดีขึ้นกี่จุด', f'=C8-C9', PCT, 'ยิ่งบวกยิ่งดี'),
         ('R² (อธิบายความแปรปรวนได้)', r2(), X3, '1.000 = สมบูรณ์แบบ'),
         ('MASE (เทียบการเดาง่ายสุด)', mase(), X3, 'ต่ำกว่า 1.000 = เก่งกว่าการเดา'),
         ('อคติ (ทายเกิน/ขาด)', bias(), PCT, 'บวก = ทายเกิน · ลบ = ทายขาด')]
r = 8
for label, formula, fmt, note in cards:
    put(s, r, 2, label, font=BOLD, fill=FILL_B)
    c = put(s, r, 3, formula, fmt=fmt, font=Font(name=FONT, size=12, bold=True, color=TEAL), fill=FILL_B, align='center')
    put(s, r, 4, note, font=DIM, fill=FILL_B)
    s.merge_cells(start_row=r, start_column=4, end_row=r, end_column=8)
    r += 1

r += 1
s.cell(row=r, column=2, value='เทียบกับวิธีอื่นทั้งหมด (ข้อมูลชุดเดียวกัน แถวเดียวกัน)').font = BOLD
r += 1
head(s, r, ['', 'วิธีพยากรณ์', 'ความแม่นยำ', 'MAE (ชิ้น/เดือน)', 'RMSE', 'อคติ', 'MASE', 'สรุป'], None)
s.cell(row=r, column=1).fill = PatternFill('solid', fgColor='FFFFFF'); s.cell(row=r, column=1).border = Border()
methods = [
    ('AI (DP-Forecast)', AB, ABN, 'ตัวที่แนะนำให้ใช้'),
    ('เดา "เดือนหน้า = เดือนนี้"', None, None, 'เกณฑ์ขั้นต่ำที่ต้องชนะ'),
    ('AVG 12 เดือน (กฎเดิมในเว็บ dp)', AB12, None, 'ของเดิม'),
]
rr = r + 1
put(s, rr, 2, 'AI (DP-Forecast)', font=BOLD)
put(s, rr, 3, acc(), PCT, font=BOLD, align='center')
put(s, rr, 4, mae(), DEC, align='center'); put(s, rr, 5, rmse(), DEC, align='center')
put(s, rr, 6, bias(), PCT, align='center'); put(s, rr, 7, mase(), X3, align='center')
put(s, rr, 8, 'ตัวที่แนะนำให้ใช้', font=DIM)
rr += 1
put(s, rr, 2, 'เดา "เดือนหน้า = เดือนนี้"')
put(s, rr, 3, acc_of(ABN), PCT, align='center')
put(s, rr, 4, f'=SUM({ABN})/COUNT({G})', DEC, align='center')
put(s, rr, 5, f'=SQRT(SUMPRODUCT(({J}-{G})^2)/COUNT({G}))', DEC, align='center')
put(s, rr, 6, f'=SUM({J})/SUM({G})-1', PCT, align='center')
put(s, rr, 7, 1.0, X3, align='center')
put(s, rr, 8, 'เกณฑ์ขั้นต่ำที่ AI ต้องชนะให้ได้', font=DIM)
rr += 1
put(s, rr, 2, 'AVG 12 เดือน (กฎเดิมในเว็บ dp)')
put(s, rr, 3, acc_of(AB12), PCT, align='center')
put(s, rr, 4, f'=SUM({AB12})/COUNT({G})', DEC, align='center')
put(s, rr, 5, f'=SQRT(SUMPRODUCT(({K}-{G})^2)/COUNT({G}))', DEC, align='center')
put(s, rr, 6, f'=SUM({K})/SUM({G})-1', PCT, align='center')
put(s, rr, 7, f'=SUM({AB12})/SUM({ABN})', X3, align='center')
put(s, rr, 8, 'ของเดิมที่ใช้อยู่วันนี้', font=DIM)

rr += 2
s.cell(row=rr, column=2, value='อ่านยังไง').font = BOLD
notes = [
 'ความแม่นยำ = 1 − (ผลรวมส่วนต่างสัมบูรณ์ ÷ ผลรวมของจริง) — ถ่วงน้ำหนักด้วยปริมาณ ของชิ้นใหญ่จึงมีน้ำหนักมากกว่า',
 'ทุกรอบเทรนใหม่ด้วยข้อมูล "ก่อนเดือนนั้น" เท่านั้น ไม่มีการแอบดูอนาคต',
 'ตัด SKU กลุ่ม "ไม่มีการใช้เลย" ออกแล้ว ไม่งั้นตัวเลขจะสวยแบบหลอกๆ',
 'ตัวเลขทุกช่องเป็นสูตรที่ชี้กลับไปชีต "ข้อมูลดิบ" — กดดูที่มาได้ทุกช่อง',
]
for i, t in enumerate(notes):
    c = s.cell(row=rr + 1 + i, column=2, value='• ' + t); c.font = DIM
    s.merge_cells(start_row=rr + 1 + i, start_column=2, end_row=rr + 1 + i, end_column=8)

# ================================================================ ชีต 2: รายเดือน
mo = wb.create_sheet('รายเดือน')
mo.sheet_view.showGridLines = False
head(mo, 1, ['เดือนที่ทำนาย','จำนวน SKU','ของจริงรวม','AI ทายรวม','ความแม่นยำ AI',
             'ความแม่นยำ AVG12','ดีขึ้น (จุด)','MAE','RMSE','อคติ','R²'],
     [14,11,14,14,14,16,13,12,12,11,9])
for i, o in enumerate(ORIGINS):
    rw = i + 2
    crit = f'{A_},$A{rw}'
    put(mo, rw, 1, o, font=BOLD)
    put(mo, rw, 2, f'=COUNTIFS({crit})', NUM, align='center')
    put(mo, rw, 3, f'=SUMIFS({G},{crit})', NUM)
    put(mo, rw, 4, f'=SUMIFS({H},{crit})', NUM)
    put(mo, rw, 5, acc(crit), PCT, font=BOLD, align='center')
    put(mo, rw, 6, f'=1-SUMIFS({AB12},{crit})/SUMIFS({G},{crit})', PCT, align='center')
    put(mo, rw, 7, f'=E{rw}-F{rw}', PCT, align='center')
    put(mo, rw, 8, mae(crit), DEC, align='center')
    put(mo, rw, 9, rmse(crit), DEC, align='center')
    put(mo, rw,10, bias(crit), PCT, align='center')
    put(mo, rw,11, r2(crit), X3, align='center')
last = len(ORIGINS) + 1
put(mo, last+1, 1, 'รวมทุกเดือน', font=BOLD, fill=FILL_B)
put(mo, last+1, 2, f'=SUM(B2:B{last})', NUM, font=BOLD, fill=FILL_B, align='center')
put(mo, last+1, 3, f'=SUM(C2:C{last})', NUM, font=BOLD, fill=FILL_B)
put(mo, last+1, 4, f'=SUM(D2:D{last})', NUM, font=BOLD, fill=FILL_B)
put(mo, last+1, 5, acc(), PCT, font=BOLD, fill=FILL_B, align='center')
put(mo, last+1, 6, acc_of(AB12), PCT, font=BOLD, fill=FILL_B, align='center')
put(mo, last+1, 7, f'=E{last+1}-F{last+1}', PCT, font=BOLD, fill=FILL_B, align='center')
put(mo, last+1, 8, mae(), DEC, font=BOLD, fill=FILL_B, align='center')
put(mo, last+1, 9, rmse(), DEC, font=BOLD, fill=FILL_B, align='center')
put(mo, last+1,10, bias(), PCT, font=BOLD, fill=FILL_B, align='center')
put(mo, last+1,11, r2(), X3, font=BOLD, fill=FILL_B, align='center')

ch = LineChart(); ch.title = 'ความแม่นยำรายเดือน — AI เทียบกฎเดิม'
ch.height, ch.width, ch.style = 8, 18, 2
ch.y_axis.title = 'ความแม่นยำ'; ch.x_axis.title = 'เดือนที่ทำนาย'
ch.y_axis.numFmt = '0%'
ch.add_data(Reference(mo, min_col=5, max_col=6, min_row=1, max_row=last), titles_from_data=True)
ch.set_categories(Reference(mo, min_col=1, min_row=2, max_row=last))
mo.add_chart(ch, f'A{last+4}')
mo.cell(row=last+3, column=1, value='ที่มา: ชีต "ข้อมูลดิบ" กรองด้วยคอลัมน์ "รอบที่ทำนาย"').font = DIM

# ================================================================ ชีต 3: รายกลุ่ม
sg = wb.create_sheet('รายกลุ่ม')
sg.sheet_view.showGridLines = False
head(sg, 1, ['กลุ่มรูปแบบการใช้','จำนวนแถว','ของจริงรวม','% ของปริมาณทั้งหมด',
             'ความแม่นยำ AI','ความแม่นยำ AVG12','ดีขึ้น (จุด)','MASE','อคติ','ใช้ค่าพยากรณ์ได้ไหม'],
     [24,10,14,16,14,16,13,10,11,26])
VERDICT = {'Smooth (นิ่ง)':'ใช้ได้เต็มที่',
           'Intermittent (ใช้เป็นช่วง)':'ใช้ได้ แต่ต้องเผื่อมากกว่า',
           'Erratic (แกว่ง)':'ใช้ประกอบ อย่าเชื่อตัวเดียว',
           'Lumpy (กระโดด)':'อย่าใช้ตรงๆ — ใช้กฎ min–max'}
for i, g in enumerate(SEGS):
    rw = i + 2
    crit = f'{F_},$A{rw}'
    put(sg, rw, 1, g, font=BOLD)
    put(sg, rw, 2, f'=COUNTIFS({crit})', NUM, align='center')
    put(sg, rw, 3, f'=SUMIFS({G},{crit})', NUM)
    put(sg, rw, 4, f'=C{rw}/SUM({G})', PCT, align='center')
    put(sg, rw, 5, acc(crit), PCT, font=BOLD, align='center')
    put(sg, rw, 6, f'=1-SUMIFS({AB12},{crit})/SUMIFS({G},{crit})', PCT, align='center')
    put(sg, rw, 7, f'=E{rw}-F{rw}', PCT, align='center')
    put(sg, rw, 8, mase(crit), X3, align='center')
    put(sg, rw, 9, bias(crit), PCT, align='center')
    put(sg, rw,10, VERDICT.get(g, '—'), font=DIM)
lastg = len(SEGS) + 1
ch2 = BarChart(); ch2.type = 'col'; ch2.title = 'ความแม่นยำแยกตามรูปแบบการใช้สินค้า'
ch2.height, ch2.width, ch2.style = 8, 18, 2
ch2.y_axis.numFmt = '0%'; ch2.y_axis.title = 'ความแม่นยำ'
ch2.add_data(Reference(sg, min_col=5, max_col=6, min_row=1, max_row=lastg), titles_from_data=True)
ch2.set_categories(Reference(sg, min_col=1, min_row=2, max_row=lastg))
sg.add_chart(ch2, f'A{lastg+3}')
sg.cell(row=lastg+2, column=1, value='กลุ่มแบ่งด้วยวิธี Syntetos–Boylan (ความถี่ ADI × ความเหวี่ยง CV²) · ที่มา: ชีต "ข้อมูลดิบ" คอลัมน์ F').font = DIM

# ================================================================ ชีต 4: รายชั้น
cl = wb.create_sheet('รายชั้นสินค้า')
cl.sheet_view.showGridLines = False
head(cl, 1, ['ชั้น (Class)','จำนวนแถว','ของจริงรวม','% ของปริมาณ','ความแม่นยำ AI',
             'ความแม่นยำ AVG12','ดีขึ้น (จุด)','MAE','อคติ'],
     [14,10,14,13,14,16,13,12,11])
for i, k in enumerate(CLSS):
    rw = i + 2
    crit = f'{E_},$A{rw}'
    put(cl, rw, 1, k, font=BOLD)
    put(cl, rw, 2, f'=COUNTIFS({crit})', NUM, align='center')
    put(cl, rw, 3, f'=SUMIFS({G},{crit})', NUM)
    put(cl, rw, 4, f'=C{rw}/SUM({G})', PCT, align='center')
    put(cl, rw, 5, acc(crit), PCT, font=BOLD, align='center')
    put(cl, rw, 6, f'=1-SUMIFS({AB12},{crit})/SUMIFS({G},{crit})', PCT, align='center')
    put(cl, rw, 7, f'=E{rw}-F{rw}', PCT, align='center')
    put(cl, rw, 8, mae(crit), DEC, align='center')
    put(cl, rw, 9, bias(crit), PCT, align='center')
cl.cell(row=len(CLSS)+3, column=1, value='ชั้น = Class ในไฟล์ Master (A = หมุนเร็ว/สำคัญ) · ที่มา: ชีต "ข้อมูลดิบ" คอลัมน์ E').font = DIM

# ================================================================ ชีต 5: รายSKU
per = (bt.groupby(['whs','code','name','cls','seg'], observed=True)
         .apply(lambda d: pd.Series({
             'n': len(d), 'y': d['y'].sum(), 'p': d['p50'].sum(),
             'abs': (d['p50']-d['y']).abs().sum(),
             'abs12': (d['avg12']-d['y']).abs().sum(),
             'err': (d['p50']-d['y']).sum()}), include_groups=False)
         .reset_index())
per['acc']   = np.where(per['y']>0, 1-per['abs']/per['y'], np.nan)
per['acc12'] = np.where(per['y']>0, 1-per['abs12']/per['y'], np.nan)
per['lost']  = per['abs']                       # ปริมาณที่พลาด (ชิ้น) — ใช้เรียงว่าตัวไหนควรดูก่อน
per = per.sort_values('lost', ascending=False).reset_index(drop=True)

sk = wb.create_sheet('รายSKU')
head(sk, 1, ['อันดับที่ควรดู','คลัง','รหัส SLC','ชื่อสินค้า','ชั้น','กลุ่ม','เดือนที่ทดสอบ',
             'ของจริงรวม','AI ทายรวม','ปริมาณที่พลาดรวม','ความแม่นยำ AI','ความแม่นยำ AVG12',
             'ดีขึ้น (จุด)','ทายเกิน(+)/ขาด(−)'],
     [12,7,15,42,6,20,12, 13,13,15,14,16,13,16])
for i, rrow in per.iterrows():
    rw = i + 2
    put(sk, rw, 1, i+1, NUM, align='center')
    put(sk, rw, 2, rrow['whs']); put(sk, rw, 3, rrow['code']); put(sk, rw, 4, rrow['name'])
    put(sk, rw, 5, rrow['cls'], align='center'); put(sk, rw, 6, rrow['seg'])
    put(sk, rw, 7, int(rrow['n']), NUM, align='center')
    put(sk, rw, 8, float(rrow['y']), NUM); put(sk, rw, 9, float(rrow['p']), NUM)
    put(sk, rw,10, float(rrow['abs']), NUM)
    put(sk, rw,11, None if pd.isna(rrow['acc']) else float(rrow['acc']), PCT, align='center')
    put(sk, rw,12, None if pd.isna(rrow['acc12']) else float(rrow['acc12']), PCT, align='center')
    put(sk, rw,13, f'=IF(OR(K{rw}="",L{rw}=""),"",K{rw}-L{rw})', PCT, align='center')
    put(sk, rw,14, float(rrow['err']), NUM)
sk.freeze_panes = 'E2'
sk.auto_filter.ref = f'A1:N{len(per)+1}'
sk.conditional_formatting.add(f'K2:K{len(per)+1}',
    ColorScaleRule(start_type='num', start_value=0, start_color='F8CBC6',
                   mid_type='num', mid_value=0.6, mid_color='FFF3C4',
                   end_type='num', end_value=1, end_color='CDEBDD'))

# ---- กราฟ ทำนาย vs ของจริง (สเกล log ทั้ง 2 แกน — ไม่งั้น SKU ใหญ่ตัวเดียวกลืนทั้งกราฟ)
plot = per[(per['y'] > 0) & (per['p'] > 0)].copy()
tmp = wb.create_sheet('_scatter'); tmp.sheet_state = 'hidden'
tmp.cell(row=1, column=1, value='ของจริง'); tmp.cell(row=1, column=2, value='AI ทำนาย')
for i, (yv, pv) in enumerate(zip(plot['y'].to_numpy(float), plot['p'].to_numpy(float)), start=2):
    tmp.cell(row=i, column=1, value=yv); tmp.cell(row=i, column=2, value=pv)
lo = max(1.0, float(min(plot['y'].min(), plot['p'].min())))
hi = float(max(plot['y'].max(), plot['p'].max()))
tmp.cell(row=2, column=4, value=lo); tmp.cell(row=2, column=5, value=lo)
tmp.cell(row=3, column=4, value=hi); tmp.cell(row=3, column=5, value=hi)

sc = ScatterChart()
sc.title = f'AI ทำนาย vs ของจริง — รวม 7 เดือน · {len(plot):,} SKU (สเกล log)'
sc.x_axis.title = 'ของจริง (ชิ้น)'; sc.y_axis.title = 'AI ทำนาย (ชิ้น)'
sc.height, sc.width, sc.style = 13, 20, 13
sc.x_axis.scaling.logBase = 10; sc.y_axis.scaling.logBase = 10
sc.x_axis.scaling.min = lo; sc.y_axis.scaling.min = lo
sc.legend.position = 'b'
s1 = Series(Reference(tmp, min_col=2, min_row=2, max_row=len(plot)+1),
            Reference(tmp, min_col=1, min_row=2, max_row=len(plot)+1), title='SKU หนึ่งจุด')
s1.marker = Marker(symbol='circle', size=4)
s1.marker.graphicalProperties.solidFill = TEAL
s1.marker.graphicalProperties.line.solidFill = TEAL
s1.graphicalProperties.line.noFill = True
sc.series.append(s1)
s2 = Series(Reference(tmp, min_col=5, min_row=2, max_row=3),
            Reference(tmp, min_col=4, min_row=2, max_row=3), title='เส้นทายตรงเป๊ะ')
s2.marker = Marker(symbol='none')
s2.graphicalProperties.line.solidFill = '9AAFB6'
s2.graphicalProperties.line.width = 14000
s2.graphicalProperties.line.dashStyle = 'dash'
sc.series.append(s2)

sk2 = wb.create_sheet('กราฟทำนายvsจริง')
sk2.sheet_view.showGridLines = False
sk2['B2'] = 'จุดยิ่งเกาะเส้นทแยง = ทายยิ่งแม่น'; sk2['B2'].font = H1
sk2['B3'] = ('จุดเหนือเส้น = AI ทายเกินของจริง (เสี่ยงของค้าง) · จุดใต้เส้น = ทายขาด (เสี่ยงของหมด) · '
             'สองแกนเป็นสเกล log เพราะ SKU ต่างกัน 6 หลัก ถ้าใช้สเกลปกติจะเห็นแต่ตัวใหญ่ไม่กี่ตัว')
sk2['B3'].font = DIM
sk2['B4'] = (f'ที่มา: ชีต "รายSKU" (รวมยอด 7 เดือนต่อ SKU) · ตัด SKU ที่ของจริงหรือค่าทำนายเป็น 0 ออก '
             f'{len(per)-len(plot):,} ตัว เพราะ log 0 ไม่มีค่า'); sk2['B4'].font = DIM
sk2.add_chart(sc, 'B6')

# ================================================================ ชีต 7: วิธีอ่าน
gl = wb.create_sheet('วิธีอ่าน')
gl.sheet_view.showGridLines = False
gl.column_dimensions['B'].width = 30; gl.column_dimensions['C'].width = 95
gl['B2'] = 'ศัพท์ในรายงานนี้ และข้อจำกัดที่ต้องรู้ก่อนเอาไปใช้'; gl['B2'].font = H1
terms = [
 ('ความแม่นยำ (Accuracy)', '1 − (ผลรวม|ทำนาย−จริง| ÷ ผลรวมของจริง) · ถ่วงน้ำหนักด้วยปริมาณ — ของชิ้นใหญ่มีน้ำหนักมากกว่าของชิ้นเล็ก'),
 ('MAE', 'พลาดเฉลี่ยกี่ชิ้นต่อ SKU ต่อเดือน (ไม่สนว่าเกินหรือขาด)'),
 ('RMSE', 'เหมือน MAE แต่ลงโทษการพลาดครั้งใหญ่หนักกว่า — ใช้ดูว่ามี "พลาดหนักๆ" ซ่อนอยู่ไหม'),
 ('R²', 'อธิบายความขึ้นลงของของจริงได้กี่ % (1.000 = สมบูรณ์แบบ) — ตัวนี้ถูกครอบโดย SKU ใหญ่ อย่าดูตัวเดียว'),
 ('MASE', 'เทียบกับการเดาง่ายที่สุด ("เดือนหน้า = เดือนนี้") · ต่ำกว่า 1.000 = AI เก่งกว่าการเดา'),
 ('อคติ (Bias)', 'บวก = ทายเกินของจริง (ของจะค้าง) · ลบ = ทายขาด (ของจะหมด) · ใกล้ 0 ดีที่สุด'),
 ('กลุ่มรูปแบบการใช้', 'Syntetos–Boylan: Smooth = ใช้สม่ำเสมอ · Intermittent = ใช้เป็นช่วง · Erratic = ใช้ทุกเดือนแต่ปริมาณเหวี่ยง · Lumpy = ทั้งห่างทั้งเหวี่ยง'),
 ('รอบที่ทำนาย', 'เดือนที่โมเดลถูกจับทำนายล่วงหน้า 1 เดือน โดยเห็นข้อมูลถึงเดือนก่อนหน้าเท่านั้น'),
]
r = 4
for k, v in terms:
    put(gl, r, 2, k, font=BOLD, fill=FILL_B); put(gl, r, 3, v, font=TXT, fill=FILL_B)
    gl.cell(row=r, column=3).alignment = Alignment(wrap_text=True, vertical='center')
    gl.row_dimensions[r].height = 30
    r += 1
r += 1
gl.cell(row=r, column=2, value='ข้อจำกัด — ต้องพูดทุกครั้งที่เอาตัวเลขนี้ไปใช้').font = Font(name=FONT, size=12, bold=True, color=BAD)
r += 1
limits = [
 'ทดสอบได้แค่ 7 รอบ → ตัวเลขความแม่นยำมีช่วงคลาดเคลื่อนของตัวเองราว ±3 จุด',
 'ยังไม่มีข้อมูลครบรอบปี → วัดผลของฤดูกาลไม่ได้เลย',
 'กลุ่ม Lumpy พยากรณ์ไม่ได้ทุกวิธี — ต้องใช้กฎ min–max อย่าเอาค่าพยากรณ์ไปใช้ตรงๆ',
 'ความแม่นยำนี้ถ่วงน้ำหนักด้วยปริมาณ ถ้าดูแบบไม่ถ่วง (ทุก SKU เท่ากันหมด) ตัวเลขจะต่ำกว่านี้ — ดูรายตัวได้ที่ชีต "รายSKU"',
 'เดือนสุดท้ายของไฟล์ Master ถูก prorate ยังไม่ปิดเดือน จึงไม่ถูกใช้เป็นเป้าในการทดสอบ',
]
for t in limits:
    c = gl.cell(row=r, column=2, value='⚠ ' + t); c.font = Font(name=FONT, size=10, color=BAD)
    gl.merge_cells(start_row=r, start_column=2, end_row=r, end_column=3)
    r += 1
r += 1
gl.cell(row=r, column=2, value='ที่มาของข้อมูลทุกตัวเลขในไฟล์นี้').font = BOLD
r += 1
for t in ['ไฟล์ Master "5_Inventory Management EKW_HOS_*.xlsx" ชีต Master Special — ยอดใช้รายเดือนต่อ SKU',
          'ไฟล์ JO "3_JO_Inventory_Detail_*.xlsx" — ความถี่การเบิกรายวัน (ใช้เป็นฟีเจอร์ของโมเดล)',
          'ผลการทดสอบย้อนหลังเก็บไว้ที่ ml\\bt_final.pkl สร้างโดย run_backtest.py',
          'ทุกตัวเลขสรุปในไฟล์นี้เป็นสูตรที่ชี้กลับชีต "ข้อมูลดิบ" — ไม่มีตัวเลขที่พิมพ์ทับมือ']:
    c = gl.cell(row=r, column=2, value='• ' + t); c.font = DIM
    gl.merge_cells(start_row=r, start_column=2, end_row=r, end_column=3)
    r += 1

# ---- เรียงลำดับชีตให้อ่านจากสรุป → ลึกลงไปหาข้อมูลดิบ
ORDER = ['สรุป','รายเดือน','รายกลุ่ม','รายชั้นสินค้า','กราฟทำนายvsจริง','รายSKU','ข้อมูลดิบ','วิธีอ่าน']
wb._sheets = [wb[n] for n in ORDER if n in wb.sheetnames] + [w for w in wb.worksheets if w.title not in ORDER]

# ---- ตั้งค่าหน้ากระดาษให้พิมพ์/พรีวิวออกมาพอดีหน้า
for ws in wb.worksheets:
    if ws.sheet_state != 'visible': continue
    ws.page_setup.orientation = 'landscape'
    ws.page_setup.fitToWidth = 1; ws.page_setup.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True

wb.save(OUT)
print(f'เขียนไฟล์แล้ว: {OUT}')
print(f'  {N:,} แถว · {bt["key"].nunique():,} SKU · {len(ORIGINS)} รอบ')
