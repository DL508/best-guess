#!/usr/bin/env python3
"""
Generate promotional mockups for the README.

These are NOT live screenshots — the build container has no browser. They are
faithful reconstructions drawn from the app's real design tokens, layout and
copy, rendered SVG -> PNG with cairosvg. Every colour, font role and piece of
UI text matches the shipped product; what they cannot show is live animation,
the generated audio, or sub-pixel canvas rendering. Labelled as mockups in the
README so nobody mistakes them for captures.
"""
import cairosvg, os

OUT = os.path.join(os.path.dirname(__file__), '..', 'docs', 'images')
os.makedirs(OUT, exist_ok=True)

# ---- design tokens, copied from src/styles.css ----
VOID='#0e1014'; CARD='#191d24'; CARD2='#212630'; CARD3='#2b3240'; LINE='#333b49'
GREY18='#6a6a6a'; PAPER='#e9e6de'; INK='#14161a'
MEMORY='#f2b632'; SENSE='#35c8de'; INHIBIT='#ef3f6b'; GOOD='#58d68d'; WARN='#f27935'; DEEP='#9b7bf0'
TEXT='#e6e9ee'; DIM='#949cab'; FAINT='#626b7a'
DISPLAY='Archivo Black, Arial Black, sans-serif'   # stand-in for Bricolage Grotesque
BODY='Inter, sans-serif'
MONO='DejaVu Sans Mono, monospace'

