import json,re
from pathlib import Path
from docx import Document
from docx.shared import Inches,Pt,RGBColor
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT,WD_CELL_VERTICAL_ALIGNMENT

root=Path(__file__).resolve().parents[1]
data=json.loads((root/'qa/document-review/source.json').read_text(encoding='utf-8'))
doc=Document()
s=doc.sections[0];s.page_width=Inches(8.5);s.page_height=Inches(11)
s.top_margin=s.bottom_margin=Inches(.68);s.left_margin=s.right_margin=Inches(.7)
for name,size in [('Normal',11),('Title',28),('Subtitle',12),('Heading 1',17),('Heading 2',12)]:
 st=doc.styles[name];st.font.name='Calibri';st.font.size=Pt(size);st.font.color.rgb=RGBColor(0,0,0)
 st.paragraph_format.space_after=Pt(6)
doc.styles['Normal'].paragraph_format.line_spacing=1.07
for name in ['Heading 1','Heading 2']:
 doc.styles[name].paragraph_format.keep_with_next=True
 doc.styles[name].paragraph_format.space_before=Pt(10)
footer=s.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.RIGHT
footer.add_run('Platform 01  |  Document review  |  ').font.size=Pt(9)
fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');footer._p.append(fld)

def p(text='',style=None): return doc.add_paragraph(text,style)
def h(text,level=1): return doc.add_heading(re.sub(r'[^\w\s]','',text).replace('_',' '),level)
def page(title):
 heading=h(title);heading.paragraph_format.page_break_before=True
def table(headers,rows,widths):
 t=doc.add_table(rows=1,cols=len(headers));t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
 for c,w in zip(t.columns,widths):c.width=Inches(w)
 for c,text in zip(t.rows[0].cells,headers):c.text=text
 repeat=OxmlElement('w:tblHeader');t.rows[0]._tr.get_or_add_trPr().append(repeat)
 for row in rows:
  for c,text in zip(t.add_row().cells,row):c.text=str(text)
 for i,row in enumerate(t.rows):
  trPr=row._tr.get_or_add_trPr();cant=OxmlElement('w:cantSplit');trPr.append(cant)
  for j,c in enumerate(row.cells):
   c.width=Inches(widths[j]);c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
   pr=c._tc.get_or_add_tcPr();shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'3F3F3F' if i==0 else ('F4F4F4' if i%2==0 else 'FFFFFF'));pr.append(shade)
   margins=OxmlElement('w:tcMar')
   for side,v in [('top','85'),('bottom','85'),('left','105'),('right','105')]:
    el=OxmlElement('w:'+side);el.set(qn('w:w'),v);el.set(qn('w:type'),'dxa');margins.append(el)
   pr.append(margins)
   borders=OxmlElement('w:tcBorders')
   for side in ['top','left','bottom','right']:
    el=OxmlElement('w:'+side);el.set(qn('w:val'),'single');el.set(qn('w:sz'),'4');el.set(qn('w:color'),'D9D9D9');borders.append(el)
   pr.append(borders)
   for para in c.paragraphs:
    para.paragraph_format.space_after=Pt(0);para.paragraph_format.line_spacing=1.0
    if j==0:para.alignment=WD_ALIGN_PARAGRAPH.CENTER
    for r in para.runs:r.font.size=Pt(10.5);r.bold=i==0;r.font.color.rgb=RGBColor(255,255,255) if i==0 else RGBColor(0,0,0)
 return t

locations={'N1':'Ticket concourse near north wall','N2':'Ticket office','N3':'North maintenance','N4':'Ticket booth glass facing concourse','N5':'Staff room','N6':'Security room','N7':'Workshop in north maintenance','N8':'Signal control room'}
def coord(o):return f"x {o['x']:.2f}, y {o['y']:.2f}"

