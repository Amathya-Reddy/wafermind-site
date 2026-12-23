import { $, modal, esc } from './views.js'
import { destination, dispatch, pack, publicRun, repo, serialDraft, snapshot, viewer } from './ihp.js'

const external=(href,text)=>'<a href="'+esc(href)+'" target="_blank" rel="noopener noreferrer">'+esc(text)+' ↗</a>'
const layout='/assets/build/tt_um_amathya_reddy_serial_bridge.gds'
const approved=['GDSII-and-metrics','GDS_logs','tt_submission','precheck_reports','gds_render','gatelevel_test_results','RTL-test-results']

// Read public run metadata only. Never retain a GitHub credential for polling.
async function follow(base,id,element,signal) {
  const link=external(base.web+'/runs/'+id,'Build '+id+' on GitHub')
  const read=async path=>{
    const response=await fetch(base.api+'/runs/'+id+path,{credentials:'omit',signal,redirect:'error',referrerPolicy:'no-referrer'})
    if(!response.ok)throw Error()
    return response.json()
  }
  element.innerHTML=link+' · Waiting for build status'
  try{
    for(let i=0;i<42&&!signal.aborted&&element.isConnected;i++){
      const run=await read('')
      if(run.id!==id||!String(run.path).startsWith('.github/workflows/ihp.yml'))throw Error()
      element.innerHTML=link+' · '+esc(run.conclusion||run.status.replaceAll('_',' '))
      if(run.status==='completed'){
        const artifacts=(await read('/artifacts')).artifacts
        for(const a of artifacts){
          if(!a.expired&&Number.isSafeInteger(a.id)&&approved.includes(a.name))
            element.insertAdjacentHTML('beforeend','<div>'+external(base.web+'/runs/'+id+'/artifacts/'+a.id,a.name)+'</div>')
        }
        return
      }
      await new Promise(resolve=>setTimeout(resolve,30000))
    }
  }catch{
    if(!signal.aborted)element.innerHTML=link+' · Open GitHub to check progress and download files.'
  }
}