def px(w,h,body):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'''

def rect(x,y,w,h,fill,r=0,stroke=None,sw=1,op=1):
    s=f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}"{s} opacity="{op}"/>'

def text(x,y,s,fill=TEXT,size=14,font=BODY,weight='400',anchor='start',spacing=None,op=1):
    ls=f' letter-spacing="{spacing}"' if spacing else ''
    return f'<text x="{x}" y="{y}" fill="{fill}" font-size="{size}" font-family="{font}" font-weight="{weight}" text-anchor="{anchor}"{ls} opacity="{op}">{s}</text>'

def circle(cx,cy,r,fill,stroke=None,sw=2,op=1):
    s=f' stroke="{stroke}" stroke-width="{sw}"' if stroke else ''
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"{s} opacity="{op}"/>'

# ---------- shared chrome: the colour-bar HUD ----------
GAME_COLORS=[('I',MEMORY),('II',SENSE),('III',INHIBIT),('IV',DEEP),('V',WARN)]
def hud(w, active=0, done=0, score='12,480', streak='7'):
    out=[rect(0,0,w,52,'#12141a')]
    out.append(rect(0,51,w,1,LINE))
    out.append(text(30,26,'SCORE',FAINT,9,MONO,'500',spacing='1.5'))
    out.append(text(30,42,score,TEXT,19,MONO,'500'))
    bx=120; bw=(w-430)/5
    for i,(n,c) in enumerate(GAME_COLORS):
        x=bx+i*(bw+4)
        filled = i<done
        out.append(rect(x,12,bw,30,CARD2,3))
        if filled: out.append(rect(x,12,bw,30,c,3))
        if i==active: out.append(rect(x,12,bw,30,'none',3,stroke=TEXT,sw=2))
        out.append(text(x+bw/2,32,n,INK if filled else DIM,11,MONO,'500',anchor='middle'))
    out.append('<path d="M'+str(w-152)+',22 C'+str(w-152)+',26 '+str(w-156)+',27 '+str(w-156)+',31 a4,4 0 0 0 8,0 c0,-2 -2,-3 -3,-4 C'+str(w-150)+',25 '+str(w-152)+',24 '+str(w-152)+',22 Z" fill="'+MEMORY+'"/>')
    out.append(text(w-140,32,streak,MEMORY,13,MONO))
    out.append(rect(w-62,14,38,26,CARD2,8,stroke=LINE))
    out.append(text(w-43,33,'M',DIM,13,MONO,'500',anchor='middle'))
    return ''.join(out)

def aperture(x,y,w,h,tag='neutral 18%'):
    """the signature neutral viewing window"""
    out=[rect(x-6,y-6,w+12,h+12,'#0d0f13',12)]
    out.append(rect(x,y,w,h,GREY18,10))
    out.append(text(x+w-10,y+h-8,tag.upper(),'#00000055',8,MONO,anchor='end',spacing='1'))
    return ''.join(out),(x,y,w,h)

def panel_head(x,y,w,eyebrow,title,claim,c):
    out=[rect(x,y,w,86,CARD2,0)]
    out.append(rect(x,y+86,w,2,c))
    out.append(text(x+28,y+28,eyebrow,SENSE,10,MONO,spacing='2'))
    out.append(text(x+28,y+58,title,TEXT,27,DISPLAY,'800'))
    out.append(text(x+28,y+78,claim,DIM,13,BODY))
    return ''.join(out)

def slab(x,y,w,h,title,rows):
    out=[rect(x,y,w,h,CARD2,8,stroke=LINE)]
    out.append(text(x+15,y+22,title.upper(),FAINT,10,MONO,'500',spacing='1.2'))
    yy=y+44
    for k,v in rows:
        out.append(text(x+15,yy,k,DIM,12,MONO))
        out.append(text(x+w-15,yy,v,TEXT,12,MONO,anchor='end'))
        yy+=22
    return ''.join(out)

def meter(x,y,w,frac,c):
    return rect(x,y,w,7,CARD3,4)+rect(x,y,int(w*frac),7,c,4)

def frame(w,h,inner):
    return px(w,h, rect(0,0,w,h,VOID)+inner)

# =====================================================================
# 1. HERO  — the landing screen
# =====================================================================
def hero():
    W,H=1280,760; o=[rect(0,0,W,H,VOID)]
    o.append(hud(W,active=-1,done=0))
    o.append(text(80,150,'Five experiments · sound on',SENSE,13,MONO,spacing='2.5'))
    for i,line in enumerate(['You are not','seeing this.']):
        o.append(text(80,150+60+i*70,line,TEXT,68,DISPLAY,'800'))
    o.append(text(80,150+60+2*70,'You are guessing.',MEMORY,68,DISPLAY,'800'))
    lede=['Perception is a prediction your brain checks against the',
          'light, and memory supplies the prediction. Five experiments,',
          'each built to catch that happening in you.']
    for i,l in enumerate(lede):
        o.append(text(80,430+i*24,l,DIM,16,BODY))
    o.append(rect(80,520,210,50,MEMORY,10))
    o.append(text(185,551,'Start experiment I',INK,15,DISPLAY,'800',anchor='middle'))
    o.append(rect(304,520,190,50,'none',10,stroke=LINE))
    o.append(text(399,551,'Watch a bot play',TEXT,15,DISPLAY,'800',anchor='middle'))
    # six-bar legend
    lx=80
    for c in [MEMORY,SENSE,INHIBIT,GOOD,WARN,DEEP]:
        o.append(rect(lx,610,64,8,c)); lx+=66
    o.append(text(80,648,'Gold is prediction. Cyan is sensation. Rose is inhibition.',FAINT,12,BODY))
    # live circuit on the right
    cx0=900; cy0=420
    nodes={'retina':(cx0-40,cy0+150,17,'#8d97a6'),'V1':(cx0+70,cy0+90,30,SENSE),
           'pulvinar':(cx0+70,cy0-40,25,INHIBIT),'insula':(cx0+250,cy0-40,27,MEMORY),
           'higher':(cx0+250,cy0+120,24,DEEP)}
    # edges
    def edge(a,b,c,wd,dash=False):
        ax,ay,ar,_=nodes[a]; bx,by,br,_=nodes[b]
        d=f' stroke-dasharray="4 4"' if dash else ''
        return f'<line x1="{ax}" y1="{ay}" x2="{bx}" y2="{by}" stroke="{c}" stroke-width="{wd}" opacity="0.6"{d}/>'
    o.append(edge('retina','V1','#8d97a6',2))
    o.append(edge('insula','V1',MEMORY,4))
    o.append(edge('insula','pulvinar',INHIBIT,3))
    o.append(edge('pulvinar','V1',INHIBIT,3))
    o.append(edge('V1','higher',SENSE,3))
    for name,(x,y,r,c) in nodes.items():
        o.append(circle(x,y,r,CARD,stroke=c))
        o.append(text(x,y+r+16,name,c,11,MONO,anchor='middle'))
    # moving packets
    for (x,y,c) in [(cx0+150,cy0-40,MEMORY),(cx0+70,cy0+25,INHIBIT),(cx0+15,cy0+120,'#8d97a6')]:
        o.append(circle(x,y,4,c))
    o.append(text(cx0+90,cy0-120,'insula → V1 → pulvinar → V1',FAINT,11,MONO,anchor='middle'))
    o.append(text(cx0+90,cy0-103,'the pincer, live',DIM,12,BODY,anchor='middle'))
    return frame(W,H,''.join(o))

# =====================================================================
# 2. GAME I — Drain the colour
# =====================================================================
def game1():
    W,H=1280,720; o=[rect(0,0,W,H,VOID)]; o.append(hud(W,active=0,done=0,score='360'))
    o.append(panel_head(40,80,W-80,'EXPERIMENT I · THE BANANA PROBLEM','Drain the colour',
        'A familiar object keeps its remembered colour after the light stops supplying it.',MEMORY))
    # left: aperture with a banana
    ap,(ax,ay,aw,ah)=aperture(120,220,360,360)
    o.append(ap)
    # banana shape, slightly yellow still
    o.append(f'<path d="M{ax+60},{ay+230} C{ax+75},{ay+90} {ax+200},{ay+30} {ax+320},{ay+55} C{ax+270},{ay+90} {ax+240},{ay+150} {ax+230},{ay+210} C{ax+215},{ay+300} {ax+140},{ay+320} {ax+65},{ay+290} Z" fill="#d9c23a"/>')
    o.append(rect(150,610,300,26,CARD3,13))
    o.append(circle(300,623,12,MEMORY))   # slider thumb mid
    o.append(text(300,672,'Shape 1 of 4 · drag to neutral grey',DIM,13,BODY,anchor='middle'))
    # right: instrument
    o.append(slab(560,220,340,120,'Your instrument',[('pulse rate','6.2 Hz'),('','')]))
    o.append(text(575,312,'Silence means zero chroma.',FAINT,12,BODY))
    o.append(slab(560,360,340,150,'Locked so far',[('Strawberry','+0.31'),('Unnamed form','+0.02'),('Leaf','—')]))
    o.append(rect(560,530,160,46,MEMORY,10)); o.append(text(640,559,'Lock it in',INK,14,DISPLAY,'800',anchor='middle'))
    o.append(rect(730,530,170,46,'none',10,stroke=LINE)); o.append(text(815,559,'Play the pulse',TEXT,14,DISPLAY,'800',anchor='middle'))
    o.append(slab(930,220,310,290,'What is being measured',[]))
    wrap=['How far past true grey you have','to push a familiar object before','it stops looking like its own','colour — compared against a shape','that has no remembered colour.']
    for i,l in enumerate(wrap): o.append(text(945,262+i*22,l,DIM,12.5,BODY))
    o.append(text(945,420,'▸ beating drone: gold',MEMORY,12,MONO))
    o.append(text(945,442,'▸ control: cyan',SENSE,12,MONO))
    return frame(W,H,''.join(o))

# =====================================================================
# 3. GAME II — Ghost in the grid
# =====================================================================
def game2():
    W,H=720,720; o=[rect(0,0,W,H,VOID)]
    o.append(panel_head(40,40,W-80,'EXPERIMENT II · LEARNING YOU CANNOT REPORT','Ghost in the grid',
        'Your hands can learn an order your report knows nothing about.',SENSE))
    ap,(ax,ay,aw,ah)=aperture(130,180,440,300,'response pads')
    o.append(ap)
    labels=['D','F','J','K']; lit=1
    for i in range(4):
        px0=ax+30+i*105
        on = i==lit
        col = MEMORY if on else '#5a5a5a'
        o.append(rect(px0,ay+90,88,88,col,11,stroke='#fff0c4' if on else '#4d4d4d',sw=2))
        o.append(text(px0+44,ay+140,labels[i],'#00000099',14,MONO,anchor='middle'))
    o.append(text(350,520,'block 3 of 6 · trial 9 of 16',DIM,13,MONO,anchor='middle'))
    # stats + combo
    o.append(slab(130,560,210,130,'This run',[('trials','41 / 96'),('accuracy','93%'),('median RT','421 ms')]))
    o.append(slab(360,560,210,130,'Block',[('block 3 ◀','hidden order'),('block 4','—'),('block 5','—')]))
    o.append(text(130,540,'×3',MEMORY,13,MONO))
    o.append(rect(160,532,180,5,CARD3,3)); o.append(rect(160,532,120,5,MEMORY,3))
    return frame(W,H,''.join(o))

# =====================================================================
# 4. GAME III — The pincer
# =====================================================================
def game3():
    W,H=1280,720; o=[rect(0,0,W,H,VOID)]; o.append(hud(W,active=2,done=2,score='4,120'))
    o.append(panel_head(40,80,W-80,'EXPERIMENT III · INSULA, PULVINAR, V1','The pincer',
        'Confidence in a prediction amplifies it and shuts the gate on the senses at once.',INHIBIT))
    # left: sliders
    o.append(text(90,230,'You ran 71% correct and followed a confident wrong cue 3 times.',TEXT,14,BODY))
    o.append(text(90,252,'Now set the three connections and beat yourself.',DIM,13,BODY))
    edges=[('insula → V1','excitatory',0.35,MEMORY),('insula ⊣ pulvinar','inhibitory',0.70,INHIBIT),('pulvinar ⊣ V1','inhibitory',0.30,INHIBIT)]
    yy=300
    for lbl,kind,val,c in edges:
        o.append(text(90,yy,lbl,DIM,12,MONO)); o.append(text(430,yy,f'{val:.2f}',TEXT,12,MONO,anchor='end'))
        o.append(rect(90,yy+10,340,6,CARD3,3)); o.append(circle(90+int(340*val),yy+13,10,c))
        yy+=64
    o.append(rect(90,yy+6,180,46,MEMORY,10)); o.append(text(180,yy+35,'Run 600 trials',INK,14,DISPLAY,'800',anchor='middle'))
    o.append(rect(280,yy+6,180,46,'none',10,stroke=LINE)); o.append(text(370,yy+35,'Show the optimum',TEXT,14,DISPLAY,'800',anchor='middle'))
    # right: circuit + result
    cx0=820; cy0=340
    nodes={'retina':(cx0-40,cy0+140,16,'#8d97a6'),'V1':(cx0+60,cy0+80,28,SENSE),
           'pulvinar':(cx0+60,cy0-40,24,INHIBIT),'insula':(cx0+230,cy0-40,26,MEMORY),'higher':(cx0+230,cy0+110,22,DEEP)}
    def ed(a,b,c,wd):
        ax,ay,_,_=nodes[a]; bx,by,_,_=nodes[b]
        return f'<line x1="{ax}" y1="{ay}" x2="{bx}" y2="{by}" stroke="{c}" stroke-width="{wd}" opacity="0.6"/>'
    o.append(ed('retina','V1','#8d97a6',2)); o.append(ed('insula','V1',MEMORY,3))
    o.append(ed('insula','pulvinar',INHIBIT,5)); o.append(ed('pulvinar','V1',INHIBIT,3)); o.append(ed('V1','higher',SENSE,2))
    for name,(x,y,r,c) in nodes.items():
        o.append(circle(x,y,r,CARD,stroke=c)); o.append(text(x,y+r+15,name,c,10,MONO,anchor='middle'))
    o.append(slab(cx0-60,cy0+200,420,150,'Across all three worlds',
        [('accuracy','82%'),('false percepts','14%'),('score','68.0'),('regime','balanced')]))
    o.append(meter(cx0-45,cy0+335,390,0.68,GOOD))
    return frame(W,H,''.join(o))

# =====================================================================
# 5. GAME IV — Peel the percept
# =====================================================================
def game4():
    W,H=1280,720; o=[rect(0,0,W,H,VOID)]; o.append(hud(W,active=3,done=3,score='6,540'))
    o.append(panel_head(40,80,W-80,'EXPERIMENT IV · WHAT YOU SAW BUT NEVER SAID','Peel the percept',
        'To show something, the visual system has to hide something else.',DEEP))
    # left: a plain square on paper
    ap,(ax,ay,aw,ah)=aperture(130,220,300,300,'figure')
    o.append(ap)
    o.append(rect(ax+50,ay+50,aw-100,ah-100,PAPER,0,stroke=INK,sw=3))
    # right: attribute bank
    o.append(text(480,250,'Say what you see',TEXT,19,DISPLAY,'800'))
    o.append(text(480,275,'Click these in the order they occur to you.',DIM,13,BODY))
    attrs=[('A square',True),('Its surface is white',True),('Its outline is black',False),
           ('It sits on a white ground',False),('It is palm-sized',False),('Something holds it up',False)]
    xx=480; yy=300
    for lbl,picked in attrs:
        w=len(lbl)*8.4+30
        if xx+w>1240: xx=480; yy+=44
        o.append(rect(xx,yy,w,34,DEEP if picked else CARD2,17,stroke=DEEP if picked else LINE))
        o.append(text(xx+w/2,yy+22,lbl,INK if picked else TEXT,13,BODY,anchor='middle'))
        xx+=w+10
    o.append(slab(480,440,760,120,'Your order',[]))
    o.append(text(495,485,'1. A square    2. Its surface is white',TEXT,13,MONO))
    o.append(text(495,510,'(deeper attributes play a lower note as you pick them)',FAINT,12,BODY))
    return frame(W,H,''.join(o))

# =====================================================================
# 6. GAME V — Ignition
# =====================================================================
def game5():
    W,H=720,720; o=[rect(0,0,W,H,VOID)]
    o.append(panel_head(40,40,W-80,'EXPERIMENT V · THE MOMENT THE MODEL CATCHES','Ignition',
        'Hand the system a stored model and the same noise resolves into an object.',WARN))
    ap,(ax,ay,aw,ah)=aperture(210,170,300,300,'stimulus')
    o.append(ap)
    # noisy field: scatter of ink/paper cells over a faint fish
    o.append(rect(ax,ay,aw,ah,PAPER))
    import random; random.seed(7)
    o.append(f'<ellipse cx="{ax+150}" cy="{ay+150}" rx="90" ry="55" fill="{INK}" opacity="0.5"/>')
    cells=''
    for gy in range(0,aw,10):
        for gx in range(0,ah,10):
            if random.random()<0.42:
                c = PAPER if random.random()<0.5 else INK
                cells+=f'<rect x="{ax+gx}" y="{ay+gy}" width="10" height="10" fill="{c}"/>'
    o.append(cells)
    o.append(text(360,510,'trial 4 · noise 56%',DIM,13,MONO,anchor='middle'))
    o.append(slab(130,540,220,150,'Name it',[('fish',''),('cup',''),('key',''),('tree','')]))
    o.append(slab(370,540,220,150,'Noise level',[('current','56%'),('reversals','2 / 4')]))
    o.append(meter(385,612,190,0.56,WARN))
    return frame(W,H,''.join(o))

# =====================================================================
# 7. CONSOLE — the verification/demo harness
# =====================================================================
def console():
    W,H=1280,840; o=[rect(0,0,W,H,VOID)]; o.append(hud(W,active=-1,done=5,score='24,900'))
    o.append(text(60,130,'VERIFICATION CONSOLE',SENSE,12,MONO,spacing='2.5'))
    o.append(text(60,175,'Prove the five experiments work.',TEXT,40,DISPLAY,'800'))
    # 1 spec
    o.append(rect(60,210,560,260,CARD2,10,stroke=LINE))
    o.append(text(80,240,'1 · SPECIFICATION',TEXT,14,DISPLAY,'800'))
    o.append(text(600,240,'63 passed, 0 failed in 176ms',GOOD,12,MONO,anchor='end'))
    rows=['✓  rng is deterministic for a seed','✓  staircase converges on a hard-but-doable level',
          '✓  chroma drives beat rate to zero at neutral','✓  the optimum is interior, not a corner',
          '✓  painter > bayesian > camera','✓  a shut gate sounds duller than an open one']
    for i,r in enumerate(rows): o.append(text(80,270+i*26,r,GOOD if '✓' in r else INHIBIT,12.5,MONO))
    # 2 audio
    o.append(rect(640,210,580,260,CARD2,10,stroke=LINE))
    o.append(text(660,240,'2 · AUDIO AND VISUAL AIDS',TEXT,14,DISPLAY,'800'))
    cues=['tick','pad 1','pad 4','correct','wrong','streak','excite','inhibit','gate','depth','ignite','medal']
    cxp=660; cyp=262
    for c in cues:
        w=len(c)*8+22
        if cxp+w>1200: cxp=660; cyp+=40
        o.append(rect(cxp,cyp,w,30,'none',8,stroke=LINE)); o.append(text(cxp+w/2,cyp+20,c,TEXT,12,BODY,anchor='middle'))
        cxp+=w+8
    o.append(text(660,cyp+70,'chroma drone',FAINT,11,MONO))
    o.append(rect(660,cyp+80,400,8,CARD3,4)); o.append(circle(660,cyp+84,9,GOOD))
    o.append(text(660,cyp+112,'beat rate: silent — neutral',GOOD,12,MONO))
    # 3 personas
    o.append(rect(60,490,560,160,CARD2,10,stroke=LINE))
    o.append(text(80,520,'3 · SYNTHETIC PARTICIPANTS',TEXT,14,DISPLAY,'800'))
    for i,(nm,val,c) in enumerate([('Painter',79.1,MEMORY),('Bayesian',57.1,SENSE),('Camera',14.7,DIM)]):
        yy=548+i*30
        o.append(text(80,yy,nm,DIM,12.5,BODY)); o.append(text(600,yy,f'{val}',TEXT,12,MONO,anchor='end'))
        o.append(meter(170,yy-10,360,val/100,c))
    # 4 landscape heatmap
    o.append(rect(640,490,580,310,CARD2,10,stroke=LINE))
    o.append(text(660,520,'4 · PINCER LANDSCAPE',TEXT,14,DISPLAY,'800'))
    o.append(text(1200,520,'interior optimum confirmed',GOOD,11,MONO,anchor='end'))
    N=11; cell=20; gx0=720; gy0=540
    import random as rnd; rnd.seed(3)
    best=(5,3)
    for yi in range(N):
        for xi in range(N):
            # green centre, rose top-right, cyan bottom-left-ish
            d=abs(xi-5)/5; dy=abs(yi-4)/5
            if xi>7 and yi>7: col=INHIBIT
            elif xi<3 and yi<3: col=SENSE
            else: col=GOOD
            op=0.2+0.75*(1-(d+dy)/2)
            o.append(rect(gx0+xi*cell,gy0+yi*cell,cell-2,cell-2,col,2,op=max(0.12,op)))
    bx,by=best
    o.append(rect(gx0+bx*cell-1,gy0+by*cell-1,cell,cell,'none',2,stroke='#fff',sw=2))
    o.append(text(gx0,gy0+N*cell+22,'insula → V1 →',FAINT,10,MONO))
    o.append(text(60,820,'Same engine, same games, same sounds as the suite itself. Nothing is mocked.',FAINT,12,BODY))
    return frame(W,H,''.join(o))

# =====================================================================
# 8. BANNER — wide social/open-graph image
# =====================================================================
def banner():
    W,H=1280,420; o=[rect(0,0,W,H,VOID)]
    o.append(rect(0,0,W,H,'#12141a'))
    # faint grid
    g=''
    for x in range(0,W,44): g+=f'<line x1="{x}" y1="0" x2="{x}" y2="{H}" stroke="{LINE}" stroke-width="0.5" opacity="0.25"/>'
    for y in range(0,H,44): g+=f'<line x1="0" y1="{y}" x2="{W}" y2="{y}" stroke="{LINE}" stroke-width="0.5" opacity="0.25"/>'
    o.append(g)
    o.append(text(80,150,'BEST GUESS',TEXT,72,DISPLAY,'800'))
    o.append(text(84,205,'Five playable experiments on how memory builds what you see',DIM,20,BODY))
    # colour bars
    lx=80
    for n,c in GAME_COLORS:
        o.append(rect(lx,250,180,14,c)); o.append(text(lx,290,n,c,14,MONO)); lx+=200
    o.append(text(80,350,'perception · implicit memory · the insula–pulvinar–V1 pincer · the phenomenal gradient · ignition',FAINT,14,MONO))
    o.append(text(80,378,'open source · MIT · runs in any browser · no install · sound on',SENSE,13,MONO))
    return frame(W,H,''.join(o))

JOBS=[('banner',banner),('hero',hero),('game-1-colour',game1),('game-2-grid',game2),
      ('game-3-pincer',game3),('game-4-gradient',game4),('game-5-ignition',game5),('console',console)]

for name,fn in JOBS:
    svg=fn()
    out=os.path.join(OUT,name+'.png')
    cairosvg.svg2png(bytestring=svg.encode(),write_to=out,output_width=None)
    print(f'  {name}.png  {os.path.getsize(out)//1024} kB')
print('done')
