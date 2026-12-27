export const style = `
:host{display:block;--dim:#aac0d0;--edge:#26394b;--ink:#f1f7ff;--mint:#62eed0;--mono:Plex,ui-monospace,monospace;font:15px/1.45 Geist,system-ui,sans-serif;color:var(--ink);background:radial-gradient(ellipse at top left,#102538,#080f19 58%);min-height:calc(100dvh - 66px);color-scheme:dark}
*{box-sizing:border-box} h1,h2,h3,p{margin:0} a,button,select,input{font:inherit} a{color:var(--mint);text-decoration:none}
button,select,.button{cursor:pointer;background:#102031;border:1px solid #31465b;border-radius:9px;color:var(--ink);font-size:13px;font-weight:550;min-height:38px;padding:7px 12px;transition:background .16s,border-color .16s}
button:hover,select:hover,.button:hover{background:#193249;border-color:#547690}button:disabled{opacity:.44;cursor:default}
:focus-visible{outline:2px solid var(--mint);outline-offset:2px}button[aria-pressed=true],button[aria-current=step],button[aria-current=page]{background:#153637;border-color:var(--mint);color:var(--mint)}
button.hot{background:var(--mint);border-color:var(--mint);color:#072828;font-weight:700}button.hot:hover{background:#92f8dd}
.wrap{max-width:1860px;margin:auto;padding:clamp(14px,2vw,32px) clamp(16px,3.1vw,60px) 24px}
.wrap:fullscreen{overflow:auto;background:#080f19;max-width:none}
.row,.actions,.pills,footer,.bar,.title,nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.row,footer,.bar,.title{justify-content:space-between}
.title{margin-bottom:18px}
h1{font-size:clamp(24px,2.1vw,39px);font-weight:600;letter-spacing:-.045em;line-height:1.19}
.eyebrow,small,.code{font:12px/1.46 var(--mono);letter-spacing:.02em;color:var(--dim)}
.eyebrow{margin-bottom:6px;text-transform:uppercase;color:var(--mint)}
.deck{display:grid;grid-template-columns:clamp(217px,17vw,295px) minmax(0,1fr) clamp(340px,28vw,458px);gap:13px;align-items:stretch}
.panel,dialog{background:#0e1a28;border:1px solid var(--edge);border-radius:15px;min-width:0;overflow:hidden}
header,.bar{padding:14px 16px;border-bottom:1px solid var(--edge)}
header strong{font-size:16px;letter-spacing:-.025em}#meter{height:4px;background:#243647;border-radius:2px;margin-top:10px}#meter i{display:block;height:100%;border-radius:2px;background:var(--mint);transition:width .25s}
aside{display:flex;flex-direction:column}.steps{position:relative;flex:1;min-height:435px}
#list{position:absolute;inset:0;padding:6px;overflow:auto;scrollbar-width:thin;scrollbar-color:#3a5368 transparent}
#list button{display:grid;width:100%;align-items:center;grid-template-columns:26px 8px 1fr auto;background:transparent;border-color:transparent;gap:8px;padding:8px 7px;text-align:left;font-size:13px}
#list button:hover{background:#172c40}
#list button[aria-current=step]{background:#18363a;border-color:#2c7368}
#list b{font:12px var(--mono);color:var(--dim)}
#list i{width:7px;height:7px;border-radius:2px}
#list .done b{color:var(--mint)}#list small{font-size:11px}
.group{font:11px var(--mono);color:#95a9c0;text-transform:uppercase;padding:14px 8px 5px;letter-spacing:.12em}
#choose{display:none}
.viewport,.lesson{display:flex;flex-direction:column}
.bar{padding:10px;gap:6px}.bar button{font-size:12px;min-height:34px;padding:6px 9px}.pills{gap:4px}
#area{position:relative;flex:1;min-height:clamp(416px,53dvh,730px);background:#081421;isolation:isolate}
canvas{display:block;width:100%} #plan{position:absolute;inset:0;height:100%;touch-action:none;cursor:grab} #plan:active{cursor:grabbing}
#coord{position:absolute;right:10px;top:10px;padding:5px 9px;font:12px var(--mono);background:#081421df;color:var(--dim);pointer-events:none;border-radius:5px}
#zoom{position:absolute;right:12px;bottom:12px;display:flex;gap:5px}#zoom button{font-size:16px;padding:4px 10px;min-width:35px;background:#112437e8}
#zoom button:hover{background:#23415e}
#caption{font-size:12px;color:var(--dim);padding:10px 13px;border-top:1px solid var(--edge)}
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
#detail,#section{border-radius:8px;border:1px solid var(--edge);height:110px;margin-top:6px}
#section{height:95px}#slice{margin-top:6px}#note{font:11px/1.4 var(--mono);display:block;color:var(--dim);margin-top:6px}
#playbar{display:grid;grid-template-columns:auto auto 1fr;gap:6px}#playbar button{padding:8px}
footer{padding:15px 2px 0;align-items:start}footer p{font-size:13px;max-width:830px;color:var(--dim)}
dialog{padding:0;background:#0e1b2b;color:var(--ink);max-width:min(930px,95vw);max-height:86dvh;overflow:auto;width:900px}
dialog::backdrop{background:#020713c9;backdrop-filter:blur(5px)}
dialog header{position:sticky;top:0;z-index:2;background:#0e1b2b}
.body{padding:19px}dialog h3{margin-top:15px}dialog .row{gap:9px}dialog p{margin:6px 0 14px}
.log{display:grid;grid-template-columns:140px 1fr;gap:15px;padding:12px 0;border-bottom:1px solid var(--edge)}.log b{color:var(--mint);font-size:14px}.log p{margin:0}
pre{font:13px/1.5 var(--mono);padding:12px;white-space:pre-wrap;overflow-wrap:anywhere;background:#07121f;color:#b8efe0;border-radius:10px}
#result{font:13px/1.45 var(--mono);color:var(--mint)}[hidden]{display:none!important}
@media(min-width:1450px){.lesson{gap:15px;padding:21px}#detail{height:130px}#section{height:115px}p{font-size:15px}}
@media(max-width:1150px){
 .deck{grid-template-columns:minmax(0,1fr) minmax(324px,36%)}aside.panel{grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between}
 aside header{min-width:220px;border:none;padding:11px 15px}.steps{display:none}#choose{display:block;max-width:95%;margin:7px 12px}
 .actions{gap:5px}#area{min-height:405px}
}
@media(max-width:760px){
 .deck{display:flex;flex-direction:column;gap:9px}.title{gap:11px;margin-bottom:12px}aside header{min-width:0;flex:1}aside strong{display:none}
 #choose{width:64%;padding:7px;margin-left:0;font-size:12px}#area{min-height:0;height:clamp(255px,42dvh,540px);flex:auto}
 .lesson{padding:15px;gap:10px}#inside{min-height:0}.bar{padding:7px 9px}.bar button{font-size:12px;padding:6px 8px}.bar .code{display:none}
 .actions button{padding:7px 9px;font-size:12px}.log{display:block}.log b{display:block;margin-bottom:5px}
 #playbar{position:sticky;top:4px;z-index:2;padding:4px 0;background:#0e1a28fa;border-radius:8px;order:-1}
 .lesson{overflow:visible}footer{gap:12px}#coord{font-size:10px}.actions .button{font-size:12px;padding:8px}
}
@media(max-width:760px){
 .wrap{padding:12px 12px 24px} .title{margin-bottom:10px}
 .actions button,nav button,#choose,#playbar button,.bar button,#save,.button{min-height:40px}
 .bar .pills,.title .actions{width:100%;display:grid;grid-template-columns:1fr 1fr 1fr auto}
 .title .actions{grid-template-columns:repeat(auto-fit,minmax(78px,1fr))}
 .bar button,.actions button{padding-inline:5px}
 #area{height:clamp(225px,35svh,390px)}
 #zoom button{min-height:40px;min-width:40px}
 #caption{padding:7px 12px}
 #choose{font-size:14px}
 .lesson{padding:11px 14px 16px}
 .body{padding:14px}dialog h2{font-size:17px}
 dialog header.row{display:grid;grid-template-columns:1fr auto}
}
@media(max-width:360px){
 .wrap{padding-inline:8px}.bar button,.actions button{padding-inline:2px;font-size:11px}
 #choose{margin-inline:0 7px;font-size:12px}aside header{padding-inline:9px}
 .lesson{padding-inline:10px}#kind{font-size:11px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
`
