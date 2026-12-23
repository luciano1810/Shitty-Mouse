const Treads = (() => {
  'use strict';
  function triangles(geo){
    return {p:geo.attributes.position.array,n:geo.attributes.normal.array,idx:geo.index.array};
  }
  function layer(grade){
    const {addTreads,at,peak}=RoadSurface.walkLayer(grade);
    return {at,peak,addTreads(geo,low,high,end=geo.index.count){
      addTreads(triangles(geo),low,high,end);
    }};
  }

  return {triangles, layer};
})();
