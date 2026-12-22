// Firestore rules enforce the role and the only permitted transition. No profile
// field, query string, or browser storage value authorizes reading a message.
export function mailbox(db,store){
  const letters=db.collection(store,'founderMessagesV1');
  return {
    async authorize(){
      try{
        // A successful server lookup is the grant, even for a nonexistent document.
        await db.getDocFromServer(db.doc(store,'wafermindAccess','primary'));
        return true;
      }catch(error){
        if(error.code==='permission-denied')return false;
        throw error;
      }
    },
    subscribe(folder,size,onData,onError){
      const field=folder==='read'?'readAt':'unreadAt';
      const query=db.query(letters,db.where(field,'>',new db.Timestamp(0,0)),
        db.orderBy(field,'desc'),db.limit(size+1));
      return db.onSnapshot(query,{includeMetadataChanges:true},snap=>{
        if(snap.metadata.fromCache||snap.metadata.hasPendingWrites)return;
        const rows=snap.docs.slice(0,size).map(doc=>{
          const item=doc.data();
          return {id:doc.id,name:item.name,message:item.message,sentAt:item.sentAt.toDate(),readAt:item.readAt?.toDate()};
        });
        onData(rows,snap.size>size);
      },onError);
    },
    markRead(id){
      return db.updateDoc(db.doc(letters,id),{unreadAt:null,readAt:db.serverTimestamp()});
    }
  };
}
