export const style = `
:host{display:block;--dim:#aac0d0;--edge:#26394b;--ink:#f1f7ff;--mint:#62eed0;--mono:Plex,ui-monospace,monospace;font:15px/1.45 Geist,system-ui,sans-serif;color:var(--ink);background:radial-gradient(ellipse at top left,#102538,#080f19 58%);min-height:calc(100dvh - 66px);color-scheme:dark}
*{box-sizing:border-box} h1,h2,h3,p{margin:0} a,button,select,input{font:inherit} a{color:var(--mint);text-decoration:none}
button,select,.button{cursor:pointer;background:#102031;border:1px solid #31465b;border-radius:9px;color:var(--ink);font-size:13px;font-weight:550;min-height:38px;padding:7px 12px;transition:background .16s,border-color .16s}
button:hover,select:hover,.button:hover{background:#193249;border-color:#547690}button:disabled{opacity:.44;cursor:default}
:focus-visible{outline:2px solid var(--mint);outline-offset:2px}button[aria-pressed=true],button[aria-current=step],button[aria-current=page]{background:#153637;border-color:var(--mint);color:var(--mint)}
button.hot{background:var(--mint);border-color:var(--mint);color:#072828;font-weight:700}button.hot:hover{background:#92f8dd}
.wrap{max-width:1860px;margin:auto;padding:clamp(14px,1.3vw,23px) clamp(16px,2.5vw,48px) 24px}
.wrap:fullscreen{overflow:auto;background:#080f19;max-width:none}
.row,.actions,.pills,footer,.bar,.title,nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.row,footer,.bar,.title{justify-content:space-between}
.title{margin-bottom:18px}
h1{font-size:clamp(24px,2.1vw,39px);font-weight:600;letter-spacing:-.045em;line-height:1.19}
.eyebrow,small,.code{font:12px/1.46 var(--mono);letter-spacing:.02em;color:var(--dim)}
.eyebrow{margin-bottom:6px;text-transform:uppercase;color:var(--mint)}
.deck{display:grid;grid-template-columns:clamp(306px,24vw,420px) minmax(0,1fr) clamp(323px,26vw,448px);gap:13px;align-items:stretch}
.panel,dialog{background:#0e1a28;border:1px solid var(--edge);border-radius:15px;min-width:0;overflow:hidden}
header,.bar{padding:14px 16px;border-bottom:1px solid var(--edge)}
header strong{font-size:16px;letter-spacing:-.025em}#meter{height:4px;background:#243647;border-radius:2px;margin-top:10px}#meter i{display:block;height:100%;border-radius:2px;background:var(--mint);transition:width .25s}
.viewport,.lesson{display:flex;flex-direction:column}
.bar{padding:10px;gap:6px}.bar button{font-size:12px;min-height:34px;padding:6px 9px}.pills{gap:4px}
#area{position:relative;flex:1;min-height:clamp(380px,48dvh,760px);background:#081421;isolation:isolate}
canvas{display:block;width:100%} #plan{position:absolute;inset:0;height:100%;touch-action:none;cursor:grab} #plan:active{cursor:grabbing}
#coord{position:absolute;right:10px;top:10px;padding:5px 9px;font:12px var(--mono);background:#081421df;color:var(--dim);pointer-events:none;border-radius:5px}
#zoom{position:absolute;right:12px;bottom:12px;display:flex;gap:5px}#zoom button{font-size:16px;padding:4px 10px;min-width:35px;background:#112437e8}
#zoom button:hover{background:#23415e}

.lesson{padding:18px;gap:12px}.lesson .row{gap:5px}
#kind{font:12px var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--accent)}
#head{font-size:clamp(23px,1.65vw,32px);line-height:1.2;letter-spacing:-.025em;font-weight:610;margin:6px 0}
#metric{color:var(--dim);font-size:13px}
#save{color:var(--mint);min-height:32px;font-size:12px;padding:4px 8px}
nav{display:grid;grid-template-columns:repeat(4,1fr);gap:5px}nav button{min-width:0;padding:7px 0;min-height:33px;font:12px var(--mono);background:#132438}
nav button.seen{border-bottom-color:var(--accent)}
h3{font-size:18px;line-height:1.3;letter-spacing:-.025em;margin-bottom:5px}
p{line-height:1.48;color:#c2d2e1;font-size:14px}
#inside{min-height:126px}.inset{margin-top:auto}
#detail,#section{border-radius:8px;border:1px solid var(--edge);height:96px;margin-top:6px}
#section{height:88px}#slice{margin-top:6px}#note{font:11px/1.4 var(--mono);display:block;color:var(--dim);margin-top:6px}
#playbar{display:grid;grid-template-columns:auto auto 1fr;gap:6px}#playbar button{padding:8px}
footer{padding:15px 2px 0;align-items:start}footer p{font-size:13px;max-width:830px;color:var(--dim)}
dialog{padding:0;background:#0e1b2b;color:var(--ink);max-width:min(930px,95vw);max-height:86dvh;overflow:auto;width:900px}
dialog::backdrop{background:#020713c9;backdrop-filter:blur(5px)}
dialog header{position:sticky;top:0;z-index:2;background:#0e1b2b}
.body{padding:19px}dialog h3{margin-top:15px}dialog .row{gap:9px}dialog p{margin:6px 0 14px}
.log{display:grid;grid-template-columns:140px 1fr;gap:15px;padding:12px 0;border-bottom:1px solid var(--edge)}.log b{color:var(--mint);font-size:14px}.log p{margin:0}
pre{font:13px/1.5 var(--mono);padding:12px;white-space:pre-wrap;overflow-wrap:anywhere;background:#07121f;color:#b8efe0;border-radius:10px}
#result{font:13px/1.45 var(--mono);color:var(--mint)}#won{position:absolute;bottom:16%;left:50%;transform:translateX(-50%);padding:9px 14px;border-radius:16px;color:#a5ffdf;background:#092823eb;box-shadow:0 0 0 1px #5de8bb;white-space:nowrap;pointer-events:none;font-size:14px;z-index:3}
[hidden]{display:none!important}
:host{background:radial-gradient(ellipse at 30% 0%,#10273c 0,transparent 52%),#080f19}
h1{font-size:clamp(25px,2.05vw,40px)}
.eyebrow,#phase{color:var(--mint);font-size:11px;letter-spacing:.12em;text-transform:uppercase}
.title .actions button{padding-inline:16px}
button.hot{background:linear-gradient(105deg,#63f0cf,#59e1de);box-shadow:0 3px 17px #39ffce11}
.panel{background:linear-gradient(110deg,#111f30,#0d1926);box-shadow:0 8px 30px #0002}
#route,#layers{display:flex;flex-direction:column}
#route header{background:linear-gradient(135deg,#173440,#10212e);padding:12px 17px}
#locate{background:none;border:none;min-height:25px;padding:0}
#progress{color:#aff7df}
#meter{background:#2c4655;margin-top:6px}
.steps{position:relative;flex:1;min-height:410px}
#list{position:absolute;inset:0;overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:#375164 #0a131e;overscroll-behavior:auto;
 background:radial-gradient(ellipse at 28% 25%,#183f523d 0,transparent 60%),radial-gradient(#1d3444 1px,transparent 1px) 50% 0/21px 21px,#0a1624}
#list:focus-visible{outline-offset:-3px}
.terrain{position:relative;width:100%;isolation:isolate;background:radial-gradient(ellipse at 82% 37%,#6568ae1e 0,transparent 32%),radial-gradient(ellipse at 22% 71%,#1d546343 0,transparent 32%)}
.road{position:absolute;inset:0;width:100%;height:100%;z-index:-1;fill:none;overflow:hidden}
.road path{vector-effect:non-scaling-stroke;stroke-linecap:round}
.ridge{stroke:#233b51;stroke-width:15}
.lane{stroke:#102436;stroke-width:11}
.dots{stroke:#648ca9;stroke-width:3;stroke-dasharray:2 7}
.won{stroke:transparent;stroke-width:4}
.won.lit{stroke:#57e9c6;filter:drop-shadow(0 0 5px #56d5bc)}
#list .stone{position:absolute;transform:translate(-50%,-29px);width:32%;padding:0 1px;display:flex;align-items:center;flex-direction:column;border:0;background:none;color:#d6e6f2;line-height:1.15;gap:3px}
.token{position:relative;display:grid;place-items:center;width:56px;height:56px;border-radius:50%;background:conic-gradient(var(--tone) var(--done),#233f56 0);box-shadow:0 6px 0 #0a1321,0 7px 0 #2a4158,0 9px 14px #000a;transition:transform .25s,box-shadow .25s}
.token b{width:46px;height:46px;border-radius:inherit;display:grid;place-items:center;
 background:radial-gradient(ellipse at 37% 0%,color-mix(in srgb,var(--tone) 38%,#17283c),#112137 78%);
 border:1px solid color-mix(in srgb,var(--tone) 65%,#122537);font:650 18px Geist,sans-serif;color:var(--tone);box-shadow:inset 0 2px 0 #ffffff32,0 2px 4px #0006}
.stone[aria-current=step] .token,.stone:hover .token{transform:translateY(-4px);box-shadow:0 0 0 2px var(--tone),0 5px 0 2px #184355,0 5px 28px color-mix(in srgb,var(--tone) 46%,transparent)}
.stone[aria-current=step] b,.stone.done b{background:linear-gradient(150deg,#eefff3,var(--tone) 66%);color:#0e2436}
.stone[aria-current=step] .name{color:var(--tone)}
.stone .name{font-size:12px;font-weight:580;margin-top:10px;text-wrap:balance}
.stone small{font-size:10px;color:#92acc4}
.jump{display:none}
.bar{min-height:55px;justify-content:center}
.bar .pills{flex-wrap:nowrap;display:flex;width:100%}
.bar button{flex:1 1 auto;white-space:nowrap;padding:6px;font-size:12px;min-height:35px;border:1px solid transparent;background:transparent;color:#bcd1e3}
.bar button:hover{background:#1c3446}
.bar button[aria-pressed=true]{color:var(--mint);background:#173b42;border-color:#34736c}
#modelActions{position:absolute;bottom:12px;left:12px;display:flex;gap:5px}
#modelActions button{padding:4px 10px;font-size:13px}
#insulation{display:flex;gap:6px;align-items:center;cursor:pointer;font-size:14px;color:var(--ink);min-height:32px}
#fillDielectric{accent-color:var(--mint);width:16px;height:16px;margin:0}
#cross{display:flex;align-items:center;gap:10px;flex-basis:100%;font-size:14px;color:var(--ink)}
#cut{flex:1;min-width:54px;width:0;accent-color:var(--mint);cursor:ew-resize;height:32px;margin:0}
#position{font:13px var(--mono);color:var(--mint)}
#mid{min-height:32px;padding:3px 10px}
@media(max-width:420px){
 #cross{gap:6px;font-size:13px}#position{font-size:12px}
 #modelActions{left:6px;gap:3px}#modelActions button{padding:4px 7px;min-height:40px;font-size:12px}
 #zoom{right:6px;gap:3px}
}
.readout{min-height:42px;padding:10px 14px;border-top:1px solid var(--edge);font:12px/1.55 Geist,sans-serif;color:var(--dim);display:flex;flex-wrap:wrap;align-items:center;gap:5px 15px}
#split{display:flex;align-items:center;gap:8px}
#split input{width:115px;accent-color:var(--mint)}
#match{display:grid;grid-template-columns:clamp(94px,9vw,137px) 1fr;align-items:center;gap:16px;padding:14px 16px;border-top:1px solid var(--edge)}
#openDie,#openDetail{padding:0;overflow:hidden;border-radius:9px;background:#081421;display:block;width:100%;cursor:zoom-in}
#openDie:hover,#openDetail:hover{border-color:var(--accent)}
#die{width:100%;aspect-ratio:1;height:auto}
#match small{color:var(--accent);font-size:11px}
#match h3{margin:4px 0 10px}
#match button:not(#openDie),#gdsTools button{font-size:12px;min-height:35px;padding:5px 11px}
#phase{display:block;margin-bottom:5px;font-size:10px;color:var(--accent)}
nav button[aria-current=step]{background:color-mix(in srgb,var(--accent) 12%,#0b1929);border-color:var(--accent);color:var(--accent)}
#openDetail{margin-top:4px}
#detail{border:none;margin:0}
#section{margin-top:5px}
#kind{font-size:11px}
#head{margin-bottom:5px}
#head:before{display:inline-block;content:'';width:10px;height:10px;background:var(--accent);box-shadow:0 0 12px color-mix(in srgb,var(--accent) 48%,transparent);border-radius:3px;vertical-align:middle;margin:-3px 9px 0 0}
#playbar button{min-height:42px}
#result{padding:10px;background:#123038;border:1px solid #276051;border-radius:8px}
.expanded .deck{grid-template-columns:clamp(274px,23vw,380px) minmax(0,1fr)}
.expanded .lesson{display:none}
.expanded #area{min-height:max(390px,calc(100dvh - 440px))}
.expanded:fullscreen #area{min-height:calc(100dvh - 315px)}
#layers header{padding:13px}#layers{min-height:0;contain:size}
.switches{display:flex;gap:5px;margin-top:11px}
.switches button{flex:auto;padding:5px;font-size:12px}
#ledger{position:relative;flex:1;height:0;overflow:auto;min-height:0;scrollbar-width:thin;scrollbar-color:#425a73 transparent;padding:0 8px 14px}
.group{font:11px var(--mono);color:#90acc4;letter-spacing:.1em;text-transform:uppercase;padding:15px 8px 6px}
.record{display:grid;grid-template-columns:auto 1fr auto;gap:6px;align-items:center;border-radius:6px;border:1px solid transparent;padding:1px 5px}
.record input{width:17px;height:17px;accent-color:var(--tone);cursor:pointer}
.record button{background:transparent;border:0;padding:4px;min-height:32px;display:flex;align-items:center;gap:7px;text-align:left}
.record button:hover{color:var(--mint);background:#223949}
.record.marked{border-color:var(--tone);background:#142e3b}
.record i{width:9px;height:9px;background:var(--tone);border-radius:2px}
.record small{margin-left:auto;font-size:11px}
#gdsTools{padding:12px 15px;border-top:1px solid var(--edge)}
#gdsTools .pills{margin:9px 0}
#probe{font:12px/1.55 var(--mono);color:var(--mint);overflow-wrap:anywhere}
@media(min-width:1500px){
 .lesson{padding:21px;gap:15px}#detail{height:119px}#section{height:107px}p{font-size:15px}
 #list .stone .name{font-size:13px}
}
@media(max-width:1260px){
 .wrap{padding-inline:16px}.deck{gap:10px}
 .lesson{padding:14px;gap:10px}.bar{padding:7px}.bar button{font-size:11px;padding-inline:4px}
}
@media(max-width:1150px){
 .deck{grid-template-columns:minmax(0,1fr) minmax(317px,35%)}
 #route{grid-column:1/-1;display:grid;grid-template-columns:1fr auto}
 #route header{padding:8px 14px}
 #route .steps{grid-column:1/-1;grid-row:2;min-height:0;height:272px;overflow:hidden}
 #route.unfold .steps{height:min(70svh,730px)}
 #route .terrain{max-width:600px;margin:auto}
 #route .jump{display:flex;align-items:center;gap:7px;padding:6px 12px}
 #choose{display:block;max-width:250px}
 .actions{gap:6px}
 .title .actions button{padding-inline:10px}
 .stone .name{font-size:13px}
}
@media(max-width:820px){
 .wrap{padding:14px 10px 24px}.title{gap:12px;margin-bottom:10px}
 .deck,.expanded .deck{display:flex;flex-direction:column;gap:10px}
 .expanded .viewport{order:-1}
 #layers{contain:none}#ledger{flex:none;height:310px}
 #area,.expanded #area,.expanded:fullscreen #area{height:clamp(268px,39svh,490px);min-height:0;flex:none}
 .expanded #area,.expanded:fullscreen #area{height:clamp(290px,49svh,610px)}
 .bar{min-height:0}.bar button{font-size:12px;min-height:39px;padding-inline:3px}
 .lesson{overflow:visible;padding:14px 16px;gap:11px}
 #playbar{order:-1;position:sticky;top:4px;background:#0e1a28fa;z-index:2;border-radius:8px;padding:4px 0}
 #inside{min-height:0}
 #zoom button{min-height:40px;min-width:40px}
 #match{padding:10px 12px;gap:13px;grid-template-columns:94px 1fr}
 #match h3{margin:3px 0 7px;font-size:16px}
 .readout{padding:8px 11px;font-size:11px;min-height:34px}
 #coord{font-size:11px}
 nav button,#save{min-height:40px}
 .body{padding:14px}.log{display:block}.log b{display:block;margin-bottom:5px}
 dialog h2{font-size:17px}dialog header.row{display:grid;grid-template-columns:1fr auto}
}
@media(max-width:620px){
 .title .actions{display:flex;width:100%;gap:4px}
 .title .actions button{flex:auto;padding:6px 3px;min-height:40px;font-size:11px}
 #route header{padding:6px 9px;min-width:0}#route header strong{display:none}
 #route .jump{padding:5px 7px;gap:5px}
 #choose{width:48vw;font-size:12px;padding:5px}
 #progress{font-size:11px}#meter{margin-top:3px}
 #fold{font-size:12px;padding-inline:7px}
 #route .steps{height:272px}
 .bar .pills{gap:0}
 .bar button{font-size:11px}
 #match button:not(#openDie){padding-inline:8px;min-height:38px}
 .pills{gap:4px}
 .readout{font-size:11px}
 #layers button{min-height:39px}
 footer{padding:5px;gap:12px}
}
@media(max-width:370px){
 .title .actions button,.bar button{font-size:10px}
 .bar{padding:4px}
 #match{grid-template-columns:72px 1fr;gap:8px;padding:9px}
 #match button:not(#openDie){font-size:11px;padding-inline:6px}
 #match small{font-size:10px}
 #progress{font-size:10px}
 #choose{width:47vw}
 #route header{padding:6px}
 #zoom button{min-width:35px;padding-inline:6px}
 .stone .name{font-size:11px}
 #kind{font-size:11px}
}
@media(max-width:820px) and (max-height:740px){
 #route .steps{height:138px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
`
