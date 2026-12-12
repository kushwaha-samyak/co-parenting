"""Render the proposed messaging architecture and retain native canvas operations."""
import json
import subprocess
import textwrap
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent
COLORS = {"blue": ("#245b85", "#eaf3fc"), "green": ("#18705a", "#eaf7f0"), "violet": ("#7152a3", "#f3eefb"), "orange": ("#9a641b", "#fff5e2"), "grey": ("#536677", "#f0f4f7"), "red": ("#a3404d", "#fff0f1")}
ops = []
def label(key, text, x, y, color="blue", size="l"):
    ops.append(dict(op="add", kind="label", id=key, text=text, at=dict(x=x,y=y), color=color, size=size, font="sans"))
def card(key, text, x, y, w, h, color="blue", proposed=False):
    ops.append(dict(op="add", kind="box", id=key, text=text, at=dict(x=x,y=y), w=w,h=h,color=color,fill="semi",dash="dashed" if proposed else "draw",size="m",font="sans"))
def arrow(key, points, text="", proposed=False):
    ops.append(dict(op="path",id=key,points=[dict(x=x,y=y) for x,y in points],color="grey",dash="dashed" if proposed else "solid"))
    x,y=points[-1]; a,b=points[-2]
    import math
    angle=math.atan2(y-b,x-a)
    wings=[(x-15*math.cos(angle-.45),y-15*math.sin(angle-.45)),(x,y),(x-15*math.cos(angle+.45),y-15*math.sin(angle+.45))]
    ops.append(dict(op="path",id=key+"-head",points=[dict(x=a,y=b) for a,b in wings],color="grey"))
    if text:
        label(key+"-label",text,(points[0][0]+x)/2-80,(points[0][1]+y)/2-35,"grey","s")

label("title","COMMON GROUND",0,0,size="xl")
label("subtitle","Two parents. One shared record. Human approval at every AI boundary.",0,70)
card("legend","DESIGN PROPOSAL  /  11 DECEMBER 2026\nSolid = existing app / API foundation. Dashed = proposed workflow or connection.\nEmail / Gmail + SMS + WhatsApp = proposed channels. No live channel or AI integration claimed.",0,145,2400,140,"grey")
label("section-a","01  /  TWO PEOPLE, TWO PHONES, ONE AUTHORISED FAMILY",0,325)
card("phone-a","PARENT A  /  ALEX\nOwn phone · own sign-in\n\nToday · Messages · Calendar\nRead authorised shared messages\nChoose own channel connections\nRequest and review AI summary\n\nPrivate drafts stay private",0,400,440,420)
card("phone-b","PARENT B  /  JORDAN\nOwn phone · own sign-in\n\nToday · Messages · Calendar\nRead authorised shared messages\nChoose own channel connections\nReview shared summary if invited\n\nNo access to Alex’s private inbox",1960,400,440,420,"green")
card("core","COMMON GROUND APP BACKEND\nGo / Gin API · verified session · family + object authorisation\nMessages · care calendar · documents · safety policy\nCheck → explicit send → immutable message → receipt\nCurrent: /api/v1/message-checks + /api/v1/messages",720,440,960,250)
arrow("a-core",[(440,560),(720,560)],"HTTPS")
arrow("core-a",[(720,630),(570,630),(570,755),(440,755)])
arrow("b-core",[(1960,560),(1680,560)],"HTTPS")
arrow("core-b",[(1680,630),(1830,630),(1830,755),(1960,755)])
card("data","AUTHORITATIVE PRIVATE DATA  /  POSTGRESQL\nFamily-scoped messages + command receipts + outbox\nProposed: channel provenance, consent versions, AI jobs and drafts",720,760,960,145,"green")
arrow("core-data",[(1200,690),(1200,760)])
card("connect-gate","APPROVAL 1  /  CONNECT A CHANNEL\nAccount owner verifies provider identity.\nShow source, purpose, scope and retention.\nExplicit opt-in; disconnect available.\nConnection permission is not AI consent.",0,960,640,235,"orange",True)
card("gateway","PROPOSED CHANNEL ADAPTERS\nOfficial APIs / authorised read-only imports\nVerify webhook → map family + thread → deduplicate\nPreserve sender, source and provider timestamp\nOutbound only after a separate confirmed send",760,980,880,235,"violet",True)
card("notify","PROPOSED MOBILE NOTIFICATIONS\nCommitted record → outbox → push provider\nAPNs / FCM → both authorised phones\nMinimal alert; open app and reauthorise.\nPush / delivery receipts are not consent.\nAWS activity delivery exists; push is future.",1760,960,640,235,"grey",True)
arrow("gateway-data",[(1200,980),(1200,905)],proposed=True)
arrow("connect-approved",[(640,1080),(760,1080)],proposed=True)
arrow("data-notify",[(1680,825),(2070,825),(2070,960)],proposed=True)
label("section-b","02  /  MESSAGING CHANNELS",0,1220)
card("email","EMAIL / GMAIL  /  PROPOSED\nGmail API + explicit Google OAuth scopes, or selected email forwarding to an app address\nChoose threads / labels; preserve sender + thread IDs\nNo whole-inbox AI access by default\nSeparate approval before any email send; disconnect / revoke access anytime",0,1370,740,275,"violet",True)
card("sms","SMS  /  PROPOSED\nApp-owned number + SMS provider\nInbound webhook / outbound send\nRecipient opt-in and opt-out controls\nNo automatic access to a phone’s SMS history",830,1370,740,275,"blue",True)
card("whatsapp","WHATSAPP  /  PROPOSED\nOfficial WhatsApp Business Platform\nSupported business conversation only\nProvider opt-in / template rules apply\nPersonal chat history: authorised import only",1660,1370,740,275,"green",True)
for i,x in enumerate([370,1200,2030]):
    arrow("channel-"+str(i),[(x,1370),(x,1330),(960+i*240,1240),(960+i*240,1215)],proposed=True)
