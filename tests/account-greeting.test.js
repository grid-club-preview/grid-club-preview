/* Run with node tests/account-greeting.test.js */
const assert=require('node:assert/strict');
const {create}=require('../accounts-credits.js');
async function run(){
 const user={id:'player-a',is_anonymous:false,app_metadata:{provider:'google'},user_metadata:{},identities:[{provider:'google',identity_data:{given_name:'John',full_name:'John Example',email:'example@example.invalid'}}]};
 let current=user;
 const client={auth:{getSession:async()=>({data:{session:{user,access_token:'fixture'}}}),getUser:async()=>({data:{user:current}})}};
 const api=create({getClient:()=>client,redirectTo:'https://example.invalid/my-griddi.html',storage:{getItem:()=>null,setItem(){},removeItem(){}}}).accounts;
 async function check(overrides,expected){current={...user,...overrides};const result=await api.identity();assert.equal(result.firstName,expected);assert.equal(result.playerId,user.id);return result;}
 await check({},'John');
 await check({user_metadata:{given_name:'James'}},'James');
 await check({user_metadata:{given_name:'  ',full_name:'  Jean Paul  '}},'Jean');
 await check({user_metadata:{given_name:42,name:'  '}},'John');
 await check({identities:[{provider:'google',identity_data:{name:'  Alex Example  '}}]},'Alex');
 await check({identities:[{provider:'apple',identity_data:{full_name:'Alice Example'}}]},'Alice');
 await check({identities:[{provider:'google',identity_data:{}}]},'');
 const guest=await check({is_anonymous:true,user_metadata:{given_name:'Fake'}},'');assert.equal(guest.kind,'guest');
 current={...user,id:'other-player'};await assert.rejects(()=>api.identity(),/Session changed/);
 console.log('9 account greeting and identity checks passed');
}
run().catch(e=>{console.error(e);process.exitCode=1;});
