/* Read-only gateway balance, after shared account identity and ledger initialization. */
(function(root,doc){
'use strict';
const wallet=doc.getElementById('arcadeWallet');
function refresh(){if(root.GridAccountBetaLocked)return;wallet.textContent='◉ '+root.GridClubCredits.balance();}
refresh();root.addEventListener('storage',refresh);root.addEventListener('pageshow',refresh);doc.addEventListener('visibilitychange',()=>{if(!doc.hidden)refresh();});
})(globalThis,document);
