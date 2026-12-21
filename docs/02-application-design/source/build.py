"""Rebuild in the design folder with Python 3, ReportLab and Windows Segoe UI."""
from pathlib import Path
import csv, re, json, os, html
from reportlab.pdfgen.canvas import Canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics as fm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.pagesizes import A4
from reportlab.lib.utils import ImageReader
root=Path(__file__).resolve().parents[1]
os.chdir(root)
for face,s in [('S',''),('B','b')]:
 fm.registerFont(TTFont(face,os.path.join(os.environ.get('WINDIR','C:/Windows'),'Fonts','segoeui'+s+'.ttf')))
W,H=A4
ink,lime,gray,mist,white,line,green='#0D2219','#B2EB09','#496158','#F2F5F1','#FFFFFF','#DAE4DE','#166748'
M=42; CW=W-2*M
fig='https://www.figma.com/design/M8WnFuOaV1iMU6HyQAZkJC'
aud=json.loads(Path('ui-ux/interactions.json').read_text(encoding='utf8'))
ids={r['name'].split()[0]:r['id'].replace(':','-') for r in aud['records']}
def url(k,proto=False):
 return fig.replace('/design/','/proto/' if proto else '/design/')+'?node-id='+ids[k]+('&page-id=0-1&starting-point-node-id='+ids[k] if proto else '')
def write(path,s):
 Path(path).write_text(s+'\n',encoding='utf8')
ux=['# ParqNest · Figma handoff','## Driver update\n[Interactive driver prototype](driver-prototype/ParqNest.html) · [49-screen index and Figma import](driver-prototype/README.md) · [Entry preview](driver-prototype/Entry-preview.png) · [Risk review](../Product-risks.md)\n\nThe latest prototype uses six SMS boxes and a four-digit staff entry PIN. The older online mockups below still show the previous gate PIN format. For the current behavior use the local preview.\n\n','[Editable Figma file]('+fig+') · 41 screens · 162 click destinations','Open a frame and use Present to explore its actions. All examples use scripted data. The map is illustrative. The time, 15% rate, example PIN, people and balances are fixtures.',' | Journey | Start in Figma | Prototype |','|---|---|---|']
for k,n in [('D1','Search to receipt'),('L1','Sign in'),('D5','Arrival or refund'),('H1','Host and gate'),('O1','Operations')]:
 ux.append(f'| {n} | [Edit {k}]({url(k)}) | [Play]({url(k,True)}) |')
ux+=['','## Review notes','The O1 sample label “Booking success” refers to search coverage. Use qualified searches with at least one compatible result divided by all qualified searches. The SRS target is 70%. Implementation should use “Search coverage”. The illustrative map has a partially hidden street label at the sheet edge. The calendar and dashboard are fixture snapshots. Navigation resets the example.','', '## Screen index','| Frame | Destinations |','|---|---|']
for r in aud['records']:
 k=r['name'].split()[0]; ux.append('| ['+r['name']+']('+url(k)+') | '+', '.join(dict.fromkeys(v for u,v in r['out']))+' |')
write('ui-ux/README.md','\n'.join(ux))
pages=Path('source/guide.txt').read_text(encoding='utf8').strip().split('\n~\n')
items=[(p.splitlines()[0].split('|'),p.splitlines()[1:]) for p in pages]
refs=[('PostgreSQL   /   Ranges and exclusion constraints','https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT'),('OWASP   /   Authorization','https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html'),('OWASP   /   Session management','https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html'),('OWASP   /   File uploads','https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html'),('Razorpay   /   Webhook validation for the candidate provider','https://razorpay.com/docs/webhooks/validate-test/')]
def rect(x,y,w,h,c=mist,r=0):
 pdf.setFillColor(HexColor(c));pdf.roundRect(x,H-y-h,w,h,r,stroke=0,fill=1)
def txt(x,y,s,z=11,b=0,c=ink,align='left',limit=None,link=None):
 face='B' if b else 'S';l=fm.stringWidth(s,face,z)
 if limit and l>limit: print('OVERFLOW',s,l,limit)
 if align=='right':x-=l
 if align=='center':x-=l/2
 pdf.setFillColor(HexColor(c));pdf.setFont(face,z);pdf.drawString(x,H-y-z,s)
 if link:pdf.linkURL(link,(x,H-y-z-4,x+l,H-y+3),relative=0)
def wrap(s,w,z,b=0):
 a=[];row=''
 for word in s.split():
  val=(row+' '+word).strip()
  if fm.stringWidth(val,'B' if b else 'S',z)>w and row:a.append(row);row=word
  else: row=val
 return a+[row]