label("section-c","03  /  CONVERSATION → CONSENT → AI DRAFT → REVIEW → EXPLICIT RELEASE",0,1720)
steps=[
("select","1  SELECT THE SOURCE\nParent chooses conversation, date range and messages.\nPreview included content.\nVerify lawful import authority and participant requirements.","blue"),
("consent","2  APPROVE ANALYSIS\nShow purpose, AI provider, recipients and retention.\nExplicit per-job approval.\nObtain required participant consent. No consent → no AI call.","orange"),
("ai","3  AI SUMMARISES\nWorker rechecks consent and family scope before processing.\nSend minimum authorised text.\nReturn summary + source links + uncertainty. Treat text as data.","violet"),
("review","4  PRIVATE REVIEW\nRequesting parent reviews an AI-labelled draft.\nEdit, reject or discard.\nSource messages stay intact.\nSummary is not an agreement or a factual/legal determination.","blue"),
("release","5  APPROVE EACH ACTION\nChoose exact text, recipient and channel; explicitly tap Share / Send.\nServer rechecks authority + safety.\nOther-parent agreement is separate when the domain requires it.","green")]
for i,(key,text,color) in enumerate(steps):
    card(key,text,i*500,1810,400,365,color,True)
    if i<4: arrow(key+"-next",[(i*500+400,1980),(i*500+500,1980)],proposed=True)
