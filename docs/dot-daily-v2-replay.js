/* Same move validation used on the server and by automated Node tests. */
(function(root){
  'use strict';
  const core=root.GridCore;
function isPoint(e,size){return Number.isInteger(e?.x)&&Number.isInteger(e?.y)&&e.x>=0&&e.x<size&&e.y>=0&&e.y<size;}
function replayDaily(day,events){
  if(!Array.isArray(events)||events.length<3||events.length>7000)throw new Error('Invalid move history length');
  const g=core.create(core.daily(day));
  let began=0;
  for(const item of events){
    if(!item||typeof item!=='object'||typeof item.action!=='string')throw new Error('Malformed event');
    const p={x:item.x,y:item.y};
    switch(item.action){
      case 'begin':
        if(!isPoint(p,g.level.size)||g.drag!==null||!core.begin(g,p))throw new Error('Invalid start position');
        began++;break;
      case 'move':
        if(!isPoint(p,g.level.size)||g.drag===null||!core.move(g,p))throw new Error('Impossible move');
        break;
      case 'end':
        if(g.drag===null)throw new Error('Unmatched pointer release');
        core.end(g);break;
      case 'undo':
        if(g.drag!==null||!g.undo.length)throw new Error('Invalid undo');
        core.undo(g);break;
      case 'reset':
        if(g.drag!==null||g.finishedAt)throw new Error('Invalid reset');
        core.reset(g);break;
      case 'hint':
        if(g.drag!==null||!core.hint(g))throw new Error('Invalid hint');
        break;
      default: throw new Error('Unsupported event type');
    }
    if(g.finishedAt && item!==events[events.length-1])throw new Error('Moves after completion');
  }
  if(!g.finishedAt||g.drag!==null||began===0||core.filled(g)!==core.playableCells(g.level))throw new Error('The grid is not solved');
  return {moves:g.moves,hints:g.hints,resets:g.resets};
}

  const api={replayDaily};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  root.GridReplay=api;
})(typeof globalThis==='object'?globalThis:this);