def para(x,y,s,w,z=11,c=gray,b=0,draw=True):
 for row in wrap(s,w,z,b):
  if draw:txt(x,y,row,z,b,c,limit=w+1)
  y+=z*1.42
 return y
def img(k,x,y,w,h):
 pdf.drawImage('ui-ux/previews/'+k+'.png',x,H-y-h,w,h,mask='auto')
 pdf.linkURL(url(k),(x,H-y-h,x+w,H-y),relative=0)
def banner(i,name):
 pdf.bookmarkPage(str(i));pdf.addOutlineEntry(name,str(i));txt(M,27,'ParqNest     /     PRODUCT & ENGINEERING',9,1);txt(W-M,27,'DESIGN REVIEW      •      0.1',9,1,gray,'right');rect(M,49,CW,.7,line)
 rect(M,791,CW,.7,line);txt(M,801,'MARATHAHALLI PILOT     /     INTERNAL',8.6,1,gray);txt(W-M,800,f'{i:02}    /    17',9,1,ink,'right')
def graphic(mode,y):
 rows={'architecture':[['Android app','Next.js console','Provider events'],['TLS gateway','Scope checks','Signature check'],['Express modules','Outbox worker','Service adapters'],['PostgreSQL + PostGIS','Private proof store','Maps · SMS · UPI']],
 'data':[['Account','Site','Vehicle'],['Access grant','Bay + calendar','Tariff'],['Stay + pass','Booking + allocation','Quote'],['Case + review','Payment + refund','Journal + payout']]}
 if mode=='sequence':
  for j,l in enumerate(['Driver','Booking API','Database','Provider']):
   x=M+64+128*j;rect(x-54,y,108,27,ink,6);txt(x,y+6,l,10,1,white,'center');rect(x,y+27,1,176,line)
  for j,(a,b,label) in enumerate([(0,1,'Request hold'),(1,2,'Lock + quote'),(1,3,'Create order'),(3,1,'Verified event'),(1,2,'Confirm + journal'),(1,0,'Pass available')]):
   yy=y+52+27*j;x=M+64+128*a;end=M+64+128*b;sg=1 if b>a else -1
   rect(min(x,end),yy,abs(end-x),1,green);pdf.setFillColor(HexColor(green));path=pdf.beginPath();path.moveTo(end,H-yy);path.lineTo(end-6*sg,H-yy+3);path.lineTo(end-6*sg,H-yy-3);path.close();pdf.drawPath(path,fill=1,stroke=0);txt((x+end)/2,yy-16,label,9.5,1,ink,'center')
  return y+210
 for j,row in enumerate(rows[mode]):
  for i,label in enumerate(row):
   x=M+i*173;yy=y+54*j
   if mode=='architecture' and j<3:txt(x+82,yy+35,'↓',12,1,green,'center')
   if mode=='data' and i==1 and j<3:rect(x+81,yy+36,1.5,19,green)
   if mode=='data' and i<2:rect(x+165,yy+18,8,1,line)
   dark=(j==2 and (mode=='architecture' or i==1));rect(x,yy,165,36,ink if dark else mist,7);txt(x+82,yy+10,label,10.5,1,lime if dark else ink,'center',158)
 return y+206
def content(lines,y,z,draw):
 for l in lines:
  if l.startswith('+'):
   a,s=l[1:].split('|',1); yy=y+7
   if draw:rect(M,y,CW,.6,line)
   left=para(M,yy,a,121,z,ink,1,draw);right=para(M+137,yy,s,CW-137,z,gray,0,draw);y=max(left,right)+8
  elif l.startswith('#'):
   if draw:txt(M,y+4,l[1:],15,1)
   y+=31
  elif l.startswith('@'):
   s=l[1:]
   if s in ('architecture','sequence','data'):y=graphic(s,y) if draw else y+(210 if s=='sequence' else 206)
   elif s=='palette':
    for i,(key,c) in enumerate([('Pine',ink),('Lime',lime),('Mist',mist),('White',white)]):
     if draw:
      x=M+129*i;rect(x,y,123,66,line,9);rect(x+1,y+1,121,64,c,8);txt(x+11,y+11,key,12,1,white if i==0 else ink);txt(x+11,y+34,c,10,1,white if i==0 else ink)
    y+=82
   else:
    ks=s.split();h=310 if len(ks)>1 else 326;w=h*(390/844 if len(ks)>1 else 1220/816);sp=(CW-w*len(ks))/(len(ks)+1)
    for i,k in enumerate(ks):
     x=M+sp+i*(sp+w)
     if draw:rect(x-2,y-2,w+4,h+4,ink,3);img(k,x,y,w,h)
    y+=h+12
  else:y=para(M,y+4,l,CW,z,gray,0,draw)+7
 return y