doc.add_paragraph('Platform 01 Document Review','Title')
p('Current in game writing and recordings','Subtitle')
p('This inventory contains the full text of all eight readable records, the placed wall notices and signs, story prop labels, spoken lines, and opening captions. It provides stable IDs for identifying content to remove or rewrite. No game content has been changed.')
p('Snapshot 15 October 2026. N and S IDs match the current blueprint catalog. AU and IN IDs are review references for audio and intro content. Coordinates are metres from the northwest map corner, with x east and y south.')
h('Readable record checklist')
table(['ID','Record and location','Decision'],[(n['reviewId'],n['name']+'\n'+locations[n['reviewId']],'') for n in data['notes']],[.45,4.85,1.8])
p('Decision field: Keep, Remove, or Rewrite. Wall notices and audio are listed separately because the same information may appear in more than one place.')
p('All records are read once. N1 to N7 disappear after reading; the N8 recorder remains as a physical prop.')
h('Scope of the inventory')
p('The following pages reproduce the readable record text verbatim. Printed surface text is transcribed separately from its full reading panel. Decorative unreadable lines and censorship bars are described, not invented. Menus, control prompts, HUD labels, and incidental equipment markings are outside this document inventory.')

for index,group in enumerate([data['notes'][:3],data['notes'][3:6],data['notes'][6:]]):
 page('Readable records '+str(index+1))
 for n in group:
  rid=n['reviewId'];h(rid+' '+n['name'],2)
  meta=f"{locations[rid]}  |  {coord(n)}  |  Source {n['id']}"
  if rid=='N4':meta+='  |  Printed prop S30'
  if rid=='N8':meta+='  |  Recorder P53 and audio AU6'
  r=p(meta).runs[0];r.font.size=Pt(9);r.italic=True
  for para in n['text'].split('\n\n'):p(para)
  p('Decision ____________________   Change notes __________________________________')

special={
 'story-map':lambda g:(g.get('label','').split('|')[0]+'\nDISTRICT NAMES WITHHELD\nNetwork zones 01 to 09; district labels censored.'),
 'interior-roster':lambda g:'DUTY ROSTER / LAST SHIFT\nRoster grid; no readable names.',
 'interior-diagram':lambda g:'CIVIL / SIGNAL ROUTES\n01 / 02 / 03 / EXIT',
 'story-curfew':lambda g:'VISIT THE CENTRAL ARCADE\nTRAVEL / SHOP / RETURN\nCURFEW\nREMAIN INDOORS\nCIVIL AUTHORITY / 017\nALL TRANSIT PERMITS SUSPENDED',
 'wall-message':lambda g:'ORDER\nIS SAFETY\nCIVIL AUTHORITY / A SECURE FUTURE',
 'booth-notice':lambda g:'EMERGENCY CIRCUIT\n3 FUSES MISSING\nSTAFF / SIGNAL / PLATFORM\nGENERATOR: NORTH MAINT.\nNORTHEAST CORNER\nN\nRESTORE / THEN EXIT NORTH\nFull reading panel: N4.',
 'exit-sign':lambda g:'EXIT with upward arrow',
 'booth-title':lambda g:'TICKETS'}
signs=[];marks=[]
for item in data['signs']:
 parts=[]
 for g in item['geometry']:
  ty=g['type']
  if ty=='interior-safety':marks.append(item);continue
  if ty in special:text=special[ty](g)
  elif ty in ['sign','overhead-sign','interior-notice']:text='\n'.join(filter(None,[g.get('name'),g.get('detail')]))
  else:continue
  if text not in parts:parts.append(text)
 if parts:signs.append((item,'\nReverse face\n'.join(parts)))

# Keep the longest printed notices on a separate page to retain readable type.
groups=[signs[:9],signs[9:18],signs[18:]]
for i,group in enumerate(groups):
 page('Wall notices and signs '+str(i+1))
 if i==0:p('Printed words on placed props. These signs do not open separate reading panels, except S30 which links to N4. Retired S16 is absent from the current catalog.')
 table(['ID and location','Printed words'],[(s['id']+'\n'+s['name']+'\n'+coord(s),text) for s,text in group],[2.1,5.0])
 p('Removal IDs ____________________   Rewrite IDs ____________________')
 if i==2:
  h('Floor safety marks',2)
  p(', '.join(m['id'] for m in marks)+' are painted safety lines with no written message. They remain listed in the blueprint as signs and messages.')

