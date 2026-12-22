const $=id=>document.getElementById(id);
const format=new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'});
function text(tag,value){
  const el=document.createElement(tag);
  el.textContent=value;
  return el;
}

export function createInbox(tour){
  const box=$('inbox'),items=$('letters'),status=$('inbox-status');
  const more=$('more-mail'),retry=$('retry-mail');
  const pageSize=25;
  let owner=null,folder='unread',count=pageSize,version=0,unsubscribe=null;
  let saving=0,deferred=null;
  function reset(){
    ++version;
    saving=0;deferred=null;
    unsubscribe?.();unsubscribe=null;
    items.replaceChildren();
    status.textContent='';
    retry.hidden=more.hidden=true;
    more.disabled=false;
  }
  function note(message,problem=false){
    status.textContent=message;
    status.toggleAttribute('data-error',problem);
  }
  function card(row,request){
    const article=document.createElement('article');
    const head=document.createElement('div');
    const name=text('h3',row.name);
    name.dir='auto';
    const sent=text('time',format.format(row.sentAt));
    sent.dateTime=row.sentAt.toISOString();
    head.append(name,sent);
    const message=text('p',row.message);
    message.dir='auto';
    article.append(head,message);
    if(row.readAt){
      article.append(text('small','Read '+format.format(row.readAt)));
    }else{
      const button=text('button','Mark as read');
      button.type='button';
      button.className='button secondary';
      button.addEventListener('click',async()=>{
        const mail=tour.getInbox();
        if(!mail||request!==version)return;
        if(!navigator.onLine){note('Reconnect before marking a message as read.',true);return;}
        button.disabled=true;
        button.textContent='Saving…';
        saving++;
        try{
          await mail.markRead(row.id);
          if(request!==version)return;
          note('Message moved to Read.');
        }catch{
          if(request!==version)return;
          button.textContent='Mark as read';button.disabled=false;
          note('Could not mark this message as read. Try again.',true);
        }finally{
          if(request===version && --saving===0 && deferred){
            const render=deferred;
            deferred=null;
            render();
          }
        }
      });
      article.append(button);
    }
    return article;
  }
  function open(target,limit=pageSize){
    reset();
    const mail=tour.getInbox(),request=version;
    if(!mail)return;
    folder=target;count=limit;
    $('unread-messages').setAttribute('aria-pressed',String(folder==='unread'));
    $('read-messages').setAttribute('aria-pressed',String(folder==='read'));
    note(navigator.onLine?'Loading messages…':'You’re offline. Reconnect to see your inbox.');
    function render(rows,hasMore){
      items.replaceChildren(...rows.map(row=>card(row,request)));
      more.hidden=!hasMore;
      if(rows.length)note('');
      else note(folder==='unread'?'You’re all caught up. No unread messages.':'Messages you mark as read will appear here.');
    }
    unsubscribe=mail.subscribe(folder,count,(rows,hasMore)=>{
      if(request!==version||!tour.getInbox())return;
      // A local update can remove a row from the query before its write succeeds.
      // Keep it visible as Saving until the server has acknowledged the change.
      if(saving)deferred=()=>render(rows,hasMore);
      else render(rows,hasMore);
    },()=>{
      if(request!==version)return;
      deferred=null;
      items.replaceChildren();more.hidden=true;retry.hidden=false;
      note('The inbox could not be loaded. Check your connection and try again.',true);
    });
  }
  function sync(){
    const state=tour.status();
    const next=state.primary&&state.user?.emailVerified?state.user.uid:null;
    if(next===owner)return;
    owner=next;
    reset();box.hidden=!owner;
    if(!owner)return;
    open('unread');
    if(location.hash==='#inbox')requestAnimationFrame(()=>{
      if(owner){box.scrollIntoView({block:'start'});$('inbox-title').focus({preventScroll:true});}
    });
  }
  $('read-messages').addEventListener('click',()=>open('read'));
  $('unread-messages').addEventListener('click',()=>open('unread'));
  more.addEventListener('click',()=>open(folder,count+pageSize));
  retry.addEventListener('click',()=>open(folder,count));
  window.addEventListener('offline',()=>{
    if(owner)note('You’re offline. Reconnect to update your inbox.',true);
  });
  window.addEventListener('online',()=>{if(owner)open(folder,count);});
  window.addEventListener('pagehide',()=>{owner=null;reset();box.hidden=true;});
  window.addEventListener('pageshow',event=>{if(event.persisted)sync();});
  return {sync};
}