export function showIhp(project, openExample, saveRun) {
  const current=snapshot(project)
  const last=project.ihpRun
  const validLast=last&&Number.isSafeInteger(last.id)&&last.id>0&&typeof last.repo==='string'
  modal('Tiny Tapeout · IHP 130 nm',
    '<div class="ihp-grid"><section><h3>Build the current RTL</h3>'+
    '<p><code>'+esc(current.top||'Select a top module')+'</code> · '+current.files.length+' RTL files</p>'+
    (current.counter?'<p>The starter counter gets a Tiny Tapeout wrapper with active-low reset and count on the output pins.</p>':'')+
    '<div class="pair"><label>Tiles<select id="ihp-tiles">'+['1x1','1x2','2x2','3x2','4x2','4x4'].map(t=>'<option '+(t===(current.counter?'1x1':'2x2')?'selected':'')+'>'+t+'</option>').join('')+'</select></label>'+
    '<label>Clock (MHz)<input type="number" min="0.01" max="200" step="0.000001" value="10" id="ihp-clock"></label></div>'+
    '<p id="ihp-scope"></p>'+
    '<label>GitHub repository<input spellcheck="false" autocomplete="off" id="ihp-repo" value="'+esc(validLast?last.repo:repo)+'"></label>'+
    '<p>Use a repository you can run Actions in. You can '+external('https://github.com/'+repo+'/fork','fork this project')+' and enable Actions on main.</p>'+
    '<label class="ihp-consent"><input id="ihp-public" type="checkbox">I can share these sources, logs and artifacts on GitHub. Public repositories expose them publicly.</label>'+
    '<div class="row"><button class="primary" id="ihp-copy">Copy project code</button><span id="ihp-workflow"></span></div>'+
    '<p id="ihp-paste">On GitHub, select Run workflow, paste the code in Project, then run it on main.</p>'+
    '<details><summary>Run directly from Wafermind</summary>'+
    '<p>Use a short-lived fine-grained GitHub token with Actions write access only for the chosen repository. It goes directly to GitHub for this request and is never saved by Wafermind.</p>'+
    '<label>One-use authorization<input type="password" id="ihp-key" autocomplete="off" spellcheck="false"></label>'+
    '<button id="ihp-run" class="primary">Run IHP build</button></details>'+
    '<div role="status" id="ihp-status"></div><div id="ihp-run-link"></div></section>'+
    '<section><h3>UART · I²C · SPI reference</h3>'+
    '<a href="'+viewer+'" target="_blank" rel="noopener noreferrer"><img width="420" height="314" src="/assets/build/serial-layout.png" alt="Open the routed serial bridge in the interactive layout viewer"></a>'+
    '<p>Verified reference layout · 2 × 2 tiles · 10 MHz · 10/10 prechecks passed. These files belong to the original example.</p>'+
    '<div class="row"><a download href="'+layout+'">Download GDSII</a>'+external(viewer,'View layers')+external(publicRun,'Reports')+'</div>'+
    '<button id="ihp-example">Load example in editor</button>'+
    '<details><summary>Custom RTL requirements</summary><p>Use a tt_um_ top module with the standard ports ui_in, uo_out, uio_in, uio_out, uio_oe, clk, rst_n and ena. The five buses are 8 bits wide. The IHP build uses the clock and tile settings here.</p>'+
    '<p>GitHub packages the layout in GDSII-and-metrics. Download GDS_logs, tt_submission and precheck_reports for the full results. GitHub sign-in may be required.</p></details></section></div>',true)
  const controller=new AbortController()
  const status=$('ihp-status'), output=$('ihp-run-link'), key=$('ihp-key')
  $('modal').addEventListener('close',()=>{key.value='';controller.abort()},{once:true})
  const settings=()=>[$('ihp-tiles').value,Math.round(Number($('ihp-clock').value)*1e6)]
  const update=()=>{
    const [tiles,hz]=settings()
    $('ihp-scope').textContent=current.serial&&tiles==='2x2'&&hz===10000000
      ?'The original serial design runs RTL tests, layout, precheck and gate-level tests.'
      :'Custom RTL runs layout and precheck only. Editor testbenches stay here. Run simulation separately on Azure.'
    status.textContent=''
    $('ihp-workflow').textContent=''
    try{$('ihp-workflow').innerHTML=external(destination($('ihp-repo').value.trim()).web+'/workflows/ihp.yml','Run on GitHub')}catch{}
  }
  for(const id of ['ihp-tiles','ihp-clock','ihp-repo'])$(id).oninput=update
  update()
  if(validLast)try{output.innerHTML=external(destination(last.repo).web+'/runs/'+last.id,'Previous IHP build '+last.id)}catch{}
  $('ihp-example').onclick=()=>{openExample(serialDraft(crypto.randomUUID()))}
  let busy=false
  async function start(direct){
    if(busy)return
    busy=true
    const credential=direct?key.value.trim():''
    key.value=''
    const name=$('ihp-repo').value.trim()
    try{
      if(!$('ihp-public').checked)throw Error('Confirm that this design can be shared before continuing.')
      const base=destination(name)
      const code=await pack(current,...settings())
      if(controller.signal.aborted||!status.isConnected)return
      if(!direct){
        try{
          await navigator.clipboard.writeText(code)
          status.textContent='Project code copied. Paste it into the GitHub workflow.'
        }catch{
          status.innerHTML='<label>Copy this project code<textarea readonly id="ihp-code"></textarea></label>'
          $('ihp-code').value=code
          $('ihp-code').select()
        }
        return
      }
      status.textContent='Submitting to GitHub…'
      $('ihp-run').disabled=true
      const id=await dispatch(fetch,name,code,credential)
      if(!status.isConnected||controller.signal.aborted)return
      status.textContent='Build accepted. Follow it on GitHub to cancel or review the reports.'
      if(id){
        saveRun({repo:name,id})
        follow(base,id,output,controller.signal)
      }else output.innerHTML=external(base.web+'/workflows/ihp.yml','Open the workflow')
    }catch(e){
      if(status.isConnected){
        status.textContent=e instanceof TypeError?'Could not confirm submission. Check GitHub before trying again.':e.message
        $('ihp-run').disabled=false
      }
    }finally{busy=false}
  }
  $('ihp-copy').onclick=()=>start(false)
  $('ihp-run').onclick=()=>start(true)
}