page('Story prop labels')
p('These are the words visible on the physical props. The full readable panels are listed as N5 to N8. Removing a panel and removing its physical prop are separate changes.')
items=[
 ('N5','Staff room identity wallet','IDENTITY PERMIT\nID / 017-01\nDISTRICT: [censored]\nRATION CARD\nZONE 12\nEVACUATION TAG'),
 ('N6','Security room photographs','SURVEILLANCE / BEFORE SEAL\nFRAME 17 / FRAME 18 / FRAME 19\nRESTRICTED ARCHIVE / COPY 01'),
 ('N7','Workshop maintenance report','MAINTENANCE REPORT\n017 / RESTRICTED APPENDIX\nRESTRICTED APPENDIX'),
 ('P53','Signal control recorder','SUPERVISOR / TAPE 017\nPLAY / STOP / REWIND\nInteraction N8; spoken line AU6.'),
 ('P55','Attendant booth radio','CIVIL TRANSIT\nLOCKDOWN\nCIVIL TRANSIT / 017\nSpoken line AU4.'),
 ('E3','Waiting area luggage','EVACUATION\nZONE 12\nNO RETURN\nPhysical source interior-E3-case.'),
 ('N1 N2 N3','Generic floor papers','CIVIL / NOTICE\nDecorative lines on the sheet; full words appear in the reading panel.')]
table(['ID and prop','Visible surface text'],[(a+'\n'+b,c) for a,b,c in items],[2.2,4.9])
p('P54 is the concourse clock set to 02:17. It has no document or spoken text. The redacted maps and curfew poster are recorded under S03, S20, and S14.')
p('Removal IDs ____________________   Rewrite IDs ____________________')

page('Audio transcripts')
p('All spoken content is English. Playback uses available local English voices, with on screen captions and the recorder transcript as fallback. These review IDs identify individual lines rather than blueprint props.')
audio=[('AU1','Public address curfew',data['announcements'][0]),('AU2','Public address document inspection',data['announcements'][1]),('AU3','Public address evacuation',data['announcements'][2]),('AU4','Booth radio P55','Containment failure… Platform zero one… seal all exits.'),('AU5','Emergency circuit restored','Emergency circuit online. Civil-defence exit unlocked. Perimeter containment locks released.'),('AU6','Supervisor tape N8 and P53',next(n['audioText'] for n in data['notes'] if n['reviewId']=='N8'))]
for rid,title,text in audio:
 h(rid+' '+title,2);p(text)
p('AU1 to AU3 rotate through the public address system. AU4 repeats near the booth and also plays during the attendant intro shot. AU5 plays after restoring power. AU6 plays once when reading N8; its spoken preface differs from the written transcript.')
p('Removal IDs ____________________   Rewrite IDs ____________________')

page('Opening cutscene captions')
p('Five six second shots play after Play, for a total of 30 seconds. Each record below includes the tag, title, and body text shown on screen. AU4 also plays during IN3.')
for i,shot in enumerate(data['intro'],1):
 h(f'IN{i} '+['City curfew','Stranded train','Attendant booth','Generator objective','Sealed entrance'][i-1],2)
 p(shot['tag']).runs[0].bold=True
 p(shot['title']).runs[0].bold=True
 p(shot['text'])
p('Removal IDs ____________________   Rewrite IDs ____________________')

# Strip inherited template rules, including the default Title paragraph border.
for element in [doc.styles.element,doc.element]:
 for border in list(element.iter(qn('w:pBdr'))):border.getparent().remove(border)
doc.core_properties.title='Platform 01 Document Review'
doc.core_properties.subject='Full inventory of in game documents and story text for removal review'
out=root/'artifacts/Platform 01 Document Review.docx';doc.save(out)
print(out)
print(f"{len(data['notes'])} full records; {len(signs)} written sign groups; {len(marks)} floor marks; {len(audio)} audio lines; {len(data['intro'])} intro captions")