pdf=Canvas('ParqNest_Application_Design.pdf',pagesize=A4)
pdf.setTitle('ParqNest | Application design • Marathahalli pilot');pdf.setAuthor('ParqNest / Product and engineering')
rect(0,0,W,H,ink);rect(0,0,W,9,lime);txt(M,47,'ParqNest',22,1,white);txt(W-M,56,'PN-SDLC-DES-002',10,1,lime,'right')
txt(M,141,'Application design',47,1,white);txt(M,218,'Smart parking for Marathahalli, Bengaluru',19,0,white)
txt(M,274,'01   /   DRIVER',10,1,lime);txt(M+176,274,'02   /   CHECKOUT',10,1,lime);txt(M+352,274,'03   /   HOST',10,1,lime)
for i,k in enumerate(['D1','D3','H1']):img(k,M+176*i,302,158,158*844/390)
txt(M,699,'Open the editable Figma file   →',14,1,lime,link=fig);txt(M,767,'DRAFT 0.1     /     18 DECEMBER 2026     /     INTERNAL REVIEW',10,1,white);pdf.showPage()
banner(2,'Review map');txt(M,75,'Review map',32,1);para(M,132,'The design follows the ParqNest SRS v1.0 for a 50-bay pilot. Select a section below, or open the Figma journeys to try the sample workflows.',CW,12)
for i,((cat,title,sub),lines) in enumerate(items):
 y=197+32*i;rect(M,y,CW,.7,line);txt(M,y+7,'%02d'%(i+3),10,1,green);txt(M+40,y+7,cat,10,1,gray);txt(M+197,y+6,title,11,1);pdf.linkRect('',str(i+3),(M,H-y-30,W-M,H-y),relative=0,thickness=0)
txt(M,650,'17      Decisions and references',11,1,green);pdf.linkRect('','17',(M,H-675,W-M,H-648),relative=0,thickness=0)
for i,(k,label) in enumerate([('D1','Driver'),('H1','Host'),('O1','Operations')]):
 x=M+i*174;rect(x,713,162,44,ink,9);txt(x+81,726,label+'   →',11,1,lime,'center');pdf.linkURL(url(k,True),(x,H-757,x+162,H-713),relative=0)
pdf.showPage()
for num,((cat,title,sub),lines) in enumerate(items,3):
 banner(num,title);txt(M,70,cat.upper(),10,1,green);txt(M,89,title,26,1,ink,limit=CW)
 y=para(M,137,sub,CW,11.6)+22;z=11.6
 while content(lines,y,z,False)>777 and z>8.6:z-=.15
 end=content(lines,y,z,True);print(num,round(z,1),round(end));assert end<787
 pdf.showPage()
banner(17,'Decisions and references');txt(M,80,'Decisions and references',27,1);y=para(M,139,'This is a review design. All 21 decisions in the original register remain open. The demonstration uses a five-minute hold, INR, sample vehicles and a single neighbourhood.',CW,12)+18
for key,val in [('D-001 to D-006','Confirm commission, durations, cancellation, refunds, payout schedule and overstay treatment with product and finance.'),('D-007 to D-013','Approve vehicle coverage, site evidence, driver identity, insurance position, support windows, prices and launch area.'),('D-014 to D-018','Review budget, architecture, entity and branding, hold duration and arrival grace. The proposed clients use Expo / React Native and Next.js.'),('D-019 to D-021','Set retention and legal-hold rules. Verify property clearance, provider contracts, tax treatment and operating authority before paid use.')]:
 txt(M,y,key,11,1);y=para(M+126,y,val,CW-126,11)+14
txt(M,y,'Engineering references',16,1);y+=35
for n,target in refs:txt(M,y,n+'   →',10.5,1,green,link=target);y+=25
y=para(M,y+13,'Internal baseline   /   PN-SDLC-SRS-001 v1.0, the decision register, traceability matrix and supplied brand artwork. The package includes the SQL, tests and Figma navigation index.',CW,10.6)+15
para(M,y,'Review note   /   The operations mockup label “Booking success” represents qualified search coverage. Use “Search coverage” in implementation.',CW,10.6)
pdf.showPage();pdf.save()