label("section-d","04  /  SAFETY, FAILURE AND WHAT BOTH PARENTS SEE",0,2265)
card("consent-control","CONSENT IS SPECIFIC AND REVOCABLE\nRecord who approved, source/date range, purpose, audience and policy version. Shared ongoing analysis: proposed two-parent opt-in.\nRefusal / expiry / revocation blocks new processing and release. Stop queued jobs; restrict results. Already sent copies cannot be recalled. Retention and lawful deletion policy must be agreed before launch.",0,2350,740,330,"orange",True)
card("recovery","HONEST STATES AND SAFE RECOVERY\nConnecting → active → disconnected / denied\nAnalysis: waiting for consent → queued → running → draft → approved / rejected / failed\nTimeout or duplicate: retain job / command identity. Bounded retry; failures stay visible. Unknown provider send: reconcile before retry. Recheck permission on every replay and disclosure.",830,2350,740,330,"grey",True)
card("both-view","HOW EACH PARENT CHECKS THEIR PHONE\nAlex sends in-app → backend commits once → Jordan opens Messages and fetches the authorised record. Alex sees the send receipt.\nAI draft: visible to requester only. After explicit share, Jordan sees an AI-labelled summary with sources in the app.\nImported threads stay source-labelled and read-only. No silent mirroring of private chats; no automatic reply, agreement or calendar change.",1660,2350,740,330,"green",True)
card("footer","IMPLEMENTATION HANDOFF\nExisting: Expo / React Native app, Go API, PostgreSQL and AWS outbox → SNS / SQS → Step Functions → activity projection.\nProposed logical components do not imply separate services. AI provider / residency, messaging provider, participant-consent policy and retention remain launch decisions.\nCurrent contract: api/openapi.yaml. Analysis / channel APIs are candidates only; do not treat them as deployed endpoints. Sources: architecture atlas 02 / 04 / 10 / 12 and durable-workflows.md.",0,2750,2400,200,"grey")

(ROOT/"tldraw-ops.json").write_text(json.dumps(dict(boardId="w91WH_iNZfN8fC_qBXb5u",page="page:HM1CcnhDHUEFSr4GCpPPY",ops=ops),indent=2)+"\n")
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="2520" height="3070" viewBox="-60 -60 2520 3070" font-family="Arial, Helvetica, sans-serif"><rect x="-60" y="-60" width="2520" height="3070" fill="#fcfdff"/>']
for op in ops:
    stroke,fill=COLORS[op['color']]
    if op['op']=='path':
        points=' '.join(f'{p["x"]},{p["y"]}' for p in op['points'])
        dash=' stroke-dasharray="10 8"' if op.get('dash')=='dashed' else ''
        svg.append(f'<polyline points="{points}" fill="none" stroke="{stroke}" stroke-width="3"{dash}/>')
        continue
    x,y=op['at']['x'],op['at']['y']
    if op['kind']=='box':
        w,h=op['w'],op['h']; dash=' stroke-dasharray="10 7"' if op.get('dash')=='dashed' else ''
        rx=38 if op['id'].startswith('phone-') else 18
        svg.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="2.5"{dash}/>')
        cursor=y+38
        for index,paragraph in enumerate(op['text'].split('\n')):
            font=23 if index==0 else 22
            lines=textwrap.wrap(paragraph,width=int((w-48)/(font*.55)),break_long_words=False) or ['']
            for line in lines:
                assert cursor <= y+h-12, (op['id'],cursor,y+h)
                svg.append(f'<text x="{x+24}" y="{cursor}" font-size="{font}" font-weight="{700 if index==0 else 400}" fill="{stroke if index==0 else "#253d50"}">{escape(line)}</text>')
                cursor+=30
            if index==0: cursor+=8
    else:
        font={'xl':50,'l':28,'s':19}[op['size']]
        svg.append(f'<text x="{x}" y="{y+font}" font-size="{font}" font-weight="700" fill="{stroke}">{escape(op["text"])}</text>')
svg.append('</svg>')
(ROOT/'diagram.svg').write_text(''.join(svg))
subprocess.run(['rsvg-convert','-w','3780','-o',str(ROOT/'diagram.png'),str(ROOT/'diagram.svg')],check=True)
print(f'Rendered {len(ops)} native operations, SVG and PNG; all card text fits.')
